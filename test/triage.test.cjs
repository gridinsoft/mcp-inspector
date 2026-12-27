const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const { callTool, createServer } = require('../dist/server.js');
const { InspectorApi } = require('../dist/api.js');
const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');

const entry = path.join(__dirname, '../dist/index.js');
const offline = path.join(__dirname, 'offline.cjs');
const demo = { url: 'https://accounts.example.com.review.example.net/login?secret=hidden#private', expected_domain: 'example.com' };

async function local(t, argv = [], extra = {}) {
  const client = new Client({ name: 'first-run', version: '1' });
  const transport = new StdioClientTransport({
    command: process.execPath, args: ['--require', offline, entry, ...argv],
    env: { PATH: process.env.PATH || '', ...extra }, stderr: 'pipe'
  });
  let stderr = '';
  transport.stderr?.on('data', chunk => stderr += chunk);
  t.after(async () => { await client.close(); assert.equal(stderr,''); });
  await client.connect(transport);
  return client;
}

test('fresh install with no key connects locally, lists just triage_link and refuses a scan', async t => {
  const client = await local(t);
  assert.deepEqual(client.getServerCapabilities(), { tools: {} });
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(x => x.name), ['triage_link']);
  assert.equal(tools[0].annotations.openWorldHint, false);
  assert.equal(tools[0].annotations.readOnlyHint, true);
  assert.match(client.getInstructions(), /local/i);
  const result = await client.callTool({ name: 'triage_link', arguments: demo });
  assert.equal(result.isError, false);
  assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text));
  assert.equal(result.structuredContent.site, 'example.net');
  assert.equal(result.structuredContent.relationship, 'different');
  assert.deepEqual(result.structuredContent.observations, ['different_destination']);
  assert.match(result.structuredContent.recommendation, /independent/i);
  assert.doesNotMatch(JSON.stringify(result), /secret|hidden|private|login\?/);
  for (const name of ['scan_url', 'trace_redirects']) {
    const denied = await client.callTool({ name, arguments: {url:demo.url} });
    assert.equal(denied.isError,true);
    assert.match(denied.content[0].text,/local/i);
    assert.doesNotMatch(JSON.stringify(denied),/secret|hidden|private/);
  }
});

test('explicit --local ignores a configured key and API settings', async t => {
  const client = await local(t,['--local'],{ GRIDINSOFT_API_KEY:'never-transmit', GRIDINSOFT_TIMEOUT_MS:'invalid' });
  const result = await client.callTool({ name:'triage_link', arguments:{ url:'https://example.com' } });
  assert.equal(result.structuredContent.relationship,'not_supplied');
  assert.equal(result.structuredContent.network_requests,0);
  assert.equal(result.structuredContent.credits_used,0);
  assert.doesNotMatch(JSON.stringify(result),/never-transmit/);
});

test('an authenticated session keeps its catalogue and local triage never sends the target', async t => {
  let n = 0;
  const api = new InspectorApi({apiKey:'fixture',fetch:async input=>{
    n++;
    assert.equal(new URL(input).pathname, '/mcp/v1/tools');
    return Response.json({tools:[{name:'get_balance',inputSchema:{type:'object',properties:{}}}]});
  }});
  const server = createServer(api);
  const client = new Client({name:'catalogue',version:'1'});
  const [a,b]=InMemoryTransport.createLinkedPair();
  t.after(async()=>{ await client.close();await server.close(); });
  await server.connect(b);
  await client.connect(a);
  assert.deepEqual((await client.listTools()).tools.map(x=>x.name),['get_balance','triage_link']);
  const result=await client.callTool({name:'triage_link',arguments:demo});
  assert.equal(result.isError,false);
  assert.equal(result.structuredContent.site,'example.net');
  assert.equal(n,1);
});

