import test from 'node:test';
import assert from 'node:assert/strict';
import {createGuestToken,guestTokenDigest,guestConversationStatus,validGuestSubmission} from '../lib/guest-rules.mjs';
const pair=n=>[{turn_index:n,role:'student',content:'가상 질문'},{turn_index:n,role:'assistant',content:'가상 답변'}];
test('임시 비밀 토큰은 무작위이며 저장용 다이제스트를 만든다',()=>{
 const a=createGuestToken(),b=createGuestToken();assert.notEqual(a,b);assert.match(a,/^[A-Za-z0-9_-]{43}$/);assert.match(guestTokenDigest(a),/^[0-9a-f]{64}$/);assert.equal(guestTokenDigest('1234'),null);
});
test('정상적인 차례 10쌍과 300자 이내 요약에서만 제출할 수 있다',()=>{
 const nine=Array.from({length:9},(_,i)=>pair(i+1)).flat();const ten=[...nine,...pair(10)];
 assert.equal(validGuestSubmission(nine,'요약'),false);assert.equal(validGuestSubmission([...ten,{turn_index:11,role:'student',content:'대기'}],'요약'),false);
 assert.equal(validGuestSubmission(ten,'가'.repeat(300)),true);assert.equal(validGuestSubmission(ten,'가'.repeat(301)),false);
 assert.throws(()=>guestConversationStatus([...nine,...pair(9)]));assert.throws(()=>guestConversationStatus([{turn_index:1,role:'assistant',content:'가짜 응답'}]));
});
