import { countCharacters, countTurns, validSummary, isPilotWork, optionalScore } from '/rules.mjs';
import { standards } from '/standards.mjs';
import { pilotRubric } from '/rubric.mjs';
const $ = id => document.getElementById(id);
const teacherEntry=location.pathname==='/teacher-login';
if(new URLSearchParams(location.search).get('teacher-practice')==='1')$('practice-banner').hidden=false;
if(teacherEntry){document.body.classList.add('teacher-entry');$('teacher-login-panel').hidden=false;$('account-menu').hidden=true;document.title='교사 로그인 | 문학 작품 속 인물과 대화';}
let config, auth, profile, assignments=[], works=[], session, messages=[], feedback=[], submissionVersion=1;
let draftSnapshots=[];
let turnException=false;
let recorder, recordingChunks=[], voiceRows=[], originalTranscript='', chosenRecording=null, rubricDraftId=null, inputMode='text';
let voiceConsent=false;
let savedStudentDetails=null;
let teacherClasses=[];
let recordIssuedStudent=()=>{};
let teacherAccessRequested=false;
let summaryDirty=false;
const teacherEdits=new Map();
const teacherScores=new Map();
// Keep the teacher workflow in the same order as its navigation.
let teacherSectionAnchor=document.querySelector('.teacher-nav');
for(const id of ['class-management','code-panel','assignment-settings','teacher-dashboard','works-dashboard','my-works','exam-dashboard','teacher-assistant','teacher-practice']){
  const section=$(id);teacherSectionAnchor.after(section);teacherSectionAnchor=section;
}
const status = (text, error=false) => { $('status').textContent=text; $('status').style.color=error?'#ac4343':''; $('login-notice').textContent=text; $('teacher-login-notice').textContent=text; if(profile?.role==='teacher')$('teacher-notice').textContent=text; const reviewNotice=document.querySelector('.student-review[open] .review-status');if(reviewNotice){reviewNotice.textContent=text;reviewNotice.classList.toggle('error',error);} };
const notice = message => { status(message,true); };
const chatNotice = (message, needsLogin=false) => {
  const box=$('chat-notice');box.textContent=message;
  if(needsLogin){const button=document.createElement('button');button.type='button';button.className='quiet';button.textContent='학생 로그인 열기';button.onclick=()=>{$('account-menu').open=true;$('account-menu').scrollIntoView({behavior:'smooth',block:'center'});$('student-class-code').focus();};box.append(' ',button);}
};
const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('rubric').value=pilotRubric;
const showRubric = assignment => {
  const text=Array.isArray(assignment?.rubric)?assignment.rubric.map(item=>typeof item?.text==='string'?item.text.trim():'').filter(Boolean).join('\n\n'):'';
  $('rubric-guide').textContent=assignment?(text||'확정된 평가 기준을 불러오지 못했습니다. 선생님께 확인해 주세요.'):pilotRubric;
  $('rubric-context').textContent=assignment?(text?`${assignment.title} · 선생님이 확정한 평가 기준`:'선택한 과제의 평가 기준을 확인해 주세요.'):'아래는 예시입니다. 접속 후 과제를 선택하면 선생님이 확정한 기준을 확인할 수 있습니다.';
};
showRubric();
$('quiz-form').onsubmit=e=>{e.preventDefault();const answers=[['q1','0','지민은 어머니의 마인드를 찾으며 어머니의 삶을 살펴봅니다.'],['q2','1','도서관의 기술이 인물과 사건에 미치는 영향을 생각해 봅니다.'],['q3','2','마인드와 고인의 관계는 근거와 여러 관점을 바탕으로 탐구합니다.']];$('quiz-result').innerHTML=answers.map(([name,answer,explanation],i)=>{const chosen=document.querySelector(`input[name="${name}"]:checked`);return `<p>${i+1}번: ${!chosen?'선택해 보세요':chosen.value===answer?'잘 살펴봤어요':'다시 생각해 보세요'} · ${escape(explanation)}</p>`;}).join('');};
$('standard-list').innerHTML=standards.map(s=>`<option value="${escape(s.code)}">[${escape(s.code)}] ${escape(s.text)}</option>`).join('');
$('standard-reference').innerHTML=standards.map(s=>`<p>${escape(s.subject)} · ${escape(s.version)}<br><a href="${escape(s.source)}" target="_blank" rel="noreferrer noopener">${escape(s.sourceName)}</a> · <a href="${escape(s.officialNotice)}" target="_blank" rel="noreferrer noopener">교육부 고시 확인</a></p>`).join('');
async function request(path, options={}) {
  const response = await fetch(`${config.supabaseUrl}${path}`, {...options, headers:{apikey:config.publishableKey,...(auth?.access_token?{authorization:`Bearer ${auth.access_token}`} : {}),'content-type':'application/json',...options.headers}});
  if (!response.ok) { const result=await response.json().catch(()=>({})); throw Error(result.message || result.error_description || `요청에 실패했습니다 (${response.status}).`); }
  const text=await response.text();
  return text ? JSON.parse(text) : null;
}
async function loadMessages() {
  messages = await request(`/rest/v1/ld_messages?session_id=eq.${session.id}&order=turn_index.asc,created_at.asc&select=*`);
  const div=$('messages');
  div.innerHTML=messages.length ? messages.map(m=>`<div class="bubble ${m.role}" data-id="${escape(m.id)}"><small>${m.role==='student'?'나':`${escape(session.character)} · AI 재구성`}</small><span>${escape(m.content)}</span>${m.role==='assistant'?'<br><button class="speak quiet" type="button">🔊 답변 듣기</button> <button class="report-message quiet" type="button">교사에게 알리기</button>':''}</div>`).join('') : '<div class="empty">인물에게 첫 질문을 건네 보세요.</div>';
  div.scrollTop=div.scrollHeight;
  $('progress').textContent=`${countTurns(messages)} / 10회`;
  const pendingTurn=countTurns(messages)+1;
  const pending=messages.find(m=>m.turn_index===pendingTurn&&m.role==='student');
  if(pending&&!messages.some(m=>m.turn_index===pendingTurn&&m.role==='assistant')){$('message').value=pending.content;inputMode='text';chosenRecording=null;originalTranscript='';}
  await loadRecordings();
}
$('messages').onclick=async e=>{const bubble=e.target.closest('.bubble');if(!bubble)return;if(e.target.classList.contains('report-message')){const reason=prompt('선생님이 확인할 내용을 적어 주세요. 이름이나 연락처는 적지 마세요.');if(reason===null)return;try{if(!reason.trim()||reason.trim().length>1000)throw Error('확인할 내용을 1~1000자로 적어 주세요.');await request('/rest/v1/ld_reports',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({session_id:session.id,message_id:bubble.dataset.id,reason:reason.trim()})});status('선생님께 확인을 요청했습니다.');}catch(err){notice(err.message);}return;}if(!e.target.classList.contains('speak'))return;if(!('speechSynthesis' in window)){notice('이 브라우저에서는 음성 재생을 지원하지 않습니다.');return;}speechSynthesis.cancel();const speech=new SpeechSynthesisUtterance(bubble.querySelector('span').textContent);speech.lang='ko-KR';speechSynthesis.speak(speech);};
async function loadRecordings(){
  if(!session||!config.voiceEnabled)return;
  const turn=countTurns(messages)+1;
  voiceRows=await request(`/rest/v1/ld_recordings?session_id=eq.${session.id}&turn_index=eq.${turn}&order=version.asc&select=*`);
  if(voiceRows.length && !messages.some(m=>m.turn_index===turn&&m.role==='student'))inputMode='voice';
  const pending=messages.some(m=>m.turn_index===turn&&m.role==='student');
  $('record').disabled=voiceRows.length>=4||pending;
  $('transcribe').disabled=!voiceRows.length||pending||!voiceConsent;
  $('voice-note').textContent=`녹음 ${voiceRows.length}/4개 · 남은 수정 횟수 ${Math.max(0,3-Math.max(0,voiceRows.length-1))}회. 체크 전에도 비공개 저장되며 동의 후 듣기와 마지막 녹음의 텍스트 변환이 가능합니다.`;
  $('recordings').innerHTML=voiceRows.map(r=>`<div class="feedback-item">${r.version===1?'최초 녹음':`${r.version-1}차 수정`} <button type="button" class="play-recording quiet" data-path="${escape(r.object_path)}" ${voiceConsent?'':'disabled'}>듣기</button></div>`).join('');
}
async function loadFeedback() {
  const submissions=await request(`/rest/v1/ld_submissions?session_id=eq.${session.id}&order=version.asc&select=*`);
  turnException=await request('/rest/v1/rpc/ld_has_turn_exception',{method:'POST',body:JSON.stringify({p_session:session.id})});
  $('exception-note').hidden=!turnException;
  const result=await request(`/rest/v1/ld_feedback?select=*,ld_submissions!inner(session_id,version)&ld_submissions.session_id=eq.${session.id}&published_at=not.is.null`);
  feedback=result;
  submissionVersion=submissions.length===0 ? 1 : submissions.some(s=>s.version===2) ? 3 : result.some(f=>f.ld_submissions.version===1) ? 2 : 0;
  const drafts=await request(`/rest/v1/ld_summary_drafts?session_id=eq.${session.id}&select=version,content`);
  draftSnapshots=await request(`/rest/v1/ld_summary_draft_versions?session_id=eq.${session.id}&order=version.asc&select=version,content,created_at`);
  $('draft-count').textContent=`1차 초안 ${draftSnapshots.length} / 3개 저장`;
  $('feedback').innerHTML=submissions.map(s=>{const f=result.find(item=>item.submission_id===s.id);return `<div class="feedback-item"><b>${s.version===1?'1차 제출 요약':'2차 수정 요약'}</b><p style="white-space:pre-wrap">${escape(s.content)}</p>${f?`<b>${s.version}차 교사 피드백</b>${f.score!==null&&f.score!==undefined?`<p>확정 점수: ${escape(f.score)} / ${escape(f.score_max)}</p>`:''}<p style="white-space:pre-wrap">${escape(f.teacher_text)}</p>`:'<p class="hint">교사 피드백을 기다리고 있어요.</p>'}</div>`;}).join('');
  if(!submissions.length) $('feedback').textContent='아직 제출한 요약이 없습니다.';
  $('submit-summary').textContent=submissionVersion===2?'수정본 최종 제출':submissionVersion===3?'제출 완료':submissionVersion===0?'교사 피드백 대기':'최종 제출';
  $('submit-summary').disabled=submissionVersion===0 || submissionVersion===3;
  $('summary').readOnly=submissionVersion===0 || submissionVersion===3;
  $('save-summary').disabled=submissionVersion===0 || submissionVersion===3;
  $('send').disabled=submissions.length>0;
  if(submissions.length){$('record').disabled=true;$('transcribe').disabled=true;}
  if ([1,2].includes(submissionVersion) && !$('summary').value) $('summary').value=(submissionVersion===1?draftSnapshots.at(-1)?.content:drafts.find(d=>d.version===2)?.content) || (submissionVersion===2?submissions.find(s=>s.version===1)?.content:'') || '';
  $('counter').textContent=`${countCharacters($('summary').value)} / 300자`;
}
async function signedIn() {
  const profiles=await request(`/rest/v1/ld_profiles?id=eq.${auth.user.id}&select=*`);
  if (!profiles.length) throw Error('교사가 수업 계정을 등록해야 합니다.');
  profile=profiles[0];
  if(teacherEntry&&profile.role!=='teacher')throw Error('교사로 등록된 계정으로 로그인해 주세요.');
  $('login-form').hidden=true; $('student-code-form').hidden=true; $('logout').hidden=false;
  status(`${profile.display_name}님, 환영합니다. (${profile.role==='teacher'?'교사':'학생'})`);
  const workResponse=await fetch('/api/works',{headers:{authorization:`Bearer ${auth.access_token}`}});
  if(!workResponse.ok)throw Error('작품 DB를 불러오지 못했습니다. 서비스 연결을 확인해 주세요.');
  if(workResponse.ok){works=await workResponse.json();$('teacher-work').innerHTML=works.filter(isPilotWork).map(w=>`<option value="${w.id}">${escape(w.category)} · ${escape(w.period)} / ${escape(w.title)} (${escape(w.author)})</option>`).join('');}
  if (profile.role==='teacher') { $('teacher-login-panel').hidden=true;$('account-menu').hidden=false;$('student-settings').hidden=true;$('teacher').hidden=false; await loadWorksPage(1); await loadTeacher(); await loadExamWorks(); await loadMyWorks(); $('account-menu').open=false;$('teacher').scrollIntoView({behavior:'smooth',block:'start'}); return; }
  const details=await request(`/rest/v1/ld_student_details?user_id=eq.${auth.user.id}&select=*`);
  const info=details[0]||{};
  for(const [id,key] of [['grade','grade'],['class-name','class_name'],['student-number','student_number'],['student-name','student_name']])if(!$(id).value)$(id).value=info[key]||'';
  savedStudentDetails={grade:info.grade||'',class_name:info.class_name||'',student_number:info.student_number||'',student_name:info.student_name||''};$('student-fields').disabled=false;
  const consent=await request(`/rest/v1/ld_voice_consent?user_id=eq.${auth.user.id}&select=enabled`);
  voiceConsent=!!consent[0]?.enabled;$('voice-consent').checked=voiceConsent;
  $('voice-consent').disabled=!config.voiceEnabled;
  $('voice-consent-notice').textContent=config.voiceEnabled?`체크 전에도 녹음 파일은 비공개 저장됩니다. 체크하면 본인과 담당 교사가 듣고, 마지막 녹음을 외부 음성 인식 서비스에 보낼 수 있습니다. ${config.voiceNotice}`:'학교의 녹음 저장 조건을 확인 중입니다. 현재 녹음과 이용 동의는 비활성화되어 있습니다.';
  $('student-settings').hidden=false;
  assignments=(await request('/rest/v1/ld_assignments?published=eq.true&select=*&order=created_at.desc')).filter(a=>isPilotWork(works.find(w=>w.id===a.work_id)));
  if (!assignments.length) { notice('공개된 과제가 없습니다. 선생님의 안내를 기다려 주세요.'); return; }
  $('student-assignment').innerHTML='<option value="">과제를 선택해 주세요</option>'+assignments.map(a=>`<option value="${escape(a.id)}">${escape(a.title)}</option>`).join('');
  $('assignment-container').hidden=false;
}
$('student-assignment').onchange=async()=>{const select=$('student-assignment');const assignment=assignments.find(a=>a.id===select.value);if(!assignment){showRubric();return;}select.disabled=true;$('start').disabled=true;try{
  showRubric(assignment);
  const classRows=await request(`/rest/v1/ld_classes?id=eq.${encodeURIComponent(assignment.class_id)}&select=id,school`);
  $('school').value=classRows[0]?.school||'';
  $('question-text').textContent=assignment.prompt;
  $('material-text').textContent=assignment.material?.summary || '';
  $('teacher-material').hidden=!$('material-text').textContent;
  const video=assignment.material?.video;
  $('video-container').hidden=true;$('video-link').removeAttribute('href');$('video-link').textContent='';
  if(video?.url && /^https:\/\//i.test(video.url)){$('video-link').href=video.url;$('video-link').textContent=video.title||'영상 보기';$('video-container').hidden=false;}
  const selectedWork=works.find(w=>w.id===assignment.work_id);
  document.querySelector('.cards').innerHTML=selectedWork?.content?.cards?.length===3?selectedWork.content.cards.map(c=>`<article><b>${escape(c.emoji)}</b><h3>${escape(c.title)}</h3><p>${escape(c.detail)}</p></article>`).join(''):'<p>작품 소개 카드를 불러오지 못했습니다. 아래의 교사 확인 설명을 참고하세요.</p>';
  status(`${profile.display_name}님 · ${assignment.title}`);
  const rows=await request(`/rest/v1/ld_sessions?assignment_id=eq.${assignment.id}&student_id=eq.${auth.user.id}&select=*`);
  if(rows.length){session=rows[0];$('character').value=session.character;$('character').disabled=true;$('start').textContent='대화 이어가기';await loadMessages();await loadFeedback();}
}catch(err){if(!session){select.value='';showRubric();}notice(err.message);}finally{select.disabled=!!session;$('start').disabled=false;}};
async function loadTeacher() {
  const classes=await request(`/rest/v1/ld_classes?teacher_id=eq.${auth.user.id}&select=id,name,school`);teacherClasses=classes;
  $('teacher-class').innerHTML=classes.map(c=>`<option value="${escape(c.id)}">${escape([c.school,c.name].filter(Boolean).join(' · '))}</option>`).join('');
  $('teacher-school').value=classes[0]?.school||'';
  if(!classes.length)status('담당 학급을 먼저 등록해 주세요.');
  const submissions=await request('/rest/v1/ld_submissions?select=*,ld_sessions!inner(student_id,assignment_id,character)&order=created_at.desc');
  const names=await request('/rest/v1/ld_profiles?select=id,display_name');
  const studentDetails=await request('/rest/v1/ld_student_details?select=user_id,school,grade,class_name,student_number,student_name');
  const members=await request('/rest/v1/ld_memberships?select=class_id,student_id');
  $('code-class').innerHTML=classes.map(c=>`<option value="${escape(c.id)}">${escape(c.name)}</option>`).join('');
  const updateCodeStudents=()=>{
    const id=$('code-class').value;$('class-account').textContent=id;$('issued-code').textContent='';
    if(!id){$('code-student').innerHTML='<option value="">학급을 먼저 선택해 주세요</option>';return;}
    const students=members.filter(m=>m.class_id===id).map(m=>{const info=studentDetails.find(x=>x.user_id===m.student_id);return {id:m.student_id,name:info?.student_name||names.find(x=>x.id===m.student_id)?.display_name||'학생',number:info?.student_number||''};});
    const options=['<option value="">번호 또는 학생을 선택해 주세요</option>'];
    for(let number=1;number<=30;number++){
      const found=students.filter(student=>Number(student.number)===number&&student.number.trim()!=='');
      if(found.length)for(const student of found)options.push(`<option value="${escape(student.id)}">${number}번 · ${escape(student.name)}</option>`);
      else options.push(`<option value="unregistered-${number}">${number}번 · 학생 계정 미등록</option>`);
    }
    for(const student of students.filter(item=>!/^\d+$/.test(item.number)||Number(item.number)<1||Number(item.number)>30))options.push(`<option value="${escape(student.id)}">${escape(student.number?student.number+'번':'번호 미입력')} · ${escape(student.name)}</option>`);
    $('code-student').innerHTML=options.join('');
  };
  $('code-class').onchange=updateCodeStudents;updateCodeStudents();
  const teacherAssignments=await request('/rest/v1/ld_assignments?select=id,title,rubric,class_id');
  const allFeedback=await request('/rest/v1/ld_feedback?select=*');
  const teacherDrafts=await request('/rest/v1/ld_teacher_feedback_drafts?select=submission_id,content,score_text,score_max_text');
  const studentDrafts=await request('/rest/v1/ld_summary_draft_versions?select=session_id,version,content,created_at&order=version.asc');
  const drafts=await request('/rest/v1/ld_ai_drafts?select=*&order=created_at.desc');
  const sessions=await request('/rest/v1/ld_sessions?select=id,student_id,assignment_id');
  const exceptions=await request('/rest/v1/ld_turn_exceptions?select=session_id,reason');
  const dashboardClass=$('dashboard-class');const current=dashboardClass.value;
  dashboardClass.innerHTML=classes.map(c=>`<option value="${escape(c.id)}">${escape(c.name)}</option>`).join('');
  if(classes.some(c=>c.id===current))dashboardClass.value=current;
  const renderDashboard=async()=>{
    const classId=dashboardClass.value, list=$('dashboard-list');list.innerHTML='';
    if(!classId){$('dashboard-status').textContent='담당 학급이 없습니다. 학급과 학생 소속을 먼저 등록해 주세요.';return;}
    $('dashboard-status').textContent='코드 발급 현황을 불러오는 중입니다.';
    let codes=null;try{const response=await fetch('/api/teacher/code-status?classId='+encodeURIComponent(classId),{headers:{authorization:`Bearer ${auth.access_token}`}});const data=await response.json();if(!response.ok)throw Error(data.error);codes=data;$('dashboard-status').textContent='';}catch(err){$('dashboard-status').textContent='코드 현황을 확인하지 못했습니다: '+err.message;}
    if(dashboardClass.value!==classId)return;
    const classAssignments=new Set(teacherAssignments.filter(a=>a.class_id===classId).map(a=>a.id));
    const registered=members.filter(m=>m.class_id===classId).map(m=>{const info=studentDetails.find(x=>x.user_id===m.student_id),name=info?.student_name||names.find(n=>n.id===m.student_id)?.display_name||'학생',number=info?.student_number||'';return {...m,name,number};});
    const rows=[];for(let n=1;n<=30;n++){const matches=registered.filter(r=>String(r.number).trim()!==''&&Number(r.number)===n);if(matches.length)rows.push(...matches);else rows.push({student_id:'unregistered-'+n,number:String(n),name:'계정 미등록',unregistered:true});}rows.push(...registered.filter(r=>!/^\d+$/.test(r.number)||Number(r.number)<1||Number(r.number)>30));
    list.innerHTML=rows.map(row=>{const owned=sessions.filter(x=>x.student_id===row.student_id&&classAssignments.has(x.assignment_id));const ids=new Set(owned.map(x=>x.id));const sub=submissions.filter(x=>ids.has(x.session_id));const draftCount=studentDrafts.filter(x=>ids.has(x.session_id)).length;const code=codes?.find(x=>x.student_id===row.student_id);const progress=owned.length?`대화 ${owned.length}건 · 1차 초안 ${draftCount}개 · 1차 제출 ${sub.filter(x=>x.version===1).length}건 · 수정 제출 ${sub.filter(x=>x.version===2).length}건`:'시작 전';return `<tr><th scope="row">${escape([row.number&&row.number+'번',row.name].filter(Boolean).join(' · '))}</th><td>${row.unregistered?'미발급':codes?(code?'발급됨':'미발급'):'확인 불가'}</td><td>${escape(progress)}</td><td><button type="button" class="quiet dashboard-code code-action" data-student="${escape(row.student_id)}">코드 발급</button> ${row.unregistered?'':`<button type="button" class="dashboard-record record-action" data-student="${escape(row.student_id)}">기록 보기</button>`}</td></tr>`;}).join('')||'<tr><td colspan="4">등록된 학생이 없습니다.</td></tr>';
  };
  recordIssuedStudent=(classId,studentId,number)=>{if(!members.some(m=>m.class_id===classId&&m.student_id===studentId)){members.push({class_id:classId,student_id:studentId});studentDetails.push({user_id:studentId,student_number:String(number),student_name:''});names.push({id:studentId,display_name:number+'번'});}if(dashboardClass.value===classId)renderDashboard();};
  dashboardClass.onchange=renderDashboard;$('dashboard-refresh').onclick=renderDashboard;await renderDashboard();
  $('dashboard-list').onclick=e=>{const btn=e.target.closest('button[data-student]');if(!btn)return;const student=btn.dataset.student;if(btn.classList.contains('dashboard-code')){if($('issued-code').textContent&&!confirm('현재 발급된 코드는 다시 볼 수 없습니다. 안전하게 전달한 뒤 다른 학생을 선택하시겠습니까?'))return;$('code-class').value=dashboardClass.value;$('code-class').dispatchEvent(new Event('change'));$('code-student').value=student;$('code-panel').scrollIntoView({behavior:'smooth'});}else{openStudentRecord(student);}};

  $('teacher-progress').innerHTML=sessions.length?sessions.map(s=>{const student=names.find(n=>n.id===s.student_id)?.display_name||'학생';const assignment=teacherAssignments.find(a=>a.id===s.assignment_id)?.title||'과제';return `<div class="feedback-item" data-session="${escape(s.id)}"><b>${escape(student)} · ${escape(assignment)}</b> <button class="inspect-progress quiet" type="button">진행 및 대화 보기</button><div class="progress-detail"></div></div>`;}).join(''):'<p>시작된 학생 대화가 없습니다.</p>';
  $('exception-session').innerHTML=sessions.filter(s=>!exceptions.some(e=>e.session_id===s.id)).map(s=>`<option value="${escape(s.id)}">${escape(names.find(n=>n.id===s.student_id)?.display_name||'학생')} · ${escape(teacherAssignments.find(a=>a.id===s.assignment_id)?.title||'과제')}</option>`).join('');
  $('exception-history').innerHTML=exceptions.map(e=>{const s=sessions.find(x=>x.id===e.session_id);return `<p>${escape(names.find(n=>n.id===s?.student_id)?.display_name||'학생')} · ${escape(e.reason)}</p>`;}).join('');
  const reports=await request('/rest/v1/ld_reports?select=*,ld_messages!inner(content,turn_index),ld_sessions!inner(student_id,assignment_id)&order=created_at.desc');
  $('teacher-reports').innerHTML=reports.length?reports.map(r=>{const student=names.find(n=>n.id===r.ld_sessions.student_id)?.display_name||'학생';const assignment=teacherAssignments.find(a=>a.id===r.ld_sessions.assignment_id)?.title||'과제';return `<div class="feedback-item"><b>${escape(student)} · ${escape(assignment)} · ${r.ld_messages.turn_index}회차</b><p>AI 답변: ${escape(r.ld_messages.content)}</p><p>학생의 확인 요청: ${escape(r.reason)}</p></div>`;}).join(''):'<p>학생의 확인 요청이 없습니다.</p>';
  const content=$('teacher-content');
  function openStudentRecord(studentId){
    const owned=sessions.filter(x=>x.student_id===studentId&&teacherAssignments.some(a=>a.id===x.assignment_id&&a.class_id===dashboardClass.value));
    const info=studentDetails.find(x=>x.user_id===studentId), name=info?.student_name||names.find(n=>n.id===studentId)?.display_name||'학생';
    const dialog=document.createElement('dialog');dialog.className='student-review';dialog.setAttribute('aria-labelledby','student-review-title');
    const label=info?.student_number?info.student_number+'번 · '+name:name;
    dialog.innerHTML='<div class="review-header"><div><p class="eyebrow">학생 기록 · 교사 검토</p><h2 id="student-review-title">'+escape(label)+'</h2><p>대화, 제출물과 피드백을 한곳에서 확인합니다.</p><p class="review-status" role="status" aria-live="polite"></p></div><button type="button" class="quiet review-close">닫기</button></div><div class="review-body"><section class="review-conversations"><h3>대화 원본</h3><p>대화 내용을 불러오는 중입니다.</p></section><section class="review-submissions"><h3>제출물과 평가</h3></section></div>';
    content.append(dialog);const box=dialog.querySelector('.review-submissions'),moved=[];
    for(const session of owned)for(const row of [...content.querySelectorAll(':scope > .teacher-row')].filter(r=>r.dataset.session===session.id)){moved.push(row);box.append(row);}
    if(!moved.length)box.insertAdjacentHTML('beforeend','<p>아직 제출된 요약이 없습니다.</p>');
    dialog.querySelector('.review-close').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{for(const row of moved)content.insertBefore(row,dialog);dialog.remove();},{once:true});dialog.showModal();
    const conversationBox=dialog.querySelector('.review-conversations');
    if(!owned.length){conversationBox.innerHTML='<h3>대화 원본</h3><p>아직 시작한 대화가 없습니다.</p>';return;}
    Promise.all(owned.map(async session=>({session,list:await request('/rest/v1/ld_messages?session_id=eq.'+encodeURIComponent(session.id)+'&order=turn_index.asc,created_at.asc&select=turn_index,role,content')}))).then(results=>{
      if(!dialog.isConnected)return;
      conversationBox.innerHTML='<h3>대화 원본</h3>'+results.map(({session,list})=>'<details><summary>'+escape(teacherAssignments.find(a=>a.id===session.assignment_id)?.title||'과제')+' · '+countTurns(list)+' / 10회</summary>'+ (list.map(m=>'<p><b>'+escape(m.turn_index)+'회 · '+(m.role==='student'?'학생':'AI')+':</b> '+escape(m.content)+'</p>').join('')||'<p>저장된 발화가 없습니다.</p>')+'</details>').join('');
    }).catch(err=>{conversationBox.textContent='대화를 불러오지 못했습니다: '+err.message;});
  }
  if(!submissions.length){content.innerHTML='<p>아직 제출된 학생 요약이 없습니다.</p>';return;}
  content.innerHTML=submissions.map(s=>{const f=allFeedback.find(x=>x.submission_id===s.id);const d=drafts.find(x=>x.submission_id===s.id);const savedDraft=teacherDrafts.find(x=>x.submission_id===s.id);const scores=teacherScores.get(s.id)??{score:savedDraft?.score_text??'',max:savedDraft?.score_max_text??''};const info=studentDetails.find(x=>x.user_id===s.ld_sessions.student_id);const name=info?.student_name||names.find(n=>n.id===s.ld_sessions.student_id)?.display_name||'학생';const classInfo=[teacherClasses.find(c=>c.id===teacherAssignments.find(a=>a.id===s.ld_sessions.assignment_id)?.class_id)?.school,info?.grade&&`${info.grade}학년`,info?.class_name&&`${info.class_name}반`,info?.student_number&&`${info.student_number}번`].filter(Boolean).join(' · ');const assignment=teacherAssignments.find(a=>a.id===s.ld_sessions.assignment_id);const first=s.version===2?submissions.find(x=>x.session_id===s.session_id&&x.version===1):null;const firstFeedback=first&&allFeedback.find(x=>x.submission_id===first.id&&x.published_at);const rubric=(assignment?.rubric||[]).map(r=>r.text||'').join('\n');const snapshots=studentDrafts.filter(d=>d.session_id===s.session_id);return `<article class="teacher-row" data-id="${s.id}" data-session="${s.session_id}"><h3>${escape(name)} · ${s.version}차 요약</h3><p class="hint">${escape(assignment?.title||'과제')}${classInfo?' · '+escape(classInfo):''}</p><details><summary>확정된 루브릭 보기</summary><p style="white-space:pre-wrap">${escape(rubric||'루브릭을 불러오지 못했습니다.')}</p></details>${first?`<div class="feedback-item"><b>1차 요약 원본</b><p>${escape(first.content)}</p><b>1차 확정 피드백</b><p>${escape(firstFeedback?.teacher_text||'공개된 1차 피드백 없음')}</p></div>`:''}<b>${s.version===2?'수정 요약':'제출 요약'}</b><p>${escape(s.content)}</p><details><summary>학생의 1차 초안 ${snapshots.length}개 보기</summary>${snapshots.map(d=>`<p><b>초안 ${d.version}</b><br>${escape(d.content)}</p>`).join('')||'<p>저장된 초안이 없습니다.</p>'}</details><button class="show-messages quiet" type="button">원본 대화 보기</button><div class="teacher-messages"></div><div class="ai-draft feedback-item" ${d?'':'hidden'}><b>AI 평가 초안 · 교사 검토용</b><p style="white-space:pre-wrap">${escape(d?.content || '')}</p></div><label>교사 피드백</label><textarea rows="3" ${f?.published_at?'disabled':''}>${escape(f?.teacher_text ?? teacherEdits.get(s.id) ?? teacherDrafts.find(x=>x.submission_id===s.id)?.content ?? '')}</textarea>${f?.published_at?`<p>확정 점수: ${f.score==null?'판단 보류':`${escape(f.score)} / ${escape(f.score_max)}`}</p>`:`<div class="row"><label>점수 (선택)<input class="teacher-score" inputmode="decimal" maxlength="7" value="${escape(scores.score)}"></label><label>만점<input class="teacher-score-max" inputmode="decimal" maxlength="7" value="${escape(scores.max)}"></label></div><p class="hint">점수와 만점을 함께 입력하거나 모두 비워 판단을 보류합니다.</p>`}${f?.published_at?'<p>공개 완료</p>':'<div class="actions"><button class="make-draft quiet" type="button">AI 평가 초안 만들기</button><label class="ai-agreement"><input type="checkbox" class="agree-ai"> AI 초안을 원본과 비교했고 교사 의견에 반영하는 데 동의합니다</label><button class="copy-draft quiet" type="button">동의한 AI 초안 반영</button><button class="save-teacher-draft quiet" type="button">교사 초안 저장</button><button class="publish-feedback" type="button">피드백 보내기</button></div>'}</article>`;}).join('');
}
async function generateDraft(data){const response=await fetch('/api/draft',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error);return result;}
let worksPage=1;
async function loadWorksPage(page) {
  $('works-status').textContent='작품 목록을 불러오는 중입니다.';
  $('works-prev').disabled=true; $('works-next').disabled=true; $('works-refresh').disabled=true;
  try {
    const response=await fetch(`/api/teacher/works?page=${page}`,{headers:{authorization:`Bearer ${auth.access_token}`}});
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'작품 목록을 불러오지 못했습니다.');
    worksPage=result.page;
    $('works-list').innerHTML=result.items.map(w=>`<tr><th scope="row">${escape(w.title||'미등록')}</th><td>${escape(w.author||'미등록')}</td><td>${escape(w.publication_year==null?'발표 연도 확인 필요':`DB 등록 연도: ${w.publication_year}년`)}${w.yearNote?`<p class="hint">${escape(w.yearNote)}</p>`:''}</td><td>${escape(w.category||'미등록')}</td><td>${escape(w.period||'미등록')}</td><td>${escape([w.genre,w.form].filter(Boolean).join(' · ')||'미등록')}</td><td>${escape(w.missingFields?.length?'구조화 미등록: '+w.missingFields.join(', '):'구조화 8개 항목 등록됨')}<p class="hint">${escape(w.reviewStatus||'검토 상태 미등록')}</p></td></tr>`).join('');
    filterWorksPage();
    const incomplete=result.items.filter(w=>w.missingFields?.length).length;
    $('works-status').textContent=result.items.length?`${result.total===null?'전체 건수 확인 불가':`전체 ${result.total}개 작품`} · 현재 페이지 ${result.items.length}개 중 구조화 미등록 ${incomplete}개`:'등록된 작품이 없습니다.';
    $('works-page').textContent=result.total===null?`${worksPage}쪽`:`${worksPage} / ${Math.max(1,Math.ceil(result.total/result.pageSize))}쪽`;
    $('works-prev').disabled=worksPage<=1;
    $('works-next').disabled=result.total===null?result.items.length<result.pageSize:worksPage*result.pageSize>=result.total;
  } catch(err) {
    $('works-list').replaceChildren(); $('works-page').textContent=''; $('works-status').textContent=err.message;
  } finally { $('works-refresh').disabled=false; }
}
let examWorks=[];
function renderExamWorks(){
 const year=$('exam-year-filter').value,genre=$('exam-genre-filter').value,query=$('exam-search').value.trim().toLocaleLowerCase('ko');
 const visible=examWorks.filter(w=>(!year||String(w.exam_year)===year)&&(!genre||w.genre===genre)&&(!query||[w.title,w.author].some(x=>String(x||'').toLocaleLowerCase('ko').includes(query))));
 $('exam-list').innerHTML=visible.map(w=>`<tr><th scope="row">${escape(w.exam_year)}${w.exam_variant?' · '+escape(w.exam_variant):''}</th><td>${escape(w.genre)}</td><td>${escape(w.title)}</td><td>${escape(w.author||'미상')}</td><td>${w.verified?'교사 확인':'확인 전'}</td><td>${/^https:\/\//i.test(w.source_url||'')?`<a href="${escape(w.source_url)}" target="_blank" rel="noopener noreferrer">출처 열기</a>`:'출처 확인 필요'}${w.source_note?'<br>'+escape(w.source_note):''}</td></tr>`).join('')||'<tr><td colspan="6">표시할 작품이 없습니다.</td></tr>';
 $('exam-status').textContent=`등록 ${examWorks.length}건 · 검색 결과 ${visible.length}건`;
}
async function loadExamWorks(){
 $('exam-status').textContent='수능 작품을 불러오는 중입니다.';
 try{examWorks=await request('/rest/v1/ld_exam_works?select=id,exam_year,exam_variant,genre,title,author,source_url,source_note,verified&order=exam_year.desc,title.asc&limit=1000');const select=$('exam-year-filter'),old=select.value;select.innerHTML='<option value="">전체 학년도</option>'+[...new Set(examWorks.map(w=>w.exam_year))].sort((a,b)=>b-a).map(y=>`<option value="${escape(y)}">${escape(y)}학년도</option>`).join('');select.value=old;renderExamWorks();return true;}catch(err){examWorks=[];$('exam-list').innerHTML='<tr><td colspan="6">목록을 불러올 수 없습니다.</td></tr>';$('exam-status').textContent='수능 작품 DB 설정 또는 연결을 확인해 주세요. '+err.message;return false;}
}
$('exam-refresh').onclick=loadExamWorks;
for(const id of ['exam-year-filter','exam-genre-filter','exam-search'])$(id).addEventListener('input',renderExamWorks);
$('exam-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type=submit]');let saved=false;button.disabled=true;try{if(profile?.role!=='teacher')throw Error('교사 로그인이 필요합니다.');const source=$('exam-source').value.trim();let sourceUrl;try{sourceUrl=new URL(source);}catch{throw Error('출처 주소를 확인해 주세요.');}if(sourceUrl.protocol!=='https:')throw Error('HTTPS 출처 주소를 입력해 주세요.');const item={teacher_id:auth.user.id,exam_year:Number($('exam-year').value),exam_variant:$('exam-variant').value.trim(),genre:$('exam-genre').value,title:$('exam-work-title').value.trim(),author:$('exam-author').value.trim(),source_url:source,source_note:$('exam-source-note').value.trim(),verified:$('exam-verified').checked};if(!item.title)throw Error('작품명을 입력해 주세요.');await request('/rest/v1/ld_exam_works',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify(item)});saved=true;form.reset();if(!await loadExamWorks())throw Error('목록 조회 실패');status('수능 출제 작품을 등록했습니다.');}catch(err){$('exam-status').textContent=saved?'등록은 완료됐지만 목록을 새로 불러오지 못했습니다. 새로고침해 확인해 주세요.':'등록하지 못했습니다: '+err.message;}finally{button.disabled=false;}};
async function loadMyWorks(){try{const rows=await request('/rest/v1/ld_teacher_works?select=id,title,author,genre,source_url,rights_note&order=created_at.desc&limit=1000');$('my-works-list').innerHTML=rows.map(w=>`<tr><th scope="row">${escape(w.title)}</th><td>${escape(w.author)}</td><td>${escape(w.genre||'미입력')}</td><td>${/^https:\/\//i.test(w.source_url)?`<a href="${escape(w.source_url)}" target="_blank" rel="noopener noreferrer">출처 열기</a>`:'확인 필요'}</td><td>${escape(w.rights_note)}</td></tr>`).join('')||'<tr><td colspan="5">등록된 작품이 없습니다.</td></tr>';$('my-works-status').textContent=`등록 ${rows.length}건`;return true;}catch(err){$('my-works-status').textContent='작품 자료함 DB 설정 또는 연결을 확인해 주세요. '+err.message;return false;}}
$('my-works-refresh').onclick=loadMyWorks;
$('my-works-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');let saved=false;button.disabled=true;try{const source=$('my-work-source').value.trim();let url;try{url=new URL(source);}catch{throw Error('출처 주소를 확인해 주세요.');}if(url.protocol!=='https:')throw Error('HTTPS 출처 주소가 필요합니다.');const data={teacher_id:auth.user.id,title:$('my-work-title').value.trim(),author:$('my-work-author').value.trim(),genre:$('my-work-genre').value.trim(),description:$('my-work-description').value.trim(),source_url:source,rights_note:$('my-work-rights').value.trim()};if(!data.title||!data.author||!data.description||!data.rights_note)throw Error('작품명·작가·설명·이용 범위를 입력해 주세요.');await request('/rest/v1/ld_teacher_works',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify(data)});saved=true;form.reset();if(!await loadMyWorks())throw Error('목록 조회 실패');status('작품 자료를 저장했습니다.');}catch(err){$('my-works-status').textContent=saved?'저장은 완료됐지만 목록을 새로 불러오지 못했습니다. 새로고침해 확인해 주세요.':'저장하지 못했습니다: '+err.message;}finally{button.disabled=false;}};
function filterWorksPage(){const term=$('works-search').value.trim().toLocaleLowerCase();for(const row of $('works-list').rows)row.hidden=!!term&&!row.textContent.toLocaleLowerCase().includes(term);$('works-filter-note').textContent=term?'현재 페이지에서 검색 중입니다.':'';}
$('works-search').addEventListener('input',filterWorksPage);
$('works-refresh').onclick=()=>loadWorksPage(worksPage);
$('works-prev').onclick=()=>loadWorksPage(worksPage-1);
$('works-next').onclick=()=>loadWorksPage(worksPage+1);
$('teacher-class').onchange=()=>{rubricDraftId=null;$('teacher-school').value=teacherClasses.find(c=>c.id===$('teacher-class').value)?.school||'';};
$('save-school').onclick=async()=>{try{const id=$('teacher-class').value,school=$('teacher-school').value.trim();if(!id||!school)throw Error('담당 학급과 학교명을 입력해 주세요.');await request(`/rest/v1/ld_classes?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{prefer:'return=minimal'},body:JSON.stringify({school})});const row=teacherClasses.find(c=>c.id===id);if(row)row.school=school;status('담당 학급의 학교명을 저장했습니다.');}catch(err){notice(err.message);}};
$('teacher-progress').onclick=async e=>{if(!e.target.classList.contains('inspect-progress'))return;const row=e.target.closest('[data-session]');try{e.target.disabled=true;const list=await request(`/rest/v1/ld_messages?session_id=eq.${encodeURIComponent(row.dataset.session)}&order=turn_index.asc,created_at.asc&select=turn_index,role,content`);row.querySelector('.progress-detail').innerHTML=`<p>완료된 대화 ${countTurns(list)} / 10회</p>`+(list.length?list.map(m=>`<p><b>${m.turn_index}회 · ${m.role==='student'?'학생':'AI'}:</b> ${escape(m.content)}</p>`).join(''):'<p>아직 발화가 없습니다.</p>');}catch(err){notice(err.message);}finally{e.target.disabled=false;}};
$('grant-exception').onclick=async()=>{try{const session_id=$('exception-session').value,reason=$('exception-reason').value.trim();if(!session_id||!reason||reason.length>1000)throw Error('학생 대화와 예외 사유를 1~1000자로 입력해 주세요.');await request('/rest/v1/ld_turn_exceptions',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({session_id,teacher_id:auth.user.id,reason})});$('exception-reason').value='';await loadTeacher();status('대화 횟수 예외와 사유를 기록했습니다.');}catch(err){notice(err.message);}};
$('draft-rubric').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const id=$('teacher-class').value;if(!id)throw Error('담당 학급을 선택해 주세요.');const original=$('rubric').value;const context={standardCode:$('standard-list').value,title:$('assignment-title').value,question:$('assignment-question').value,material:$('material').value};const result=await generateDraft({type:'rubric',classId:id,...context});if($('teacher-class').value!==id||$('rubric').value!==original||$('standard-list').value!==context.standardCode||$('assignment-title').value!==context.title||$('assignment-question').value!==context.question||$('material').value!==context.material){status('생성 중 과제나 루브릭이 변경되어 초안을 적용하지 않았습니다. 다시 요청해 주세요.');return;}$('rubric').value=result.text;rubricDraftId=result.draftId;status('AI 루브릭 초안입니다. 검토하고 수정한 뒤 확정해 주세요.');}catch(err){notice(err.message);}finally{button.disabled=false;}};
$('publish-assignment').onclick=async()=>{try{const class_id=$('teacher-class').value,work_id=Number($('teacher-work').value),title=$('assignment-title').value.trim(),prompt=$('assignment-question').value.trim(),material=$('material').value.trim(),rubric=$('rubric').value.trim(),videoUrl=$('video-url').value.trim(),videoTitle=$('video-title').value.trim(),standard=standards.find(s=>s.code===$('standard-list').value);if(!class_id||!work_id||!title||!prompt||!material||!rubric||!standard)throw Error('학급·작품과 과제 내용을 모두 입력해 주세요.');if(!$('standard-verified').checked)throw Error('성취기준의 공식 고시와 현행 여부를 확인해 주세요.');if(videoUrl&&(!/^https:\/\//i.test(videoUrl)||!videoTitle))throw Error('영상의 https 주소와 제목을 함께 입력해 주세요.');await request('/rest/v1/ld_assignments',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({class_id,work_id,title,prompt,standard_code:standard.code,material:{summary:material,source:'https://ibook.vivasam.com/CBS_iBook/936/contents/index.html',standard:{...standard,verified_by:auth.user.id,verified_at:new Date().toISOString()},video:videoUrl?{url:videoUrl,title:videoTitle}:null},rubric:[{text:rubric}],rubric_draft_id:rubricDraftId,rubric_confirmed:true,published:true})});status('교사가 확인한 과제와 루브릭을 공개했습니다.');}catch(err){notice(err.message);}};
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;let authenticated=false;
  try{
    if(!config?.supabaseUrl||!config?.publishableKey)throw Error('서버 연결 설정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    status('로그인 정보를 확인하고 있습니다.');
    try{auth=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});authenticated=true;}
    catch(err){if(/400|401/.test(err.message)||/invalid login credentials/i.test(err.message))throw Error('이메일 또는 비밀번호를 확인해 주세요. 이 수업의 Supabase에 등록된 교사 계정이 필요합니다.');throw err;}
    $('password').value='';await signedIn();
  }catch(err){auth=null;profile=null;$('password').value='';$('login-form').hidden=false;$('student-code-form').hidden=teacherEntry;$('teacher-login-panel').hidden=!teacherEntry;$('logout').hidden=true;$('teacher').hidden=true;$('student-settings').hidden=false;$('assignment-container').hidden=true;notice(authenticated?'로그인은 되었지만 학습 공간을 불러오지 못했습니다: '+err.message:err.message);}
  finally{button.disabled=false;}
});
$('student-code-form').addEventListener('submit',async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;try{const response=await fetch('/api/student/code-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({classId:$('student-class-code').value.trim(),code:$('student-login-code').value.trim()})});const result=await response.json();if(!response.ok)throw Error(result.error||'로그인에 실패했습니다.');auth=result;$('student-login-code').value='';await signedIn();}catch(err){auth=null;profile=null;$('student-login-code').value='';$('login-form').hidden=true;$('student-code-form').hidden=false;$('logout').hidden=true;notice(err.message);}finally{button.disabled=false;}});
$('practice-class-fill').onclick=()=>{$('new-school').value='교사 체험용';$('new-grade').value='1';$('new-class-number').value='1';$('class-management').scrollIntoView({behavior:'smooth',block:'start'});$('new-school').focus();};
$('practice-refresh').onclick=async()=>{try{if(teacherEdits.size||teacherScores.size){status('작성 중인 피드백을 먼저 저장해 주세요.');return;}if($('issued-code').textContent){status('발급된 코드를 먼저 안전하게 전달하거나 기록해 주세요.');return;}await loadTeacher();status('교사 학습 기록을 새로 불러왔습니다.');}catch(err){notice(err.message);}};
$('class-form').onsubmit=async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;try{const response=await fetch('/api/teacher/create-class',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:JSON.stringify({school:$('new-school').value,grade:Number($('new-grade').value),classNumber:Number($('new-class-number').value)})});const result=await response.json();if(!response.ok)throw Error(result.error||'학급을 만들지 못했습니다.');await loadTeacher();for(const id of ['code-class','dashboard-class','teacher-class']){$(id).value=result.id;$(id).dispatchEvent(new Event('change'));}$('class-form-status').textContent='학급을 추가했습니다. 학생 번호를 선택해 코드를 발급해 주세요.';}catch(err){$('class-form-status').textContent=err.message;}finally{button.disabled=false;}};
$('prepare-classes').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const response=await fetch('/api/teacher/prepare-classes',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:'{}'});const result=await response.json();if(!response.ok)throw Error(result.error||'학급을 준비하지 못했습니다.');await loadTeacher();status(result.created?`1학년 1~5반을 준비했습니다. 새 학급 ${result.created}개를 만들었습니다. 학생 계정과 소속을 등록해 주세요.`:'1학년 1~5반이 이미 준비되어 있습니다.');}catch(err){notice(err.message);}finally{button.disabled=false;}};
$('issue-code').onclick=async e=>{const button=e.currentTarget,studentId=$('code-student').value,classId=$('code-class').value;try{if(!classId||!studentId)throw Error('학급과 학생 번호를 선택해 주세요.');if(!confirm('코드를 발급하면 해당 학생의 기존 코드와 로그인 세션이 차단됩니다. 계속할까요?'))return;button.disabled=true;$('issued-code').textContent='';const response=await fetch('/api/teacher/student-code',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:JSON.stringify(studentId.startsWith('unregistered-')?{classId,studentNumber:Number(studentId.slice(13))}:{classId,studentId})});const result=await response.json();if(!response.ok)throw Error(result.error||'코드를 발급하지 못했습니다.');if(studentId.startsWith('unregistered-')){const option=$('code-student').selectedOptions[0];option.value=result.studentId;option.textContent=option.textContent.replace('학생 계정 미등록','학생 계정 생성됨');recordIssuedStudent(classId,result.studentId,Number(studentId.slice(13)));} $('issued-code').textContent=`반 계정: ${result.classId} · 개인 비밀코드: ${result.code} (이 화면을 벗어나면 다시 볼 수 없습니다.)`;$('code-issue-status').textContent='발급했습니다. 학생 본인에게 안전하게 전달해 주세요.';status('학생 본인에게 코드를 안전하게 전달해 주세요.');$('dashboard-refresh').click();}catch(err){$('code-issue-status').textContent=err.message;notice(err.message);}finally{button.disabled=false;}};
$('next-code-student').onclick=()=>{const select=$('code-student');if(select.selectedIndex<0||select.selectedIndex>=select.options.length-1){notice('다음 번호의 등록된 학생이 없습니다.');return;}if($('issued-code').textContent&&!confirm('현재 코드를 전달하거나 안전하게 기록했나요? 다음 학생을 선택하면 다시 볼 수 없습니다.'))return;select.selectedIndex++;$('issued-code').textContent='';status(select.value.startsWith('unregistered-')?'선택한 번호에 코드를 발급하면 학생 계정이 생성됩니다.':'다음 학생을 선택했습니다. 코드를 발급해 주세요.');};
$('code-student').onchange=()=>{$('issued-code').textContent='';if($('code-student').value.startsWith('unregistered-'))status('선택한 번호에 코드를 발급하면 학생 계정이 생성됩니다.');};
const currentStudentDetails=()=>({grade:$('grade').value.trim(),class_name:$('class-name').value.trim(),student_number:$('student-number').value.trim(),student_name:$('student-name').value.trim()});
$('save-student-details').onclick=async()=>{try{if(profile?.role!=='student')throw Error('학생 계정으로 학습 공간을 열어 주세요.');const details=currentStudentDetails();if(Object.values(details).some(v=>!v))throw Error('학년·반·번호·이름을 모두 입력해 주세요.');await request('/rest/v1/ld_student_details?on_conflict=user_id',{method:'POST',headers:{prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:auth.user.id,...details,updated_at:new Date().toISOString()})});savedStudentDetails=details;status('학습 정보를 저장했습니다.');}catch(err){notice(err.message);}};
$('voice-consent').onchange=async e=>{const checkbox=e.target,desired=checkbox.checked;checkbox.disabled=true;try{if(profile?.role!=='student'||!config.voiceEnabled)throw Error('학교의 녹음 저장 조건 확인이 필요합니다.');await request('/rest/v1/ld_voice_consent?on_conflict=user_id',{method:'POST',headers:{prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:auth.user.id,enabled:desired,notice:config.voiceNotice,updated_at:new Date().toISOString()})});voiceConsent=desired;if(!desired){chosenRecording=null;originalTranscript='';}if(session){await loadRecordings();if(submissionVersion!==1){$('record').disabled=true;$('transcribe').disabled=true;}}status(desired?'녹음 이용 동의를 저장했습니다.':'이용을 비활성화했습니다. 저장된 녹음은 보관됩니다.');}catch(err){checkbox.checked=voiceConsent;notice(err.message);}finally{checkbox.disabled=!config.voiceEnabled;}};
$('logout').onclick=()=>{if((summaryDirty||teacherEdits.size||teacherScores.size)&&!confirm('저장하지 않은 요약 또는 피드백이 있습니다. 학습 공간을 나가면 사라집니다. 계속할까요?'))return;summaryDirty=false;teacherEdits.clear();teacherScores.clear();if(recorder?.state==='recording'){recorder.onstop=null;recorder.stop();recorder.stream.getTracks().forEach(t=>t.stop());}if('speechSynthesis' in window)speechSynthesis.cancel();auth=null;location.reload();};
$('start').onclick=async()=>{try{if(!auth||profile?.role!=='student')throw Error('학생 계정으로 접속해 주세요.');const assignment=assignments.find(a=>a.id===$('student-assignment').value);if(!assignment)throw Error('수업 과제를 먼저 선택해 주세요.');if(!session){const result=await request('/rest/v1/ld_sessions',{method:'POST',headers:{prefer:'return=representation'},body:JSON.stringify({assignment_id:assignment.id,student_id:auth.user.id,character:$('character').value})});session=result[0];$('character').disabled=true;$('student-assignment').disabled=true;}await loadMessages();await loadFeedback();chatNotice('대화가 시작되었습니다. 아래에 질문을 입력하고 보내 주세요.');$('message').focus();}catch(err){notice(err.message);chatNotice(err.message,!auth||profile?.role!=='student');}};
$('chat-form').onsubmit=async e=>{e.preventDefault();const button=$('send');button.disabled=true;try{if(!session)throw Error('먼저 대화를 시작해 주세요.');if(inputMode==='voice'&&!chosenRecording)throw Error('마지막 녹음을 글로 변환하거나 키보드 입력으로 전환해 주세요.');const content=$('message').value.trim();if(!content)throw Error('질문이나 생각을 입력해 주세요.');let turn=countTurns(messages)+1;const pending=messages.find(m=>m.role==='student'&&m.turn_index===turn);if(pending&&pending.content!==content)throw Error('이전 응답을 먼저 다시 요청해 주세요.');if(!pending){await request('/rest/v1/ld_messages',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({session_id:session.id,turn_index:turn,role:'student',content,recording_id:chosenRecording,transcript_original:originalTranscript||null})});await loadMessages();}const response=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:JSON.stringify({sessionId:session.id,turnIndex:turn})});const data=await response.json();if(!response.ok)throw Error(data.error);if($('message').value.trim()===content)$('message').value='';chosenRecording=null;originalTranscript='';inputMode='text';await loadMessages();chatNotice('답변을 받았습니다. 이어서 대화를 나눠 보세요.');}catch(err){notice(err.message);chatNotice(err.message,!auth||profile?.role!=='student');}finally{button.disabled=false;}};
$('use-typed').onclick=()=>{inputMode='text';chosenRecording=null;originalTranscript='';status('키보드 입력으로 전환했습니다.');$('message').focus();};
$('record').onclick=async()=>{try{
  if(!session)throw Error('먼저 대화를 시작해 주세요.');
  if(!config.voiceEnabled)throw Error('음성 저장 이용 조건이 아직 확정되지 않았습니다.');
  if(recorder?.state==='recording'){recorder.stop();$('record').disabled=true;return;}
  if(voiceRows.length>=4)throw Error('이번 차례의 녹음 네 개를 모두 사용했습니다.');
  if(!confirm(`녹음은 체크 전에도 비공개 저장소에 최대 4개까지 저장됩니다. 이용에 동의하면 본인과 담당 교사가 듣고 마지막 녹음을 음성 인식 서비스에 전송할 수 있습니다. ${config.voiceNotice} 녹음을 저장할까요?`))return;
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw Error('이 브라우저에서 녹음할 수 없습니다. 텍스트를 사용해 주세요.');
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});recordingChunks=[];
  const preferred=['audio/webm','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!preferred){stream.getTracks().forEach(t=>t.stop());throw Error('이 브라우저는 지원되는 녹음 형식이 없습니다. 텍스트를 사용해 주세요.');}
  recorder=new MediaRecorder(stream,{mimeType:preferred});recorder.ondataavailable=e=>{if(e.data.size)recordingChunks.push(e.data);};
  recorder.onstop=async()=>{try{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(recordingChunks,{type:preferred});if(!blob.size)throw Error('녹음이 비어 있습니다.');if(blob.size>10485760)throw Error('녹음 크기는 10MB 이하여야 합니다.');const turn=countTurns(messages)+1, version=voiceRows.length+1, ext=preferred.split('/')[1];const path=`${auth.user.id}/${session.id}/${turn}/${version}-${crypto.randomUUID()}.${ext}`;
    const response=await fetch(`${config.supabaseUrl}/storage/v1/object/ld-voice/${path}`,{method:'POST',headers:{apikey:config.publishableKey,authorization:`Bearer ${auth.access_token}`,'content-type':preferred},body:blob});if(!response.ok)throw Error('녹음을 저장하지 못했습니다.');
    await request('/rest/v1/ld_recordings',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({session_id:session.id,turn_index:turn,version,object_path:path})});chosenRecording=null;originalTranscript='';inputMode='voice';await loadRecordings();status('녹음을 저장했습니다.');
  }catch(err){notice(err.message);}finally{$('record').textContent='🎙 녹음 시작';$('record').disabled=voiceRows.length>=4;}};
  recorder.start();$('record').textContent='■ 녹음 끝내기';status('녹음 중입니다. 끝내기 버튼을 누르면 저장합니다.');
}catch(err){notice(err.message);}};
$('recordings').onclick=async e=>{if(!e.target.classList.contains('play-recording'))return;try{const response=await fetch(`${config.supabaseUrl}/storage/v1/object/authenticated/ld-voice/${e.target.dataset.path}`,{headers:{apikey:config.publishableKey,authorization:`Bearer ${auth.access_token}`}});if(!response.ok)throw Error('녹음을 불러오지 못했습니다.');const url=URL.createObjectURL(await response.blob());const audio=new Audio(url);audio.onended=()=>URL.revokeObjectURL(url);await audio.play();}catch(err){notice(err.message);}};
$('transcribe').onclick=async()=>{try{if(!voiceRows.length)throw Error('먼저 녹음해 주세요.');const response=await fetch('/api/transcribe',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:JSON.stringify({sessionId:session.id,turnIndex:countTurns(messages)+1})});const data=await response.json();if(!response.ok)throw Error(data.error);originalTranscript=data.text;chosenRecording=voiceRows.find(r=>r.version===data.version)?.id || null;$('message').value=data.text;status('마지막 녹음의 인식 결과를 확인하고 수정한 뒤 보내 주세요.');}catch(err){notice(err.message);}};
$('summary').oninput=()=>{summaryDirty=true;$('counter').textContent=`${countCharacters($('summary').value)} / 300자`;};
window.addEventListener('beforeunload',event=>{if(summaryDirty||teacherEdits.size||teacherScores.size){event.preventDefault();event.returnValue='';}});
$('refresh-feedback').onclick=async()=>{try{if(!session)throw Error('먼저 수업 과제와 대화를 선택해 주세요.');await loadFeedback();status('제출 내역과 공개된 피드백을 확인했습니다.');}catch(err){notice(err.message);}};
$('view-student-feedback').onclick=async()=>{try{if(!auth||profile?.role!=='student')throw Error('학생 계정으로 먼저 로그인해 주세요.');if(!session){$('student-assignment').scrollIntoView({behavior:'smooth',block:'center'});throw Error('피드백을 보려면 먼저 수업 과제를 선택해 주세요.');}await loadFeedback();$('feedback').scrollIntoView({behavior:'smooth',block:'center'});status('제출 내역과 공개된 피드백을 확인했습니다.');}catch(err){notice(err.message);}};
$('save-summary').onclick=async()=>{try{if(!session||![1,2].includes(submissionVersion))throw Error('저장할 수 있는 초안이 없습니다.');const content=$('summary').value;if(submissionVersion===1){if(draftSnapshots.length>=3)throw Error('1차 초안 3개를 모두 저장했습니다. 현재 글을 다듬어 최종 제출해 주세요.');const version=draftSnapshots.length+1;await request('/rest/v1/ld_summary_draft_versions',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({session_id:session.id,version,content})});draftSnapshots=await request(`/rest/v1/ld_summary_draft_versions?session_id=eq.${session.id}&order=version.asc&select=version,content,created_at`);$('draft-count').textContent=`1차 초안 ${draftSnapshots.length} / 3개 저장`;}else await request('/rest/v1/ld_summary_drafts?on_conflict=session_id,version',{method:'POST',headers:{prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({session_id:session.id,version:2,content,updated_at:new Date().toISOString()})});if($('summary').value===content)summaryDirty=false;status(summaryDirty?'초안을 저장한 뒤 추가로 수정한 내용이 있습니다. 다시 저장해 주세요.':'초안을 저장했습니다.');}catch(err){notice(err.message);}};
$('teacher-content').oninput=e=>{const row=e.target.closest('.teacher-row');if(!row)return;if(e.target.tagName==='TEXTAREA')teacherEdits.set(row.dataset.id,e.target.value);if(e.target.classList.contains('teacher-score')||e.target.classList.contains('teacher-score-max'))teacherScores.set(row.dataset.id,{score:row.querySelector('.teacher-score').value,max:row.querySelector('.teacher-score-max').value});};
$('submit-summary').onclick=async()=>{
  const button=$('submit-summary'),field=$('summary');button.disabled=true;field.readOnly=true;
  try{
    const missing=[];const add=(label,target)=>missing.push({label,target});
    if(profile?.role!=='student')add('학생 계정으로 로그인해 주세요.','account-menu');
    if(!session)add('수업 과제를 선택하고 대화를 시작해 주세요.','workspace');
    if(session&&!$('school').value.trim())add('학교명이 표시되지 않습니다. 선생님께 설정을 요청해 주세요.','school');
    const details=currentStudentDetails();
    for(const [key,label,id] of [['grade','학년','grade'],['class_name','반','class-name'],['student_number','번호','student-number'],['student_name','이름','student-name']])if(!details[key])add(label+'을(를) 입력해 주세요.',id);
    if(profile?.role==='student'&&Object.values(details).every(Boolean)&&JSON.stringify(details)!==JSON.stringify(savedStudentDetails))add('학습 정보를 저장해 주세요.','save-student-details');
    for(let i=1;i<=3;i++)if(!document.querySelector('input[name="q'+i+'"]:checked'))add('퀴즈 '+i+'번 답을 선택해 주세요.','quiz');
    const turns=countTurns(messages);
    if(turns<10&&!turnException)add('대화를 '+(10-turns)+'회 더 완료해 주세요. (현재 '+turns+'/10회)','workspace');
    const pending=messages.some(m=>m.role==='student'&&!messages.some(a=>a.role==='assistant'&&a.turn_index===m.turn_index));
    if(pending)add('답변을 기다리는 대화가 있습니다. 대화 보내기를 다시 눌러 응답을 완료해 주세요.','message');
    else if($('message').value.trim()&&submissionVersion===1)add('작성한 대화가 아직 전송되지 않았습니다. 보내거나 내용을 지워 주세요.','message');
    if(!field.value.trim())add('요약 내용을 입력해 주세요.','summary');
    else if(!validSummary(field.value))add('요약을 300자 이내로 줄여 주세요. (현재 '+countCharacters(field.value)+'자)','summary');
    if(missing.length){$('submission-notice').innerHTML='<strong>제출 전 확인할 항목 '+missing.length+'개</strong><ul>'+missing.map(item=>'<li><a href="#'+item.target+'">'+escape(item.label)+'</a></li>').join('')+'</ul>';$('submission-notice').focus();return;}
    if(![1,2].includes(submissionVersion))throw Error('지금은 제출할 수 없습니다.');
    const content=field.value;const response=await fetch('/api/submission',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${auth.access_token}`},body:JSON.stringify({sessionId:session.id,version:submissionVersion,content})});
    const result=await response.json();if(!response.ok)throw Error(result.error);if(field.value===content)summaryDirty=false;
    await loadFeedback();$('submission-notice').textContent='요약을 제출했습니다.';status('요약을 제출했습니다.');
  }catch(err){$('submission-notice').textContent=err.message;notice(err.message);}
  finally{if([1,2].includes(submissionVersion)){button.disabled=false;field.readOnly=false;}}
};
$('submission-notice').addEventListener('click',e=>{const link=e.target.closest('a');if(!link)return;const target=$(link.getAttribute('href').slice(1));if(target?.id==='account-menu')target.open=true;});
$('teacher-content').onclick=async e=>{const row=e.target.closest('.teacher-row');if(!row)return;try{if(e.target.classList.contains('show-messages')){const list=await request(`/rest/v1/ld_messages?session_id=eq.${row.dataset.session}&order=turn_index.asc,created_at.asc&select=*`);const recordings=[];row.querySelector('.teacher-messages').innerHTML=list.map(m=>{const rec=recordings.find(r=>r.id===m.recording_id);return `<p><b>${m.role==='student'?'학생':'AI'}:</b> ${escape(m.content)} ${rec?`<button type="button" class="teacher-play quiet" data-path="${escape(rec.object_path)}">제출 음성 듣기</button>`:''}</p>`;}).join('');}if(e.target.classList.contains('teacher-play')){const allowed=await request('/rest/v1/rpc/ld_voice_allowed',{method:'POST',body:JSON.stringify({p_session:row.dataset.session})});if(!allowed)throw Error('학생의 녹음 이용이 비활성화되어 재생할 수 없습니다.');const response=await fetch(`${config.supabaseUrl}/storage/v1/object/authenticated/ld-voice/${e.target.dataset.path}`,{headers:{apikey:config.publishableKey,authorization:`Bearer ${auth.access_token}`}});if(!response.ok)throw Error('녹음을 불러오지 못했습니다.');const url=URL.createObjectURL(await response.blob());const audio=new Audio(url);audio.onended=()=>URL.revokeObjectURL(url);await audio.play();}if(e.target.classList.contains('make-draft')){const result=await generateDraft({type:'feedback',submissionId:row.dataset.id});const box=row.querySelector('.ai-draft');box.hidden=false;box.querySelector('p').textContent=result.text;status('AI 초안을 원본과 비교하고 교사 피드백을 작성해 주세요.');}if(e.target.classList.contains('copy-draft')){if(!row.querySelector('.agree-ai')?.checked)throw Error('AI 초안을 반영하려면 원본과 비교한 뒤 동의 항목을 선택해 주세요.');const draftText=row.querySelector('.ai-draft p').textContent.trim();if(!draftText)throw Error('먼저 AI 평가 초안을 만들어 주세요.');const field=row.querySelector('textarea');field.value=field.value.trim()?field.value.trimEnd()+String.fromCharCode(10,10)+draftText:draftText;teacherEdits.set(row.dataset.id,field.value);status('초안을 추가했습니다. 학생에게 공개하기 전에 원본과 대조해 수정해 주세요.');}if(e.target.classList.contains('save-teacher-draft')){const field=row.querySelector('textarea');const content=field.value,score_text=row.querySelector('.teacher-score').value,score_max_text=row.querySelector('.teacher-score-max').value;await request('/rest/v1/ld_teacher_feedback_drafts?on_conflict=submission_id,author_id',{method:'POST',headers:{prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({submission_id:row.dataset.id,author_id:auth.user.id,content,score_text,score_max_text,updated_at:new Date().toISOString()})});if(field.value===content)teacherEdits.delete(row.dataset.id);if(row.querySelector('.teacher-score').value===score_text&&row.querySelector('.teacher-score-max').value===score_max_text)teacherScores.delete(row.dataset.id);status(!teacherEdits.has(row.dataset.id)&&!teacherScores.has(row.dataset.id)?'교사 초안을 저장했습니다. 학생에게 공개되지 않습니다.':'저장 후 추가 수정한 내용이 있습니다. 다시 저장해 주세요.');}if(e.target.classList.contains('publish-feedback')){const teacher_text=row.querySelector('textarea').value.trim();if(!teacher_text)throw Error('피드백 내용을 입력해 주세요.');const score=optionalScore(row.querySelector('.teacher-score').value,row.querySelector('.teacher-score-max').value);await request('/rest/v1/ld_feedback',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({submission_id:row.dataset.id,author_id:auth.user.id,teacher_text,...(score||{}),published_at:new Date().toISOString()})});teacherEdits.delete(row.dataset.id);teacherScores.delete(row.dataset.id);await loadTeacher();status('교사 피드백을 공개했습니다.');}}catch(err){notice(err.message);}};
fetch('/api/config').then(r=>r.json()).then(c=>{config={...c,voiceEnabled:false};if(!c.supabaseUrl||!c.publishableKey)status('서비스 연결 설정을 기다리고 있습니다.');}).catch(()=>notice('서비스 설정을 불러오지 못했습니다.'));


