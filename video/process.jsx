import React from 'react';
import {AbsoluteFill, Audio, Composition, Img, Sequence, interpolate, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import './process.css';
const scenes = [
 {n:'01',title:'작품 소개에서 수업 활동으로', request:'고1 학생이 작품 속 인물과 대화하는 과정평가 도구를 만들어 줘.', why:'읽기에서 대화, 요약과 피드백까지 이어지는 학습 흐름이 필요했습니다.', detail:'실제 요청 발췌: “교실 TV에서 화면이 눈부심이 있으므로, 연두색과 남색으로 변경해주고”'},
 {n:'02',title:'학습 목표를 분명하게', request:'공통국어 성취기준과 서사 갈래의 형상화를 연결해 줘.', why:'학생의 활동이 수업 목표와 이어지고, 교사가 기준을 검토하도록 했습니다.', detail:'「관내분실」 시범 활동 · 성취기준과 자료는 교사 확인 필요'},
 {n:'03',title:'질문을 대화로 발전시키기', request:'인물과 10회 이상 대화하며 근거와 다른 관점을 묻게 해 줘.', why:'하나의 가정 질문에서 멈추지 않고 학생이 스스로 해석을 발전시키도록 했습니다.', detail:'인물 선택 · 대화 도움말 · 정상 응답 기준 진행 표시'},
 {n:'04',title:'생각을 남기고 다시 쓰기', request:'300자 이내 요약과 초안 저장, 수정 제출을 만들어 줘.', why:'생각을 간결하게 정리하고 수정 과정을 교사가 살펴볼 수 있게 했습니다.', detail:'공백과 문장부호 포함 · 초안 최대 3개 · 최종본과 수정본 구분'},
 {n:'05',title:'평가는 교사가 검토', request:'루브릭과 두 차례 피드백을 만들고 교사가 확정하게 해 줘.', why:'AI의 제안은 보조 자료로 두고, 근거와 학생의 변화에 대한 판단을 교사가 하도록 했습니다.', detail:'대화·요약 → 교사 피드백 → 학생 수정 → 두 번째 피드백'},
 {n:'06',title:'연결과 검증의 범위', request:'DB·API·접근 권한과 실제 동작을 점검해 줘.', why:'수업 기록 보호와 오류 대응을 준비하고, 시안과 실제 서비스의 차이를 명확히 했습니다.', detail:'시험 DB와 실제 AI의 가상 데이터 시험 기록 · 운영 전체 검증은 별도 필요'},
 {n:'07',title:'저장소와 웹 배포, 변경 이력',request:'GitHub에 작업을 저장하고 배포 주소와 수정 내역을 남겨 줘.',why:'변경 과정을 추적하고 정적 시안과 서버 기능의 차이를 확인할 수 있도록 했습니다.',detail:'커밋 fe00e79 · df28961 / 현재 서비스 가동 여부는 별도 확인'},
];
const images=[['before.png','after.png'],['before-cards.png','after-rubric.png'],['before-question.png','after-chat.png'],['before-cards.png','after-summary.png'],['before.png','after-rubric.png']];
const len=22;
function Scene({s}){const f=useCurrentFrame();const op=1;return <AbsoluteFill className="scene" style={{opacity:op}}><header><span>문학과 대화 <b> / 만드는 과정</b></span><span>{s.n} / 07</span></header><div className="headline"><div className="eyebrow">BEFORE → AFTER</div><h1>{s.title}</h1></div><div className="compare">{Number(s.n)<=5 ? <>{[0,1].map((side)=><div className="screen" key={side}><div className="label"><b>{side===0?'고치기 전':'고친 후'}</b><span>{side===0?'초기 커밋 8f32f936':'현재 앱 · 해당 영역 발췌'}</span></div><Img src={staticFile('screenshots/'+images[Number(s.n)-1][side])}/></div>)}</> : s.n==='06' ? <><div className="screen source"><div className="label"><b>API 경로</b><span>app/server.mjs · 구현 발췌</span></div><pre>{`POST /api/chat
POST /api/submission
POST /api/draft
POST /api/guest/chat

대화 · 제출 · 평가 초안 요청을
서버에서 처리하도록 구성`}</pre></div><div className="screen source"><div className="label"><b>DB 구조</b><span>app/db/schema.sql · 구현 발췌</span></div><pre>{`public.ld_sessions
public.ld_messages
public.ld_submissions
public.ld_summary_drafts
public.ld_feedback

대화 · 요약 · 피드백을 연결해 보존`}</pre></div></> : <><div className="screen source"><div className="label"><b>GitHub 저장소 · 변경 이력</b><span>커밋과 CHECKLIST.md</span></div><pre>{`literary-dialogue-prototype

fe00e79  수정 내역 기록
df28961  배포 주소 안내

커밋 기록과 체크리스트로
변경 내용과 이유를 추적`}</pre></div><div className="screen source"><div className="label"><b>웹 배포</b><span>README · df28961</span></div><pre>{`GitHub Pages
정적 미리보기 /preview/

Render 시험 서버
서버 기능 시험용

운영 상태와 전체 검증은 별도 확인`}</pre></div></>}</div><div className="subtitles"><div><span>AI에게 한 요청 · 요약</span><p>{s.request}</p></div><div><span>바꾼 이유</span><p>{s.why}</p></div></div><footer><span>{s.detail}</span><span>{Number(s.n)<=5 ? '앱 화면은 해당 영역을 발췌한 정적 캡처입니다' : '커밋 및 소스에 근거한 설명 화면입니다'}</span></footer><div className="progress" style={{width:`${(starts[Number(s.n)-1]+f)/146*100}%`}}/></AbsoluteFill>}
function Transition({next}){return <AbsoluteFill className="transition"><div className="transition-kicker">문학과 대화 · 만드는 과정</div><div className="transition-title">다음 이야기</div><div className="transition-next">{next}</div><div className="transition-line"/></AbsoluteFill>}
const lengths=[20,18,18,18,18,18,18];
const starts=lengths.map((_,i)=>6+lengths.slice(0,i).reduce((a,b)=>a+b,0)+i);
function Film(){return <AbsoluteFill><Sequence from={0} durationInFrames={6}><AbsoluteFill className="transition"><div className="transition-kicker">문학과 대화 · 만드는 과정</div><div className="ending-message">문학작품 속 인물과 대화하기<br/>과정영상입니다.</div><div className="transition-line"/><Audio src={staticFile('process-intro.mp3')}/></AbsoluteFill></Sequence>{scenes.map((s,i)=><React.Fragment key={s.n}><Sequence from={starts[i]} durationInFrames={lengths[i]}><Scene s={s}/><Audio src={staticFile(`process-narration-${i+1}.mp3`)}/></Sequence>{i<scenes.length-1&&<Sequence from={starts[i]+lengths[i]} durationInFrames={1}><Transition next={scenes[i+1].title}/></Sequence>}</React.Fragment>)}<Sequence from={140} durationInFrames={1}><Transition next="마무리"/></Sequence><Sequence from={141} durationInFrames={5}><AbsoluteFill className="transition"><div className="transition-kicker">문학과 대화 · 만드는 과정</div><div className="ending-message">이것으로 과정 영상을<br/>마치겠습니다.</div><div className="transition-line"/></AbsoluteFill></Sequence></AbsoluteFill>}
registerRoot(()=> <Composition id="Process" component={Film} durationInFrames={146} fps={1} width={1920} height={1080}/>);