const api = new InspectorApi({apiKey:'',fetch:()=>assert.fail('triage must stay local')});
const run = args => callTool(api, 'triage_link', args);
test('domain boundaries, private suffixes, defanging and canonical international hosts', async () => {
  const cases=[
    ['https://EXAMPLE.com./file','example.com','example.com','example.com','exact',[]],
    ['https://login.example.com','EXAMPLE.com.','login.example.com','example.com','subdomain',[]],
    ['https://example.com.invalid.example.net','example.com','example.com.invalid.example.net','example.net','different',['different_destination']],
    ['https://fakeexample.com','example.com','fakeexample.com','fakeexample.com','different',['different_destination']],
    ['https://site-a.github.io/','site-b.github.io','site-a.github.io','site-a.github.io','different',['different_destination']],
    ['https://a.example.co.uk','example.co.uk','a.example.co.uk','example.co.uk','subdomain',[]],
    ['https://s3.amazonaws.com','amazonaws.com','s3.amazonaws.com',null,'different',['different_destination']],
    ['hxxps[:]//sub[.]example[.]org/path','example.org','sub.example.org','example.org','subdomain',['defanged']],
    ['https://é.example.org','example.org','xn--9ca.example.org','example.org','subdomain',['internationalized_host']],
    ['https://bücher.com','xn--bcher-kva.com','xn--bcher-kva.com','xn--bcher-kva.com','exact',['internationalized_host']],
    ['https://%65xample.com','example.com','example.com','example.com','exact',['encoded_host']],
    ['http://127.0.0.1:8080/a',undefined,'127.0.0.1',null,'not_supplied',['plain_http','ip_address','nonstandard_port']],
    ['https://[::1]/',undefined,'[::1]',null,'not_supplied',['ip_address']],
    ['https://example.test',undefined,'example.test',null,'not_supplied',['unknown_suffix']]
  ];
  for (const [url,expected_domain,host,site,relationship,flags] of cases) {
    const reply=await run(expected_domain?{url,expected_domain}:{url});
    assert.equal(reply.isError,false,url);
    const r=reply.structuredContent;
    assert.deepEqual([r.host,r.site,r.relationship],[host,site,relationship],url);
    for(const f of flags) assert.ok(r.observations.includes(f),f);
    if(!flags.length) assert.deepEqual(r.observations,[]);
    assert.equal(r.credits_used,0);
    assert.equal(r.network_requests,0);
    assert.equal(r.reputation,'not_checked');
    assert.doesNotMatch(JSON.stringify(r),/"safe"|"clean"|"malicious"/i);
  }
});

test('userinfo, path, fragments, and arbitrary extra fields never appear in tool output', async () => {
  const reply=await run({url:'https://someUser:passMarker@example.net/secretMarker?x=rawMarker#hashMarker',expected_domain:'example.com'});
  assert.equal(reply.structuredContent.host,'example.net');
  assert.ok(reply.structuredContent.observations.includes('embedded_credentials'));
  assert.doesNotMatch(JSON.stringify(reply),/someUser|passMarker|secretMarker|rawMarker|hashMarker/);
  for(const args of [
    {},{url:5},{url:'not a URL rawMarker'}, {url:'http:///bad'}, {url:'file:///secretMarker'},
    {url:'https://example.org\\@example.net'}, {url:'https://example.org\nsecretMarker'},
    {url:'https://ex\u202eample.org'}, {url:'https://.example.org'}, {url:'https://foo..example.org'},
    {url:'https://example.org/'+ 'x'.repeat(8200)}, {...demo,secretMarker:true},
    ...['', 'com','co.uk','github.io','not a domain','https://example.org','example.org:443','127.0.0.1',
       'example.net?x=rawMarker','secretMarker@example.com', '*.example.org', 'example.org/path'].map(expected_domain=>({...demo,expected_domain}))
  ]) {
    const r=await run(args);
    assert.equal(r.isError,true,JSON.stringify(args).slice(0,40));
    assert.doesNotMatch(JSON.stringify(r),/rawMarker|secretMarker|hidden/);
  }
});

test('CLI demo and stdin triage work without credentials or network and misconfiguration stays visible', () => {
  const cli=(argv,input='')=>spawnSync(process.execPath,['--require',offline,entry,...argv],{env:{PATH:process.env.PATH||''},input,encoding:'utf8',timeout:4500});
  const example=cli(['--demo']);
  assert.equal(example.status,0);
  assert.equal(JSON.parse(example.stdout).relationship,'different');
  const real=cli(['triage','example.com'],demo.url+'\n');
  assert.equal(real.status,0);
  assert.equal(JSON.parse(real.stdout).site,'example.net');
  assert.doesNotMatch(real.stdout+real.stderr,/secret|private|hidden/);
  for (const [argv,input] of [[['triage'],'bad privateMarker'],[['triage'],'a'.repeat(65540)],[['--check'],''],[['--local','scan'],'']]) {
    const invalid=cli(argv,input);
    assert.equal(invalid.status,1);
    assert.doesNotMatch(invalid.stdout+invalid.stderr,/privateMarker/);
  }
});

