# Integration reference

For account setup, client recipes, and pricing, start with the [connection guide](https://inspector.gridinsoft.com/mcp).

## Remote MCP

Use `https://inspector.gridinsoft.com/mcp/server` with Streamable HTTP and OAuth. The client must support OAuth discovery, dynamic registration of public clients, S256 PKCE, and resource indicators. Legacy SSE transport and client-ID metadata documents are not supported. Use the local adapter if your client cannot use this authorization flow.

Connections last up to 30 days before sign-in is required again. Compatible clients refresh access automatically. Users can revoke a connection in [Connected AI assistants](https://inspector.gridinsoft.com/mcp/connections).

The remote service exposes `inspect_domain`, `trace_redirects`, `scan_url`, `get_example_report` and `get_balance`, plus the prompts and category resource documented in the [README](../README.md#prompts-and-resources).

## First connected report

The OAuth server and the keyed adapter expose a no-argument prompt named `try-inspector`. For a direct call send these `tools/call` parameters.

```json
{"name":"get_example_report","arguments":{}}
```

The result contains JSON text and the same `structuredContent` with `example: true`, the fixed domain `example.com`, a stored verdict and date, a source link and `credits_used: 0`. The tool works with no credits. Extra arguments are rejected. If the example cannot be read, stop without submitting a paid check. Use `get_balance` only for plan and credit questions. A key check or a tool list alone does not produce a report.

## Live redirect trace

Use the following MCP `tools/call` parameters through OAuth or the keyed adapter. The scanner visits the public link. A submitted URL can trigger a click. Exclude credentials, one-time links and private URLs.

```json
{
  "name": "trace_redirects",
  "arguments": {"url": "https://inspector.gridinsoft.com/register"}
}
```

Check `isError` first. On success, `structuredContent` and the JSON text block contain the same result.

- `chain` preserves the order of main-page visits, including repeats. Each visit contains `scheme`, `domain` and `status`. An unconfirmed HTTP status is `null`. The first and last hosts also appear as `initial_domain` and `final_domain`.
- `domains` contains one exact Gridinsoft database assessment per distinct hostname with `domain`, `data_available`, `verdict`, `score`, `date` and `report`. A missing host stays unknown even if its parent has a rating. `reputation_source` identifies Gridinsoft.
- `flagged_domains` identifies threat detections. `unknown_domains` identifies gaps. Check both even if the destination has a favorable rating. Embedded resources and frames are excluded. Results reflect the scanner’s visit and may differ by time, device or location.
- `credits_used` reports the charge. One successful trace costs 3 credits total for up to 32 page visits. It can return just one visit. A failed or incomplete trace costs zero. Allow a 120-second client timeout where possible. If the response is lost, check history before retrying.

The output omits visited paths, query strings, cookies, headers and page contents. The assistant and the scanner still receive the input URL. Use `triage_link` for a local comparison without a visit.

## Local adapter

The npm package uses stdio. The remote service uses `/mcp/server`. The guide at `/mcp` and the REST bridge at `/mcp/v1` serve different purposes.

| Startup | Available capabilities | Network |
| --- | --- | --- |
| `--local` | `triage_link` only | None from the adapter, even with a configured key |
| No arguments and key unset | `triage_link` only | None from the adapter |
| No arguments and key configured | Local comparison, live tools, prompts and resources | Free key validation and HTTPS for live operations |
| `--check` | CLI authentication check | Requires a key, always verifies it for zero credits |

Set `GRIDINSOFT_API_KEY` in the client's environment for live reports. An explicitly empty, invalid or rejected key fails normal startup with a message on stderr. Remove the setting to use local mode or start with `--local`. Restart after changing modes. `--demo` and `triage [expected-domain]` are standalone local commands that ignore API settings.

The authenticated adapter additionally exposes `check_domain_safety` and `get_domain_reputation` as aliases for `inspect_domain`. They return the same assessment and each call costs 3 credits. Calling multiple aliases does not add evidence.

Pin the package version in your client configuration. An unversioned `npx` command can select an older package installed in the current directory or an ancestor. If the host cannot find `npx`, configure its absolute executable path.

### Local tool contract

The local adapter implements `triage_link` itself. The remote service does not advertise this tool. Local calls never invoke the REST bridge, even in an authenticated session. Package installation and the MCP host may use the network independently.

```json
{
  "name": "triage_link",
  "arguments": {
    "url": "hxxps[:]//accounts[.]example[.]com[.]review[.]example[.]net/login",
    "expected_domain": "example.com"
  }
}
```

Supply one absolute HTTP(S) link of up to 8,192 UTF-16 code units. The optional expected domain must come from an independent source and contain a registrable domain. It may name a specific subdomain. Schemes, ports, IPs, credentials and bare suffixes are rejected in this field. CLI input is a single link on stdin with an optional final LF or CRLF.

The parser recognizes `hxxp`, `hxxps`, `[:]` and `[.]` in the scheme or authority. It uses [WHATWG URL](https://nodejs.org/api/url.html) for the initial ASCII host and [tldts](https://github.com/remusao/tldts) with private suffixes enabled for the site boundary. Suffix data ships with the dependency. It can become stale. Treat tenants on shared hosting independently.

The JSON in `content[0].text` and `structuredContent` is identical on success.

- `host`, `site`, `protocol` and `expected_domain` identify the initial destination and comparison. For the sample, `site` is `example.net`. It is null for IP addresses and unrecognized or bare suffixes.
- `relationship` is `exact`, `subdomain`, `different` or `not_supplied`. A subdomain match requires an actual label boundary and the same registrable site. The example returns `different`.
- `observations` describe facts about the address. `recommendation` and `ticket_note` explain the next action. Hostnames in the note are defanged. Review them before sharing. Neither the note nor the structured response includes credentials, path, query or fragment.
- `reputation` is `not_checked`, `redirects` is `not_followed`, `network_requests` and `credits_used` are zero. No DNS, ownership, page content, branding or sender verification is performed.

## Timeouts and errors

URL scans can take up to 90 seconds. Set the client tool timeout to at least 120 seconds where supported. The local adapter's HTTP timeout defaults to 110 seconds; `GRIDINSOFT_TIMEOUT_MS` overrides it with a positive integer in milliseconds.

The adapter does not automatically retry requests. A timed-out scan may have already consumed credits, so check the Inspector dashboard before submitting it again.

Tool execution errors return `isError: true` with an explanation in `content`. Discovery and prompt/resource failures surface as MCP errors. An `Unknown` assessment is a valid result indicating missing evidence, not a safe verdict.

## REST integrations

Custom REST clients can use the [endpoint and response reference](https://inspector.gridinsoft.com/mcp#mcp-reference-title). These routes use ordinary JSON requests; they do not implement the MCP transport. Keep credentials in local configuration or a secret store, never in prompts or source control.
