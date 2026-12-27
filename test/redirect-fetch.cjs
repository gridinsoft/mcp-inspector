// Integration-test preload: route the fixed production API URL to the local PHP
// candidate. Only the connection check, trace and demo get the fixture credential.
const actualFetch=globalThis.fetch;
globalThis.fetch=(input,options)=>{
 const url=new URL(input);
 if(url.origin!=='https://inspector.gridinsoft.com') throw Error('Unexpected API origin');
 const headers={...options.headers};
 const fixture=url.pathname.endsWith('/tools/call') && ['trace_redirects','get_example_report'].includes(JSON.parse(options.body).name);
 if(!url.pathname.endsWith('/auth/check') && !fixture) delete headers.Authorization;
 return actualFetch(process.env.MCP_TEST_API_ORIGIN+url.pathname+url.search,{...options,headers});
};
