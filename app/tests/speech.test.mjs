import test from 'node:test';
import assert from 'node:assert/strict';
import {sendSpeech} from '../lib/speech.mjs';
test('음성 생성은 서버에서 받은 답변을 전달하고 실패를 구분한다',async()=>{
 const original=globalThis.fetch;try{
  globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.openai.com/v1/audio/speech');const body=JSON.parse(options.body);assert.equal(body.input,'가상 AI 답변');assert.equal(body.model,'gpt-4o-mini-tts');assert.equal(body.voice,'coral');return new Response(new Uint8Array([1,2,3]));};
  const res={writeHead(status,headers){this.status=status;this.headers=headers;},end(bytes){this.bytes=bytes;}};
  assert.equal(await sendSpeech(res,'가상 AI 답변',{key:'test'}),true);assert.equal(res.status,200);assert.equal(res.headers['content-type'],'audio/mpeg');
  globalThis.fetch=async()=>new Response('',{status:503});assert.equal(await sendSpeech(res,'가상 AI 답변',{key:'test'}),false);
 }finally{globalThis.fetch=original;}
});
