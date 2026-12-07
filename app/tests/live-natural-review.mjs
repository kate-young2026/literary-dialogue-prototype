// Fictional messages only. Explicit authorization is required before live use.
import {naturalInstructions,reviewedReply,reviewWithOpenAI} from '../lib/natural-dialogue.mjs';
import {demo,demoChatReply} from '../lib/guest-api.mjs';
const model=process.env.OPENAI_MODEL,key=process.env.OPENAI_API_KEY;
if(!model||!key)throw Error('AI 설정 필요');
const cases=[
 '마인드가 엄마와 같다고 볼 수 있을까요?',
 '나는 지민이 어머니를 더 이해하려고 노력한 것 같아.',
 '잘 모르겠어요.'
];
for(const question of cases){
 const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({model,instructions:`${naturalInstructions} JSON {"mode":"explore 또는 stuck","context_id":0,"prompt_id":1,"reply":"응답"}만 출력. 자료: ${demo.material}`,input:[{role:'developer',content:'Return a JSON object in the requested format.'},{role:'user',content:question}],text:{format:{type:'json_object'}},max_output_tokens:350})});
 if(!response.ok)throw Error('생성 HTTP '+response.status);
 const result=await response.json(),raw=(result.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
 const natural=await reviewedReply({raw,material:demo.material,character:'지민',studentText:question,previous:[],review:a=>reviewWithOpenAI({key,model,...a})});
 console.log(JSON.stringify({question,reply:natural||demoChatReply(raw,[],1,question),route:natural?'reviewed':'fallback'}));
}
