# Review a reported link

Start from an address copied as text. Use an independently verified supplier or service domain. Do not copy tokens, private paths, signed links or message contents into chat. All examples below use reserved names.

## Invoice review · local · 0 credits

> A supplier uses example.com. The invoice points to hxxps[:]//accounts[.]example[.]com[.]review[.]example[.]net/pay. Use triage_link only. Explain which domain would receive the first request. Give me the defanged ticket note.

The initial host is under `example.net`. The supplier's name appears to the left of the registrable domain. A legitimate payment provider is possible. Hold payment and verify the destination with a contact from your vendor records. The link cannot verify its own sender.

## Sign-in review · local · 0 credits

> Our portal is example.org. Compare hxxps[:]//login[.]example[.]org/sign-in with it using triage_link only. What does the match tell us? What is still unknown?

The host is a subdomain of `example.org`. This does not verify the email, the page or where it redirects. Open your saved portal bookmark if you need to sign in.

## Practice with a stored report · authenticated · 0 credits

> Call get_example_report once with no arguments. Tell me the verdict, date and source for example.com, then stop.

The example never opens a website and covers only `example.com`. Keep its verdict out of tickets about other hosts. If you have only `triage_link`, [connect your assistant](https://inspector.gridinsoft.com/mcp#connect) first.

## Reputation follow-up · authenticated · 3 credits

Use this only after deciding you may send the public host to Inspector. The remote connection also supports this step.

> Ask me for a public domain. After I confirm the 3 credits, call inspect_domain once for that domain. Do not scan a page. Write a ticket update with the verdict, supporting evidence, report link if available and any limits. If the verdict is unknown, say so explicitly.

Keep domain reputation separate from the comparison with the expected destination. A favorable reputation for a different domain cannot authenticate an invoice.

## Short link review · authenticated · 3 credits total

If you are authorized to visit a public link, use one trace for the full chain. A visit can register a click. Never submit password resets, signed links or private ticket URLs.

> Ask me for a public link without tokens or credentials. After I confirm the 3 credits total, run trace_redirects once for that link. List the observed domains in order. Highlight every flagged or unknown domain, including intermediate stops. Write a short ticket note with defanged hostnames. Do not start another check.

For example, a fictional ticket might read “short[.]example[.]com had no rating. The link passed through relay[.]example[.]org, flagged for phishing, before reaching shop[.]example[.]net. Verify the invoice through a trusted channel before paying.”

If the question concerns page content, `scan_url` visits a public page for 10 credits. Choose the appropriate check before running it.

## Ticket checklist

1. Record the expected domain and how it was verified.
2. Include the local `ticket_note` after checking hostnames for sensitive information.
3. Identify which live checks, if any, were actually performed. Include evidence and its date when available.
4. Record the next action, such as confirming the payment provider by phone. Leave unresolved questions open until verified.
