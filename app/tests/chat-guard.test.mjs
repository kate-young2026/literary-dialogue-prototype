import test from 'node:test';
import assert from 'node:assert/strict';
import {safeChatReply,prompts} from '../lib/chat-guard.mjs';
test('모델이 만들어낸 사실이나 지시는 학생 응답에 포함되지 않는다',()=>{
 const raw=JSON.stringify({mode:'explore',prompt_id:1,reply:'자료에 없는 사건이 일어났다.'});
 const result=safeChatReply(raw,'',[],1);assert.ok(result.endsWith(prompts[0]));assert.doesNotMatch(result,/자료에 없는 사건/);
 for(const bad of ['invalid',JSON.stringify({mode:'허위 사실',prompt_id:999}),JSON.stringify({mode:'explore',prompt_id:'1'})])assert.ok(prompts.some(p=>safeChatReply(bad,'',[],1).endsWith(p)));
});
test('최근 질문을 피하고 어려움과 주제 이탈에 맞게 안내한다',()=>{
 const first=safeChatReply(JSON.stringify({mode:'stuck',prompt_id:1}),'',[],1);assert.match(first,/천천히/);
 const next=safeChatReply(JSON.stringify({mode:'off_topic',prompt_id:1}),'',[first],2);assert.match(next,/작품|수업/);assert.ok(!next.endsWith(prompts[0]));
});
test('연속된 안내 표현을 바꾸고 확인된 발문만 사용한다',()=>{
 const previous=[];
 for(let turn=1;turn<=10;turn++){
  const reply=safeChatReply(JSON.stringify({mode:'explore',prompt_id:turn}),'',previous,turn);
  assert.ok(prompts.some(p=>reply.endsWith(p)));
  if(previous.length)assert.notEqual(reply.split('. ')[0],previous.at(-1).split('. ')[0]);
  previous.push(reply);
 }
});
test('첫 대화에서는 아직 고르지 않은 부분이나 바뀐 생각을 전제하지 않는다',()=>{
 for(const prompt_id of [5,15,16,20]){
  const reply=safeChatReply(JSON.stringify({mode:'explore',prompt_id}),'',[],1);
  assert.ok(!reply.endsWith(prompts[prompt_id-1]));
 }
});
