import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {createGuestApi,demoChatReply,demoEvidence} from '../lib/guest-api.mjs';

test('시연 대화는 검토된 교사 설명만 덧붙이고 같은 설명을 반복하지 않는다',()=>{
  const raw=JSON.stringify({mode:'explore',context_id:1,prompt_id:1,reply:'검증되지 않은 내용'});
  const first=demoChatReply(raw,[],1);
  assert.ok(first.startsWith(demoEvidence[0]));
  assert.doesNotMatch(first,/검증되지 않은 내용/);
  assert.ok(!demoChatReply(raw,[first],2).includes(demoEvidence[0]));
  for(const mode of ['stuck','off_topic'])assert.ok(!demoChatReply(JSON.stringify({mode,context_id:1,prompt_id:1}),[],1).includes(demoEvidence[0]));
  assert.ok(!demoChatReply('{',[],1).includes(demoEvidence[0]));
  assert.ok(demoChatReply('{"mode":"explore","context_id":0,"prompt_id":1}',[],1,'지민은 어머니를 어떻게 이해하나요?').startsWith(demoEvidence[0]));
  assert.ok(!demoChatReply('{"mode":"off_topic","context_id":0,"prompt_id":1}',[],1,'지민과 어머니가 축구를 한다면?').includes(demoEvidence[0]));
});

test('쿠키로 기록을 복구하고 AI 장애 뒤 저장된 발화를 재시도한다',async()=>{
  const oldFetch=globalThis.fetch;let guest, messages=[],drafts=[],aiFails=true,malformed=false,speechCalls=0;
  const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
  globalThis.fetch=async(input,options={})=>{
    const url=String(input),data=options.body?JSON.parse(options.body):null;
    if(url.includes('/audio/speech')){speechCalls++;assert.equal(data.input,messages.find(m=>m.role==='assistant').content);return new Response(new Uint8Array([1,2]));}
    if(url.includes('openai.com')){if(aiFails)return reply({},503);if(malformed)return new Response('{broken',{status:200});return reply({output:[{content:[{type:'output_text',text:'{"mode":"explore","prompt_id":1}'}]}]});}
    if(url.includes('ld_guest_sessions?'))return reply(guest?[guest]:[]);
    if(url.endsWith('rpc/ld_guest_create')){guest={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',character:data.p_character,submitted_at:null};return reply(guest.id);}
    if(url.includes('ld_guest_messages?'))return reply(messages);
    if(url.includes('ld_guest_summary_drafts?'))return reply(drafts);
    if(url.endsWith('rpc/ld_guest_append')){messages.push({turn_index:data.p_turn,role:data.p_role,content:data.p_content});return reply(null);}
    if(url.endsWith('rpc/ld_guest_save_draft')){drafts.push({version:drafts.length+1,content:data.p_content});return reply(drafts.length);}
    throw Error('unexpected mock request');
  };
  try {
    const body=async req=>JSON.parse(await new Promise(resolve=>{let value='';req.on('data',x=>value+=x);req.on('end',()=>resolve(value));}));
    const json=(res,status,data)=>{res.status=status;res.data=data;};
    const handler=createGuestApi({sb:'https://db.test',secret:'secret',anon:'anon',openaiKey:'key',model:'model',privilegedHeaders:()=>({apikey:'secret'}),body,json,supa:async()=>{},hosting:{}});
    let cookie='';
    const call=async(path,data)=>{const req=Readable.from(data?[JSON.stringify(data)]:[]);req.headers={cookie};req.socket={remoteAddress:'test'};const res={setHeader:(name,value)=>{if(name==='Set-Cookie')cookie=value.split(';')[0];},writeHead(status){this.status=status;},end(value){this.bytes=value;}};await handler(req,res,new URL('http://localhost/api/guest/'+path));return res;};
    const started=await call('start',{character:'지민'});assert.equal(started.status,201);assert.match(cookie,/^ld_guest=/);
    const failed=await call('chat',{content:'질문'});assert.equal(failed.status,502);assert.equal(messages.length,1);
    assert.equal((await call('state')).data.messages[0].content,'질문');
    aiFails=false;malformed=true;assert.equal((await call('chat',{content:'질문'})).status,502);assert.equal(messages.length,1);
    malformed=false;assert.equal((await call('chat',{content:'질문'})).status,200);assert.equal(messages.length,2);
    assert.equal((await call('speech',{turnIndex:2,text:'허용되지 않은 텍스트'})).status,404);
    assert.equal((await call('speech',{turnIndex:1,text:'허용되지 않은 텍스트'})).status,200);
    assert.equal(speechCalls,1);
    assert.equal((await call('draft',{content:'요약 초안'})).status,200);
    assert.equal((await call('state')).data.drafts[0].content,'요약 초안');
  } finally {globalThis.fetch=oldFetch;}
});
