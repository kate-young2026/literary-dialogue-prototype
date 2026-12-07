import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedReply} from '../lib/natural-dialogue.mjs';
test('자연스러운 답변은 독립 검토를 통과할 때만 표시한다',async()=>{
 const input={raw:JSON.stringify({reply:'그럴 수도 있겠네요. 어떤 장면이 떠오르나요?'}),material:'설명',character:'지민',studentText:'기억이 중요해요',previous:[]};
 assert.equal(await reviewedReply({...input,review:async()=>'{"approved":true}'}),'그럴 수도 있겠네요. 어떤 장면이 떠오르나요?');
 for(const response of ['{"approved":false}','{}','invalid'])assert.equal(await reviewedReply({...input,review:async()=>response}),null);
 assert.equal(await reviewedReply({...input,review:async()=>{throw Error('outage');}}),null);
 for(const reply of ['교사 자료에는 이런 내용이 있습니다.','"확인되지 않은 대사"','첫 질문? 두 번째 질문?','어떤 모습에 가장 놀랐을까요?'])assert.equal(await reviewedReply({...input,raw:JSON.stringify({reply}),review:async()=>'{"approved":true}'}),null);
});
