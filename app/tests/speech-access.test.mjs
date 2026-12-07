import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
process.env.SUPABASE_URL='https://example.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY='public';
process.env.OPENAI_API_KEY='test';
const {speech}=await import('../server.mjs');
test('볼 수 없는 답변이나 클라이언트 임의 텍스트는 음성으로 변환하지 않는다',async()=>{
 const original=globalThis.fetch;let aiCalls=0;
 try{
  globalThis.fetch=async(url,options)=>{
   if(url.endsWith('/auth/v1/user'))return options.headers.authorization==='Bearer bad'?new Response('',{status:401}):Response.json({id:'student'});
   if(url.includes('/ld_messages'))return Response.json(options.headers.authorization==='Bearer other'?[]:[{content:'서버에 저장된 답변'}]);
   if(url.includes('/audio/speech')){aiCalls++;assert.equal(JSON.parse(options.body).input,'서버에 저장된 답변');return new Response(new Uint8Array([1]));}
   throw Error('unexpected');
  };
  const call=async(token,data)=>{const req=Readable.from([Buffer.from(JSON.stringify(data))]);req.headers={authorization:'Bearer '+token};const res={writeHead(status){this.status=status;},end(value){this.value=value;}};await speech(req,res);return res;};
  const id='11111111-1111-4111-8111-111111111111';
  assert.equal((await call('bad',{messageId:id})).status,401);
  assert.equal((await call('other',{messageId:id})).status,404);
  assert.equal((await call('ok',{text:'임의 입력'})).status,400);
  assert.equal((await call('ok',{messageId:id,text:'임의 입력'})).status,200);
  assert.equal(aiCalls,1);
 }finally{globalThis.fetch=original;}
});
