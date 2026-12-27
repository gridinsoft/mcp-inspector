const assert = require('node:assert/strict');

// Shared by the two loopback-only SDK tests. The backend replaces scanner I/O
// and the reputation store with fixtures while exercising normal billing code.
module.exports = async function checkTrace(client, tools) {
  const tool = tools.find(t => t.name === 'trace_redirects');
  assert.match(tool.description, /3 credits for the entire/);
  assert.deepEqual(tool.inputSchema.required, ['url']);
  assert.equal(tool.inputSchema.additionalProperties, false);
  const result = await client.callTool({
    name: tool.name, arguments: { url: 'https://short.example.com/order?token=redacted' },
  });
  assert.equal(result.isError, false, result.content[0].text);
  assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text));
  const trace = result.structuredContent;
  assert.equal(trace.credits_used, 3);
  assert.equal(trace.reputation_source, 'Gridinsoft');
  assert.deepEqual(trace.chain.map(h => h.status), [302, 307, 200]);
  assert.deepEqual(trace.domains.map(d => d.verdict), ['Unknown', 'Phishing', 'Safe']);
  assert.deepEqual(trace.flagged_domains, ['relay.example.org']);
  assert.deepEqual(trace.unknown_domains, ['short.example.com']);
  assert.doesNotMatch(JSON.stringify(result), /token=|redacted|Private response|\/order/);
  const invalid = await client.callTool({ name: tool.name, arguments: { url: 'file:///invalid' } });
  assert.equal(invalid.isError, true);
  assert.equal(invalid.structuredContent, undefined);
};
