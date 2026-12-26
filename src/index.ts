#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { InspectorApi, DEFAULT_TIMEOUT_MS } from "./api.js";
import { callTool, createServer, VERSION } from "./server.js";
import { MAX_LINK, triageLink } from "./link.js";

async function linkFromStdin() {
  if (process.stdin.isTTY) throw new Error("Pipe one HTTP(S) link to triage on standard input.");
  let link = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    link += chunk;
    if (link.length > MAX_LINK + 2) throw new Error("The link is too long.");
  }
  return link.replace(/\r?\n$/, "");
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && ["--help", "-h"].includes(args[0])) {
    console.log(`GridinSoft Inspector MCP Server v${VERSION}

Usage:
  mcp-inspector                   Start stdio (local only if no key is configured)
  mcp-inspector --local           Start local-only stdio, ignoring configured keys
  mcp-inspector --demo            Show a sample link comparison (no network)
  mcp-inspector triage [DOMAIN]   Compare a link from stdin locally (zero credits)
  mcp-inspector check DOMAIN      Check live domain reputation (3 credits)
  mcp-inspector inspect DOMAIN    Alias for check
  mcp-inspector scan URL          Scan a URL (10 credits)
  mcp-inspector --check           Verify the API key and connection (zero credits)
  mcp-inspector --help            Show this help message
  mcp-inspector --version         Show version information

Environment Variables:
  GRIDINSOFT_API_KEY      For live tools only, from https://inspector.gridinsoft.com/profile
  GRIDINSOFT_TIMEOUT_MS   HTTP timeout in milliseconds (default: ${DEFAULT_TIMEOUT_MS})

For URL scans, configure your MCP client's request timeout to at least 120 seconds.`);
    return;
  }
  if (args.length === 1 && ["--version", "-v"].includes(args[0])) {
    console.log(VERSION);
    return;
  }
  if (args.length === 1 && args[0] === "--demo") {
    const example = { url: "https://accounts.example.com.review.example.net/login", expected_domain: "example.com" };
    console.log(JSON.stringify(triageLink(example), null, 2));
    return;
  }
  if (args[0] === "triage" && args.length <= 2) {
    const result = triageLink({ url: await linkFromStdin(), expected_domain: args[1] });
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const local = args.length === 1 && args[0] === "--local";
  if (local || args.length === 0) {
    if (process.stdin.isTTY) {
      throw new Error("Use an MCP client for stdio, or run --demo for a local example.");
    }
    // Missing configuration enables local tools. Never hide a bad key or a failed login.
    if (local || process.env.GRIDINSOFT_API_KEY === undefined) {
      await createServer().connect(new StdioServerTransport());
      return;
    }
  }
  const checkConnection = args.length === 1 && args[0] === "--check";
  if (!checkConnection && args.length > 0 && (args.length !== 2 || !["check", "inspect", "scan"].includes(args[0]) || !args[1].trim())) {
    throw new Error("Invalid arguments. Use --help for usage.");
  }

  const timeoutValue = process.env.GRIDINSOFT_TIMEOUT_MS;
  const api = new InspectorApi({
    apiKey: process.env.GRIDINSOFT_API_KEY ?? "",
    timeoutMs: timeoutValue === undefined ? undefined : Number(timeoutValue),
  });
  if (checkConnection) {
    await api.verifyConnection();
    console.log(JSON.stringify({ ok: true, version: VERSION, authenticated: true, credits_used: 0 }));
    return;
  }
  if (args.length === 2) {
    const scan = args[0] === "scan";
    const result = await callTool(api, scan ? "scan_url" : "inspect_domain", { [scan ? "url" : "domain"]: args[1] });
    console.log(JSON.stringify(result, null, 2));
    if (result.isError) process.exitCode = 1;
    return;
  }
  await api.verifyConnection();
  await createServer(api).connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
