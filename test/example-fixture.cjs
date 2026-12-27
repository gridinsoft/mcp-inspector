const assert = require('node:assert/strict');

// Shared by both loopback transports. The dates and ratings below are synthetic.
module.exports = async function checkExample(client, tools) {
  const tool = tools.find(t => t.name === 'get_example_report');
  assert.deepEqual(tool.inputSchema.properties, {});
  assert.equal(tool.inputSchema.additionalProperties, false);
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.equal(tool.annotations.openWorldHint, false);
  const prompt = await client.getPrompt({ name: 'try-inspector' });
  assert.match(prompt.messages[0].content.text, /get_example_report once with no arguments/);
  assert.match(prompt.messages[0].content.text, /Do not run any other checks/);
  const result = await client.callTool({ name: tool.name, arguments: {} });
  assert.equal(result.isError, false, result.content[0].text);
  assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text));
  const data = result.structuredContent;
  assert.equal(data.example, true);
  assert.equal(data.domain, 'example.com');
  assert.equal(data.credits_used, 0);
  assert.equal(data.date, '2026-12-01');
  assert.equal(data.score, 98);
  assert.equal(data.verdict, 'Safe');
  assert.equal(data.report, 'https://gridinsoft.com/online-virus-scanner/url/example-com');
  assert.match(data.next_step, /3 credits/);
};
