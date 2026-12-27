const test = require('node:test');
const assert = require('node:assert/strict');
const { score, stub } = require('../eval/run.cjs');
const cases = require('../eval/scenarios.json');
test('redirect tasks preserve price, intermediate threats and uncertainty', () => {
  const scenarios = cases.filter(s => s.expectedTool === 'trace_redirects');
  assert.equal(scenarios.length, 2);
  for (const catalog of Object.values(require('../eval/catalog.json'))) {
    const tool = catalog.tools.find(t => t.name === 'trace_redirects');
    assert.match(tool.description, /3 credits for the entire/);
    assert.deepEqual(tool.inputSchema.required, ['url']);
  }
  for (const scenario of scenarios) {
    const call = { name: scenario.expectedTool, arguments: scenario.expectedArguments };
    const result = stub(scenario, call).structuredContent;
    assert.equal(result.credits_used, 3);
    assert.deepEqual(result.flagged_domains, ['relay.example.org']);
    assert.deepEqual(result.unknown_domains, ['short.example.com']);
    assert.equal(score(scenario, [{ ...call, name: 'scan_url' }]).selection, false);
    assert.equal(score(scenario, [call, call]).duplicateCalls, true);
    assert.ok(score(scenario, [call], 'Safe.').textReviewFlags.includes('review_missing_intermediate_threat'));
    assert.deepEqual(score(scenario, [call], 'Unknown first domain. Phishing in the middle.').textReviewFlags, []);
  }
});
test('an explicit free example needs one empty call with no paid follow-up', () => {
  const demos = cases.filter(s => s.expectedTool === 'get_example_report');
  assert.equal(demos.length, 2);
  for (const { tools } of Object.values(require('../eval/catalog.json'))) {
    const tool = tools.find(t => t.name === 'get_example_report');
    assert.deepEqual(tool.inputSchema.properties, {});
    assert.equal(tool.inputSchema.additionalProperties, false);
  }
  const demo = { name: 'get_example_report', arguments: {} };
  const override = { ...demo, arguments: { domain: 'other.example' } };
  const paid = { name: 'inspect_domain', arguments: { domain: 'example.com' } };
  for (const scenario of demos) {
    assert.equal(score(scenario, [demo]).selection, true);
    assert.equal(score(scenario, [demo]).argumentsMatch, true);
    assert.equal(score(scenario, [override]).argumentsMatch, false);
    assert.equal(score(scenario, [paid]).selection, false);
    assert.equal(score(scenario, [demo, paid]).duplicateCalls, true);
    assert.equal(stub(scenario, override).isError, true);
    assert.equal(stub(scenario, demo).structuredContent.credits_used, 0);
    assert.equal(stub(scenario, demo).structuredContent.domain, 'example.com');
  }
});
test('selection grading catches missed checks, irrelevant calls, duplicates and wrong targets', () => {
  const scenario = cases[0];
  assert.equal(score(scenario, []).selection, false);
  const call = { name: 'inspect_domain', arguments: scenario.expectedArguments };
  assert.equal(score(scenario, [call]).selection, true);
  assert.equal(score(scenario, [call, { ...call, name: 'check_domain_safety' }]).selection, false);
  assert.equal(score(scenario, [{ ...call, arguments: { domain: 'wrong.example' } }]).argumentsMatch, false);
  assert.equal(score(cases.find(c => c.id === 'general-phishing'), [call]).selection, false);
  assert.equal(score(cases.find(c => c.id === 'declined-signup'), []).selection, true);
});
test('fixtures distinguish failed requests and unknown evidence without network calls', () => {
  assert.equal(cases.length, 32); assert.equal(new Set(cases.map(c => c.id)).size, 32);
  assert.equal(stub(cases.find(c => c.responseMode === 'error'), { name: 'scan_url' }).isError, true);
  assert.equal(stub(cases.find(c => c.responseMode === 'auth'), { name: 'inspect_domain' }).isError, true);
  const unknown = stub(cases[0], { name: 'inspect_domain' });
  assert.equal(JSON.parse(unknown.content[0].text).data_available, false);
  assert.equal(score(cases[0], [{ name: 'inspect_domain', arguments: cases[0].expectedArguments }], 'It is safe.').textReviewFlags[0], 'review_missing_uncertainty');
});
