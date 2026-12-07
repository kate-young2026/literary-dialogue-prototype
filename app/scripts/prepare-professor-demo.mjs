// Creates a separate fictional demo in the designated test project only.
import {randomBytes,randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const base=new URL(process.env.SUPABASE_URL||'');
if(base.hostname!=='mwaswnytzcoasriduqeo.supabase.co')throw Error('지정된 시험 프로젝트만 허용합니다.');
const secret=process.env.SUPABASE_SECRET_KEY,anon=process.env.SUPABASE_PUBLISHABLE_KEY;
if(!secret||!anon)throw Error('시험 DB 설정이 필요합니다.');
const admin={apikey:secret,...(secret.startsWith('sb_secret_')?{}:{authorization:`Bearer ${secret}`})};
const password=randomBytes(24).toString('base64url');const run=randomUUID().slice(0,8);
const email=`professor-demo-${run}@example.com`;
async function call(url,{token,privileged=false,data,method='GET'}={}){
 const headers={...(privileged?admin:{apikey:anon,...(token?{authorization:`Bearer ${token}`}:{})}),'content-type':'application/json',prefer:'return=representation'};
 const r=await fetch(url,{method,headers,...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error(`시연 계정 준비 실패: HTTP ${r.status}`);
 const text=await r.text();return text?JSON.parse(text):null;
}
const post=(path,data,privileged=true,token)=>call(base.origin+path,{method:'POST',data,privileged,token});
try{
 const user=await post('/auth/v1/admin/users',{email,password,email_confirm:true});
 await post('/rest/v1/ld_profiles',{id:user.id,display_name:'시연용 가상 교사',role:'teacher'});
 const klass=(await post('/rest/v1/ld_classes',{teacher_id:user.id,name:`교수님 시연 ${run}`,school:'시연용 가상 학교'}))[0];
 const login=await post('/auth/v1/token?grant_type=password',{email,password},false);
 const work=await call(base.origin+'/rest/v1/literary_works?select=id&title=eq.%EA%B4%80%EB%82%B4%EB%B6%84%EC%8B%A4&limit=1',{privileged:true});
 if(work.length!==1)throw Error('시범 작품을 찾지 못했습니다.');
 const assignment={class_id:klass.id,work_id:work[0].id,title:'교수님 시연용: 관내분실',prompt:'인물이 다른 선택을 했다면 어떤 가능성이 있을까요?',material:{summary:'이 과제는 프로그램 시연용입니다. 작품의 인물과 사건은 교과서 및 교사 자료에서 확인하고, 사실과 가정·해석을 구분해 생각해 봅니다.'},rubric:[{text:'시연용 임시 기준: 자료의 근거를 바탕으로 질문과 해석을 설명합니다. 실제 평가 기준이 아닙니다.'}],rubric_confirmed:true,published:true};
 await post('/rest/v1/ld_assignments',assignment,false,login.access_token);
 const app='https://literary-dialogue-class-test.onrender.com';
 const issue=await fetch(app+'/api/teacher/student-code',{method:'POST',headers:{authorization:`Bearer ${login.access_token}`,'content-type':'application/json'},body:JSON.stringify({classId:klass.id,studentNumber:1}),signal:AbortSignal.timeout(60000)});
 if(!issue.ok)throw Error(`학생 코드 발급 실패: HTTP ${issue.status}`);
 const code=await issue.json();
 const check=await fetch(app+'/api/student/code-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({classId:klass.id,code:code.code}),signal:AbortSignal.timeout(30000)});
 if(!check.ok)throw Error(`시연 학생 로그인 확인 실패: HTTP ${check.status}`);
 const text=`교수님 시연 전용 가상 계정 — 실제 학생 정보 입력 금지\n\n학생 화면: ${app}/\n반 계정: ${klass.id}\n개인 비밀코드: ${code.code}\n\n교사 화면: ${app}/teacher-login\n교사 이메일: ${email}\n교사 비밀번호: ${password}\n\n시연용 가상 자료와 임시 평가 기준입니다. 실제 평가에 사용하지 마세요. 학생 화면에서 가상의 학교·학년·반·번호·이름을 사용하세요. 코드는 교수님께만 별도로 전달하세요.\n`;
 await writeFile(new URL('../../교수님-시연-접속정보.txt',import.meta.url),text,{flag:'wx'});
 console.log('별도 시험 DB에 가상 시연 계정을 만들고 외부 학생 로그인을 확인했습니다. 접속 정보는 로컬 파일에만 저장했습니다.');
}catch(e){console.error(e.message);console.error('일부 가상 계정·기록이 시험 DB에 남았을 수 있습니다.');process.exitCode=1;}
