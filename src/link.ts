// This module is deliberately independent of the API, DNS, HTTP and the MCP host.
// Only the canonical hostname can leave the parser. Never echo URL tokens in errors.
import { parse } from "tldts";

export const MAX_LINK = 8192;
const hostnameLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const unsupported = /[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\\]/u;
const invalidLink = "Supply one absolute HTTP or HTTPS link without spaces or control characters.";
const invalidDomain = "Use an independently known domain, without a scheme, path, port or public suffix alone.";

function destination(parsed: URL) {
  const host = parsed.hostname.replace(/\.$/, "");
  const ip = host.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(host);
  if (!host || host.length > 253 || (!ip && !host.split(".").every(x => hostnameLabel.test(x)))) {
    throw new Error(invalidLink);
  }
  // WHATWG has already handled IDNA and canonicalized IP addresses. A private
  // suffix such as github.io must not confer trust across unrelated tenants.
  const info = parse(host, { allowPrivateDomains: true, extractHostname: false });
  const site = !ip && (info.isIcann || info.isPrivate) ? info.domain : null;
  return { host, site, ip };
}

function expectedHost(value: unknown) {
  if (value === undefined) return null;
  if (typeof value !== "string" || value.length > 254 || unsupported.test(value) || /[\/?#:@%\[\]]/.test(value)) {
    throw new Error(invalidDomain);
  }
  try {
    const parsed = destination(new URL("https://" + value));
    if (parsed.site) return parsed;
  } catch { /* No user-supplied values in diagnostics. */ }
  throw new Error(invalidDomain);
}

// Plain text for a ticket. Defang hostnames so clients won't turn them into links.
function defang(host: string) {
  return host.replaceAll(".", "[.]").replaceAll(":", "[:]");
}

export function triageLink(input: Record<string, unknown>) {
  if (Object.keys(input).some(k => k !== "url" && k !== "expected_domain")) {
    throw new Error("Only url and expected_domain are accepted.");
  }
  if (typeof input.url !== "string" || input.url.length > MAX_LINK || unsupported.test(input.url)) {
    throw new Error(invalidLink);
  }
  const parts = /^(https?|hxxps?)(:|\[:\])\/\/([^/?#]+)/i.exec(input.url);
  if (!parts) throw new Error(invalidLink);
  const authority = parts[3].replaceAll("[.]", ".");
  const scheme = parts[1].toLowerCase().replace("hxxp", "http");
  let parsed: URL;
  try {
    // Drop the path, query and fragment before parsing or producing any result.
    parsed = new URL(scheme + "://" + authority);
  } catch {
    throw new Error(invalidLink);
  }
  const { host, site, ip } = destination(parsed);
  const expected = expectedHost(input.expected_domain);
  const relationship = !expected ? "not_supplied"
    : host === expected.host ? "exact"
    : site === expected.site && host.endsWith("." + expected.host) ? "subdomain"
    : "different";
  const observations: string[] = [];
  if (relationship === "different") observations.push("different_destination");
  if (authority.includes("@")) observations.push("embedded_credentials");
  if (scheme === "http") observations.push("plain_http");
  if (ip) observations.push("ip_address");
  else if (!site) observations.push("unknown_suffix");
  if (parsed.port) observations.push("nonstandard_port");
  const rawHost = authority.slice(authority.lastIndexOf("@") + 1);
  if (/[^\x00-\x7f]/.test(rawHost) || host.split(".").some(label => label.startsWith("xn--"))) observations.push("internationalized_host");
  if (rawHost.includes("%")) observations.push("encoded_host");
  if (/^hxxp/i.test(parts[1]) || parts[2] !== ":" || parts[3] !== authority) observations.push("defanged");

  const recommendation = relationship === "different" || authority.includes("@")
    ? "Do not enter credentials or pay through this link. Verify the destination through an independent channel."
    : ip || !site || scheme === "http" || parsed.port
      ? "Confirm the address through an independent channel before sharing sensitive information."
      : !expected
        ? "Compare the host with a domain you know independently. Link structure alone cannot establish safety."
        : "The address matches the supplied domain boundary. This does not verify the sender, content or safety.";

  const comparison = !expected ? "No expected domain supplied."
    : relationship === "exact" ? "The host matches the expected domain."
    : relationship === "subdomain" ? `The host is a subdomain of ${defang(expected.host)}.`
    : `The destination differs from the expected domain ${defang(expected.host)}.`;
  const note = [
    `Initial host ${defang(host)}${parsed.port ? " on port " + parsed.port : ""} (${scheme.toUpperCase()}).`,
    ...(site && host !== site ? [`Registrable domain ${defang(site)}.`] : []),
    comparison,
    ...(authority.includes("@") ? ["The link contains user information before the host."] : []),
    recommendation, "No reputation lookup or redirect check was performed.",
  ].join(" ");

  return {
    host, site, protocol: scheme, expected_domain: expected?.host ?? null, relationship,
    observations, recommendation, ticket_note: note, reputation: "not_checked", redirects: "not_followed",
    network_requests: 0, credits_used: 0,
  };
}
