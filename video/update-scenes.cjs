const fs=require('fs');let p='video/process.jsx',s=fs.readFileSync(p,'utf8');
s=s.replace("const len=22;",`const images=[['before.png','after.png'],['before-cards.png','after-rubric.png'],['before-question.png','after-chat.png'],['before-cards.png','after-summary.png'],['before.png','after-rubric.png']];\nconst len=22;`);
const start=s.indexOf('<div className="compare">'), end=s.indexOf('<div className="subtitles">',start);
const replacement=`<div className="compare">{s.n!=='06' ? <>{[0,1].map((side)=><div className="screen" key={side}><div className="label"><b>{side===0?'고치기 전':'고친 후'}</b><span>{side===0?'초기 커밋 8f32f936':'현재 앱 · 해당 영역 발췌'}</span></div><Img src={staticFile('screenshots/'+images[Number(s.n)-1][side])}/></div>)}</> : <><div className="screen source"><div className="label"><b>API 경로</b><span>app/server.mjs · 구현 발췌</span></div><pre>{\`POST /api/chat\nPOST /api/submission\nPOST /api/draft\nPOST /api/guest/chat\n\n대화 · 제출 · 평가 초안 요청을\n서버에서 처리하도록 구성\`}</pre></div><div className="screen source"><div className="label"><b>DB 구조</b><span>app/db/schema.sql · 구현 발췌</span></div><pre>{\`public.ld_sessions\npublic.ld_messages\npublic.ld_submissions\npublic.ld_summary_drafts\npublic.ld_feedback\n\n대화 · 요약 · 피드백을 연결해 보존\`}</pre></div></>}</div>`;
s=s.slice(0,start)+replacement+s.slice(end);
s=s.replace('시험 DB 일부 검증 · 실제 AI 성공과 전체 수업 운영은 별도 확인 필요','시험 DB와 실제 AI의 가상 데이터 시험 기록 · 운영 전체 검증은 별도 필요');
s=s.replace('현재 앱의 정적 화면 캡처입니다','앱 화면은 해당 영역을 발췌한 정적 캡처입니다');
s=s.replace(/“|”/g,'');fs.writeFileSync(p,s);
