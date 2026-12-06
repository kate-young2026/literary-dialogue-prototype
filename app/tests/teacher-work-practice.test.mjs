import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
process.env.SUPABASE_URL='https://example.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY='public';
process.env.OPENAI_API_KEY='test';
process.env.OPENAI_MODEL='test';
const {teacherWorkPractice}=await import('../server.mjs');
test('교사 본인 자료와 이용 확인이 있을 때만 실제 모델 발문 선택 경로를 실행한다',async()=>{
 const original=globalThis.fetch;let aiCalls=0;
 try{
  globalThis.fetch=async(url,opts)=>{
   if(url.endsWith('/auth/v1/user'))return opts.headers.authorization==='Bearer invalid'?new Response('',{status:401}):Response.json({id:opts.headers.authorization==='Bearer teacher'?'teacher':'student'});
   if(url.includes('/ld_profiles'))return Response.json(url.includes('id=eq.teacher')?[{id:'teacher'}]:[]);
   if(url.includes('/ld_teacher_works')){assert.equal(opts.headers.authorization,'Bearer teacher');return Response.json([{title:'작품',author:'작가',description:'교사 설명'}]);}
   if(url.includes('api.openai.com')){aiCalls++;return Response.json({output:[{content:[{type:'output_text',text:'{"mode":"explore","prompt_id":1,"extra":"만들어낸 사실"}'}]}]});}
   throw Error('unexpected');
  };
  const call=async(token,overrides={})=>{const data={workId:'11111111-1111-4111-8111-111111111111',question:'다른 선택을 했다면?',character:'인물',rightsConfirmed:true,history:[{role:'user',content:'생각해요'}],...overrides};const req=Readable.from([Buffer.from(JSON.stringify(data))]);req.headers={authorization:'Bearer '+token};const res={writeHead(status){this.status=status;},end(body){this.body=JSON.parse(body);}};await teacherWorkPractice(req,res);return res;};
  assert.equal((await call('invalid')).status,401);
  assert.equal((await call('student')).status,403);
  assert.equal((await call('teacher',{rightsConfirmed:false})).status,400);
  const response=await call('teacher');assert.equal(response.status,200);assert.ok(!response.body.reply.includes('만들어낸 사실'));assert.equal(aiCalls,1);
 }finally{globalThis.fetch=original;}
});