let assistantHistory=[];
function renderAssistantHistory(){const box=$('assistant-answer');box.replaceChildren();for(const entry of assistantHistory){const label=document.createElement('strong');label.textContent=entry.role==='teacher'?'교사':'조정자';const text=document.createElement('p');text.textContent=entry.text;box.append(label,text);}}
$('assistant-clear').onclick=()=>{assistantHistory=[];renderAssistantHistory();$('assistant-status').textContent='대화를 지웠습니다.';};
$('assistant-form').onsubmit=async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');const clear=$('assistant-clear');const message=$('assistant-message').value.trim();if(!message)return;button.disabled=true;clear.disabled=true;$('assistant-status').textContent='담당자가 초안을 점검하고 조정자가 정리하고 있습니다.';try{const response=await fetch('/api/teacher/assistant',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+auth.access_token},body:JSON.stringify({role:$('assistant-role').value,message,history:assistantHistory})});const result=await response.json();if(!response.ok)throw Error(result.error);assistantHistory.push({role:'teacher',text:message},{role:'assistant',text:result.text.slice(0,4000)});assistantHistory=assistantHistory.slice(-8);renderAssistantHistory();$('assistant-message').value='';$('assistant-status').textContent='교사 검토용 제안입니다. 출처와 내용을 확인해 주세요.';}catch(err){$('assistant-status').textContent=err.message;}finally{button.disabled=false;clear.disabled=false;}};
