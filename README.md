# Gridinsoft Inspector MCP

**Does this invoice link go to the company I know?** Compare the initial host with an expected domain locally for free. When a short link hides the destination, [trace the redirects](#trace-a-public-link) and check every domain against Gridinsoft’s database in one authenticated call.

## Try it without an account

With Node.js 22+ and npm, run this sample. It uses reserved example domains.

```sh
npx -y @gridinsoft/mcp-inspector@1.2.0 --demo
```

The invoice says `example.com`. Read the actual destination from the right.

```text
accounts.example.com.review.example.net
                            └─ example.net is the registrable domain
```

The destination differs from the expected domain. Verify the invoice through a contact you already trust before paying. This comparison alone cannot establish fraud or safety.

To check another link, pipe a single address to `triage`. The optional argument is the domain you know independently.

```sh
printf '%s\n' 'hxxps[:]//accounts[.]example[.]com[.]review[.]example[.]net/login' | npx -y @gridinsoft/mcp-inspector@1.2.0 triage example.com
```

The installed tool works locally without DNS, HTTP or Inspector credits. npm may contact its registry to install the package. Strip private data before sharing a link. Your assistant can see its input and your shell may save typed commands. For sensitive links, use an installed CLI with input redirected from a private file.

## Use it in your AI assistant

Choose the connection that fits the question.

| Question | Tool | Where it runs | Credits |
| --- | --- | --- | --- |
| Does the initial host match a domain I know? | `triage_link` | Local npm adapter only | 0 |
| Can I see a sample report after connecting? | `get_example_report` | Inspector · fixed example.com record | 0 |
| What does Inspector know about this domain? | `inspect_domain` | Inspector | 3 |
| Where does this link go, and is any stop flagged? | `trace_redirects` | Inspector | 3 total |
| What does this specific page show? | `scan_url` | Inspector | 10 |
| Is the account connected and funded? | `get_balance` | Inspector | 0 |

### Local link check

Add this server to a client that supports stdio. This configuration stays local even if a key is set in the environment.

```json
{
  "mcpServers": {
    "gridinsoft": {
      "command": "npx",
      "args": ["-y", "@gridinsoft/mcp-inspector@1.2.0", "--local"]
    }
  }
}
```

Restart the client and try this request.

> I expected example.com. Use triage_link on hxxps[:]//accounts[.]example[.]com[.]review[.]example[.]net/login. Explain the destination and give me a note for a support ticket. Do not visit the link.

`triage_link` accepts `url` and optional `expected_domain`. It returns the initial host, registrable domain if known, comparison, observations, recommended next step and `ticket_note` with defanged hostnames. It omits URL credentials, path, query and fragment. The host itself may still contain private information. Review the note before sharing it.

See the [help desk examples](https://github.com/gridinsoft/mcp-inspector/blob/main/docs/help-desk.md) for invoice reviews, sign-in links and public redirects.

### Trace a public link

Connect through [browser sign-in](#live-reports-with-browser-sign-in) or the authenticated npm adapter. Inspector visits the submitted link. Only submit a public HTTP(S) URL that you want visited. Keep private links, one-time codes, tokens and credentials out of the request.

> Ask me for a public URL without credentials or tokens. After I confirm the 3 credits total, call Gridinsoft Inspector’s trace_redirects once for that link. Show each hop, its HTTP status when known, and each domain’s reputation. Flag any risky or unknown stops. Stop after this check.

The [copyable prompt](https://inspector.gridinsoft.com/mcp#redirects) asks for your public link and confirmation of the 3-credit cost. A link can cross several domains. Consider this fictional result.

| Hop | Host | HTTP | Gridinsoft reputation |
| --- | --- | --- | --- |
| 1 | `short.example.com` | 302 | Unknown |
| 2 | `relay.example.org` | 307 | **Phishing** |
| 3 | `shop.example.net` | 200 | Safe |

The second domain is flagged for phishing. The final store’s rating applies only to that host. A missing rating leaves a gap in the evidence. The entire successful trace costs 3 credits, even with repeated hosts or no redirects.

The keyed 1.2.0 adapter discovers `trace_redirects` from Inspector. Refresh the tool list or reconnect if needed. Ask for the tool by name. `--local` stays offline and the CLI `scan` command requests a separate 10-credit page scan.

### Live reports with browser sign-in

Add this remote [MCP](https://modelcontextprotocol.io/) server to a client supporting Streamable HTTP and OAuth.

```text
https://inspector.gridinsoft.com/mcp/server
```

Choose Connect or Authenticate. Sign in or create a Free Inspector account and confirm your email if needed. Review the permissions. This option needs no Node.js or copied API key. New Free accounts include 100 credits per month. Review access in [Connected AI assistants](https://inspector.gridinsoft.com/mcp/connections).

### Try a report after connecting · 0 credits

In a connected assistant, choose the `try-inspector` prompt or [copy this request](https://inspector.gridinsoft.com/mcp#first-report).

> Call Gridinsoft Inspector’s get_example_report once with no arguments. Show the stored verdict, date and source for example.com. Stop there, even if the example is unavailable. Do not run any other checks.

The report comes from Gridinsoft’s database. It works at zero balance and never opens a website. It covers only `example.com`. The keyed 1.2.0 adapter discovers this tool automatically. Refresh the tool list or reconnect if the tool is missing. In `--local` mode only `triage_link` is available.

Ask for `get_balance` to see your plan and credits. For a real check, choose one of these separate requests.

- **3 credits** — “Ask me for a public domain. After I confirm the 3 credits, call inspect_domain once. Show the verdict, supporting evidence and any gaps.”
- **10 credits** — “Ask me for a public URL without credentials or tokens. After I confirm the 10 credits, run scan_url once and explain the page findings.”

Live tools send the requested domain or URL to Inspector. Avoid private addresses, password reset links, session identifiers and signed URLs. A page scan can visit the target. An unknown verdict means evidence is unavailable.

### Live reports through the local adapter

For stdio clients, remove `--local` and supply `GRIDINSOFT_API_KEY` from your [Inspector profile](https://inspector.gridinsoft.com/profile) using your client's secret settings. Never paste the key in chat or commit it to source control.

```json
{
  "mcpServers": {
    "gridinsoft": {
      "command": "npx",
      "args": ["-y", "@gridinsoft/mcp-inspector@1.2.0"],
      "env": {
        "GRIDINSOFT_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

Restart the client. A configured key is verified on connection for zero credits. The local tool remains available, and a local comparison never triggers a live lookup. Without a configured key, only `triage_link` is available. If you explicitly set an empty or rejected key, startup reports a configuration error.

The authenticated adapter retains `check_domain_safety` and `get_domain_reputation` as aliases for `inspect_domain`. Use one name per assessment. Each call costs 3 credits.

## Prompts and resources

Authenticated connections support these templates and reference material.

- `try-inspector` takes no arguments and asks for one free report for `example.com`.
- `check-website-safety` takes `site`, a URL or domain.
- `verify-domain-trust` takes `domain`.
- `gs://guide/threat-categories` explains security and content categories. A content category alone does not establish fraud or malware.

## CLI and troubleshooting

With a key in the process environment, `--check` tests authentication for zero credits. `check` and `inspect` are equivalent domain checks. Use only one. `scan` submits a page.

```sh
npx -y @gridinsoft/mcp-inspector@1.2.0 --check
npx -y @gridinsoft/mcp-inspector@1.2.0 check example.com
npx -y @gridinsoft/mcp-inspector@1.2.0 scan https://example.com/login
```

- **Only the local tool appears** — Check that the host provides the key and `--local` is absent. GUI apps may have a different environment from your shell.
- **HTTP 401** — Replace a placeholder or revoked key in your client settings. For OAuth, reconnect in the browser.
- **Old or missing command** — Pin the version above, use the absolute path to `npx` if needed and restart the host. Verify with `npx -y @gridinsoft/mcp-inspector@1.2.0 --version`.
- **Slow scan** — Allow at least 120 seconds for the client request. Scans can take 90 seconds. Check the dashboard before retrying a timed-out request to avoid duplicate charges.

See [client setup](https://inspector.gridinsoft.com/mcp), the [integration reference](https://github.com/gridinsoft/mcp-inspector/blob/main/docs/integration.md) and [development guide](https://github.com/gridinsoft/mcp-inspector/blob/main/CONTRIBUTING.md).

## License

MIT
