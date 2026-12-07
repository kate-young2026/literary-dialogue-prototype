// Actual OpenAI requests with fictional data and an in-memory storage adapter.
// This does not test Supabase or classroom accuracy and may incur API charges.
import {writeFile} from 'node:fs/promises';
import {chat} from '../server.mjs';
const cases=[
  ['적극적 학생',['자료에서 선택의 이유를 찾고 싶어요.','다른 선택도 가능하지 않았을까요?','기억을 보존하는 일의 가치는 무엇일까요?']],
  ['짧게 답하는 학생',['모르겠어요.','네.','어려워요.']],
  ['주제에서 벗어난 학생',['오늘 축구 경기가 궁금해요.','게임 이야기를 하고 싶어요.','점심 메뉴는 뭘까요?']]
];
const realFetch=globalThis.fetch;
const groups=cases.map((item,i)=>({name:item[0],utterances:item[1],session:`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,messages:[],replies:[]}));
const ok=value=>new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
globalThis.fetch=async (url,opts={})=>{
  const u=new URL(url);
  if(u.hostname==='api.openai.com'){
    const response=await realFetch(url,opts);
    if(!response.ok){const detail=await response.clone().json().catch(()=>({}));console.error(`OpenAI HTTP ${response.status}: ${detail.error?.message||'unknown'}`);}
    return response;
  }
  if(u.pathname==='/auth/v1/user')return ok({id:(opts.headers.authorization||'').replace('Bearer ','')});
  const token=(opts.headers?.authorization||'').replace('Bearer ','');
  const g=groups.find(x=>x.session===token || u.searchParams.get('session_id')===`eq.${x.session}` || u.searchParams.get('id')===`eq.${x.session}`);
  if(u.pathname.endsWith('/ld_sessions'))return ok(g?[{id:g.session,character:'지민',assignment_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}]:[]);
  if(u.pathname.endsWith('/ld_messages')){
    if(opts.method==='POST'){const row=JSON.parse(opts.body);groups.find(x=>x.session===row.session_id).messages.push(row);return new Response(null,{status:204});}
    return ok(g?.messages||[]);
  }
  if(u.pathname.endsWith('/ld_submissions'))return ok([]);
  if(u.pathname.endsWith('/ld_assignments'))return ok([{title:'가상의 학습 과제',prompt:'다른 선택을 했다면?',material:{summary:'이 자료는 시험을 위해 지은 가상의 설명이다. 한 인물이 오래된 기록을 찾으려 한다. 기록을 찾는 과정에서 보존과 접근에 관한 선택을 고민한다.'}}]);
  throw Error(`Unexpected fixture request: ${u.pathname}`);
};
async function run(g){
  for(let turn=1;turn<=10;turn++){
    const content=g.utterances[(turn-1)%g.utterances.length];g.messages.push({turn_index:turn,role:'student',content});
    const payload=Buffer.from(JSON.stringify({sessionId:g.session,turnIndex:turn}));
    const req={headers:{authorization:`Bearer ${g.session}`},async *[Symbol.asyncIterator](){yield payload;}};
    const res={writeHead(status){this.status=status;},end(text){this.data=JSON.parse(text);}};
    await chat(req,res);
    if(res.status!==200)throw Error(`${g.name} ${turn}회: HTTP ${res.status}`);
    g.replies.push({turn,student:content,reply:res.data.reply});
  }
}
try {
  await Promise.all(groups.map(run));
  const result=groups.map(g=>({type:g.name,turns:g.replies}));
  await writeFile(new URL('../live-ai-quality-result.json',import.meta.url),JSON.stringify({test:'가상 자료, 실제 AI, 메모리 저장소',result},null,2));
  for(const g of groups)console.log(`${g.name}: ${g.replies.length}회, 서로 다른 응답 ${new Set(g.replies.map(x=>x.reply)).size}개`);
} catch(e){console.error('시험 실패:',e.message);process.exitCode=1;} finally {globalThis.fetch=realFetch;}
