// Isolated fictional data only; leaves records in the designated test project.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createStudentCode} from '../lib/student-code.mjs';
import {demo} from '../lib/guest-api.mjs';
const base=new URL(process.env.SUPABASE_URL||'');
if(base.hostname!=='mwaswnytzcoasriduqeo.supabase.co')throw Error('지정된 시험 프로젝트만 허용합니다.');
const secret=process.env.SUPABASE_SECRET_KEY,anon=process.env.SUPABASE_PUBLISHABLE_KEY;
const admin={apikey:secret,...(secret.startsWith('sb_secret_')?{}:{authorization:`Bearer ${secret}`})};
const app='http://127.0.0.1:4188';
async function request(url,{data,headers={},method=data?'POST':'GET'}={}){
  const r=await fetch(url,{method,headers:{'content-type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(60000)});
  const value=await r.json().catch(()=>null);if(!r.ok)throw Error(`시험 요청 HTTP ${r.status}: ${value?.error||value?.message||''}`);return {value,headers:r.headers};
}
const adminPost=(path,data)=>request(base.origin+'/rest/v1/'+path,{data,headers:{...admin,prefer:'return=representation'}});
const run=randomUUID().slice(0,8),password=createStudentCode();
const user=await request(base.origin+'/auth/v1/admin/users',{data:{email:`guest-test-${run}@example.invalid`,password,email_confirm:true},headers:admin});
const teacher=user.value;
await adminPost('ld_profiles',{id:teacher.id,display_name:'가상 임시저장 교사',role:'teacher'});
const klass=(await adminPost('ld_classes',{teacher_id:teacher.id,name:`가상 임시저장 ${run}`,school:'가상 시험 학교'})).value[0];
const teacherLogin=(await request(base.origin+'/auth/v1/token?grant_type=password',{data:{email:teacher.email,password},headers:{apikey:anon}})).value;
const work=(await request(base.origin+'/rest/v1/literary_works?title=eq.%EA%B4%80%EB%82%B4%EB%B6%84%EC%8B%A4&author=eq.%EA%B9%80%EC%B4%88%EC%97%BD&select=id&limit=1',{headers:admin})).value[0];
assert.ok(work);
const assignment=(await adminPost('ld_assignments',{class_id:klass.id,work_id:work.id,title:demo.title,prompt:demo.prompt,standard_code:'10공국1-05-02',material:{summary:demo.material},rubric:[{text:'시험용 임시 루브릭'}],rubric_confirmed:true,published:true})).value[0];
const issued=(await request(app+'/api/teacher/student-code',{data:{classId:klass.id,studentNumber:1},headers:{authorization:'Bearer '+teacherLogin.access_token}})).value;
const started=await request(app+'/api/guest/start',{data:{character:'지민'}});
const cookie=started.headers.get('set-cookie').split(';')[0];
const questions=['지민은 어머니를 이해하는 과정에서 무엇을 알게 되나요?','지민은 어머니에 대해 무엇을 새롭게 알게 되었을까요?','그 선택이 지민에게 어떤 영향을 줄까요?','다른 인물의 관점에서는 어떻게 볼 수 있을까요?','마인드를 찾지 못했다면 무엇이 달라질까요?','미래 기술은 인물의 행동과 어떤 관련이 있나요?','지민의 생각은 어떻게 변했을까요?','다른 해석을 뒷받침할 근거도 있나요?','이 사건의 결과를 어떻게 생각할 수 있을까요?','제 해석을 요약할 때 어떤 근거를 살펴봐야 할까요?'];
for(const [index,content] of questions.entries()){
  await request(app+'/api/guest/chat',{data:{content},headers:{cookie}});
  const restored=(await request(app+'/api/guest/state',{headers:{cookie}})).value;
  assert.equal(restored.messages.length,(index+1)*2,`실제 AI 대화 ${index+1}회 저장 및 쿠키 복구`);
  assert.equal(restored.messages.at(-1).role,'assistant');
  if(index===0)assert.match(restored.messages.at(-1).content,/교사 자료/,'작품 질문에 교사 자료에 근거한 설명 제공');
}
let state=(await request(app+'/api/guest/state',{headers:{cookie}})).value;
await request(app+'/api/guest/draft',{data:{content:'가상 시험 초안'},headers:{cookie}});
const login=(await request(app+'/api/student/code-login',{data:{classId:klass.id,code:issued.code}})).value;
const payload={classId:klass.id,assignmentId:assignment.id,summary:'가상 시험 요약'};
const result=(await request(app+'/api/guest/transfer',{data:payload,headers:{cookie,authorization:'Bearer '+login.access_token}})).value;
const repeat=(await request(app+'/api/guest/transfer',{data:payload,headers:{cookie,authorization:'Bearer '+login.access_token}})).value;
assert.equal(repeat.sessionId,result.sessionId,'재시도 중복 방지');
const rows=(await request(base.origin+'/rest/v1/ld_messages?session_id=eq.'+result.sessionId+'&select=role,content',{headers:{apikey:anon,authorization:'Bearer '+login.access_token}})).value;
assert.equal(rows.length,20,'학생이 이전된 대화 조회');
state=(await request(app+'/api/guest/state',{headers:{cookie}})).value;assert.equal(state.submitted,true);
console.log('실제 시험 DB: 쿠키 복구, 실제 AI 응답 10회, 초안, 코드 인증, 제출·재시도와 학생 기록 조회 성공. 가상 시험 기록은 보관됩니다.');