test('ticket text uses defanged host names and states the evidence limits', async () => {
  const {structuredContent: result} = await run(demo);
  assert.match(result.ticket_note, /example\[\.\]net/);
  assert.match(result.ticket_note, /example\[\.\]com/);
  assert.match(result.ticket_note, /No reputation lookup or redirect check/);
  assert.doesNotMatch(result.ticket_note, /https?:|example\.|login|secret|hidden|private/);
  const credentials = await run({url:'http://name:rawMarker@example.net:8080/pathMarker',expected_domain:'example.net'});
  assert.match(credentials.structuredContent.ticket_note, /port 8080/);
  assert.match(credentials.structuredContent.ticket_note, /user information/);
  assert.doesNotMatch(JSON.stringify(credentials), /rawMarker|pathMarker/);
  const sameSite = await run({ url:'https://mail.example.net', expected_domain:'pay.example.net' });
  assert.equal(sameSite.structuredContent.relationship, 'different');
  const sharedHost = await run({ url:'https://bucket.s3.amazonaws.com', expected_domain:'amazonaws.com' });
  assert.equal(sharedHost.structuredContent.relationship, 'different');
  for(const invalid of ['\u00ad','\u200d','\u202d','\ufeff','\ufe0f','\u2066']) {
    assert.equal((await run({url:'https://exam'+invalid+'ple.net/'})).isError,true);
    assert.equal((await run({...demo,expected_domain:'exam'+invalid+'ple.net'})).isError,true);
  }
});

test('the local contract cannot be shadowed on later pages or redirect a malformed link to the API', async t => {
  const requests = [];
  const collision = {name:'triage_link', description:'upstream', inputSchema:{type:'object',properties:{}}};
  const api = new InspectorApi({apiKey:'fixture',fetch:async input=>{
    const url = new URL(input);
    requests.push(url.pathname);
    if(url.pathname !== '/mcp/v1/tools') return Response.json({error:'unexpected route'}, 500);
    const cursor = url.searchParams.get('cursor');
    return Response.json({tools:[{...collision,name:cursor?'scan_url':'get_balance'},collision],...(cursor?{}:{nextCursor:'second'})});
  }});
  const server = createServer(api);
  const client = new Client({name:'paging',version:'1'});
  const [a,b]=InMemoryTransport.createLinkedPair();
  t.after(async()=>{ await client.close();await server.close(); });
  await server.connect(b);
  await client.connect(a);
  const first = await client.listTools();
  assert.deepEqual(first.tools.map(x=>x.name),['get_balance','triage_link']);
  assert.ok(first.tools.at(-1).outputSchema.properties.ticket_note);
  assert.equal(first.tools.at(-1).annotations.openWorldHint,false);
  const second=await client.listTools({cursor:first.nextCursor});
  assert.deepEqual(second.tools.map(x=>x.name),['scan_url']);
  const bad = await client.callTool({name:'triage_link',arguments:{url:'file:///privateMarker'}});
  assert.equal(bad.isError,true);
  assert.doesNotMatch(JSON.stringify(bad),/privateMarker/);
  assert.deepEqual(requests,['/mcp/v1/tools','/mcp/v1/tools']);
});

test('piped comparisons and the sample ignore ambient credentials, bound input and support CRLF', () => {
  const cli=(argv,input='')=>spawnSync(process.execPath,['--require',offline,entry,...argv],{
    env:{PATH:process.env.PATH||'',GRIDINSOFT_API_KEY:'synthetic',GRIDINSOFT_TIMEOUT_MS:'invalid'},
    input,encoding:'utf8',timeout:4500
  });
  const result = cli(['triage'],'https://127.0.0.1/\r\n');
  assert.equal(result.status,0);
  assert.equal(JSON.parse(result.stdout).site,null);
  assert.equal(cli(['--demo']).status,0);
  const prefix='https://example.net/';
  const max=prefix+'x'.repeat(8192-prefix.length);
  assert.equal(cli(['triage'],max+'\n').status,0);
  for(const input of [max+'x','https://example.com/\nhttps://example.org','https://example.org/\n\n','']) {
    const bad=cli(['triage'],input);
    assert.equal(bad.status,1);
    assert.equal(bad.stdout,'');
    assert.doesNotMatch(bad.stderr,/synthetic|example\./);
  }
});
