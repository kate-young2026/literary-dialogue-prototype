import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SUPABASE_URL='https://example.invalid';
process.env.SUPABASE_SECRET_KEY='sb_secret_test';
const {runRetentionWorker}=await import('../server.mjs');
test('삭제 작업은 서버 비밀 키로 승인된 작업 처리 RPC만 호출한다',async()=>{
 const original=globalThis.fetch;
 try{
  let calls=0;
  globalThis.fetch=async(url,options)=>{
   calls++;
   assert.equal(url,'https://example.invalid/rest/v1/rpc/ld_retention_run');
   assert.equal(options.method,'POST');
   assert.equal(options.headers.apikey,'sb_secret_test');
   assert.equal(options.headers.authorization,undefined);
   assert.equal(options.body,'{}');
   return Response.json(0);
  };
  await runRetentionWorker();
  assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
