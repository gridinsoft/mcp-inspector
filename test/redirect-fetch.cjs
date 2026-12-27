// Integration-test preload: route the fixed production API URL to the local PHP
// candidate. Only the connection check and synthetic trace get the fixture credential.
const actualFetch=globalThis.fetch;
globalThis.fetch=(input,options)=>{
 const url=new URL(input);
 if(url.origin!=='https://inspector.gridinsoft.com') throw Error('Unexpected API origin');
 const headers={...options.headers};
 const trace=url.pathname.endsWith('/tools/call') && JSON.parse(options.body).name==='trace_redirects';
 if(!url.pathname.endsWith('/auth/check') && !trace) delete headers.Authorization;
 return actualFetch(process.env.MCP_TEST_API_ORIGIN+url.pathname+url.search,{...options,headers});
};
