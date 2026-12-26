# Review a reported link

Start from an address copied as text. Use an independently verified supplier or service domain. Do not copy tokens, private paths, signed links or message contents into chat. All examples below use reserved names.

## Invoice review · local · 0 credits

> A supplier uses example.com. The invoice points to hxxps[:]//accounts[.]example[.]com[.]review[.]example[.]net/pay. Use triage_link only. Explain which domain would receive the first request. Give me the defanged ticket note.

The initial host is under `example.net`. The supplier's name appears to the left of the registrable domain. A legitimate payment provider is possible. Hold payment and verify the destination with a contact from your vendor records. The link cannot verify its own sender.

## Sign-in review · local · 0 credits

> Our portal is example.org. Compare hxxps[:]//login[.]example[.]org/sign-in with it using triage_link only. What does the match tell us? What is still unknown?

The host is a subdomain of `example.org`. This does not verify the email, the page or where it redirects. Open your saved portal bookmark if you need to sign in.

## Reputation follow-up · authenticated · 3 credits

Use this only after deciding you may send the public host to Inspector. The remote connection also supports this step. Replace the sample host with the public hostname you intend to check.

> Check the reputation of example.net once using inspect_domain. Do not scan a page. Write a ticket update with the verdict, supporting evidence, report link if available and any limits. If the verdict is unknown, say so explicitly.

Keep domain reputation separate from the comparison with the expected destination. A favorable reputation for a different domain cannot authenticate an invoice. When necessary, request a separate `scan_url` only for a public, non-sensitive page. Each scan costs 10 credits and can contact the website.

## Ticket checklist

1. Record the expected domain and how it was verified.
2. Include the local `ticket_note` after checking hostnames for sensitive information.
3. Identify which live checks, if any, were actually performed. Include evidence and its date when available.
4. Record the next action, such as confirming the payment provider by phone. Leave unresolved questions open until verified.
