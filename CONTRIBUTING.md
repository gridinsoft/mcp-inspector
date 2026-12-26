# Development and testing

Use Node.js 22 or newer.

```sh
npm ci
npm test
npm run build
npm pack --dry-run
```

The tests cover MCP initialization, discovery, prompts, resources, tool aliases, authentication, errors, cancellation, timeouts, stdio framing, and CLI exit codes.

The local link tests run the stdio process and CLI with network access blocked. They cover a fresh installation, explicit local mode, authenticated discovery, domain boundaries, private suffixes, redaction and the ticket note. Use `node dist/index.js --demo` after building to see the sample without a key. Never send a real customer link to a test fixture.

When updating the bundled public suffix data, update the pinned `tldts` dependency and lockfile together. Rerun the comparison tests, especially shared hosting and private suffix cases. Check that the package, lockfile, server metadata and reported version agree before packaging.

Maintainers with an Inspector backend checkout and its Composer dependencies can also run:

```sh
INSPECTOR_TEST_ROOT=/path/to/inspector node --test test/php-integration.cjs
```

This integration test uses a local fixture and synthetic authentication. It does not load production settings or perform paid scans.

See [the evaluation guide](eval/README.md) for the 30-scenario tool-selection benchmark and OAuth/HTTP protocol check. Synthetic benchmarks measure behavior in their stated test environment; dry runs do not provide model measurements.
