const {EdgeTTS}=require('node-edge-tts');
const path=require('path');
const fs=require('fs');
const lines=[
'처음에는 작품 소개와 질문을 보여 주는 화면이었습니다. 저는 고등학교 일학년 학생이 작품 속 인물과 대화하는 과정평가 도구를 만들어 달라고 요청했습니다. 읽기에서 대화, 요약, 피드백까지 학습이 이어지도록 바꾸었습니다.',
'공통국어 성취기준과 서사 갈래의 형상화를 연결해 달라고 요청했습니다. 학생의 활동이 수업 목표로 이어지도록 하고, 교사가 기준과 자료를 검토하게 했습니다.',
'인물과 열 번 이상 대화하며 근거와 다른 관점을 묻게 해 달라고 요청했습니다. 하나의 질문에서 멈추지 않고 학생이 자신의 해석을 발전시키도록, 대화 도움말과 진행 표시를 추가했습니다.',
'삼백 자 이내 요약과 초안 저장, 수정 제출을 만들어 달라고 요청했습니다. 학생이 생각을 간결하게 정리하고, 교사가 수정 과정을 살펴볼 수 있도록 했습니다.',
'루브릭과 두 차례 피드백을 만들고 교사가 확정하게 해 달라고 요청했습니다. 인공지능의 제안은 보조 자료로 두고, 근거와 학생의 변화에 대한 판단은 교사가 하도록 했습니다.',
'데이터베이스와 에이피아이, 접근 권한과 실제 동작을 점검해 달라고 요청했습니다. 수업 기록 보호와 오류 대응을 준비하고, 화면 시안과 실제 서비스의 검증 범위를 구분했습니다.'
];
(async()=>{for(let i=0;i<lines.length;i++){const output=path.join('public',`process-narration-${i+1}.mp3`); if(fs.existsSync(output) && fs.statSync(output).size>0) continue; await new Promise(r=>setTimeout(r,10000)); const tts=new EdgeTTS({voice:'ko-KR-SunHiNeural',lang:'ko-KR',rate:'-5%',timeout:60000}); await tts.ttsPromise(lines[i],path.join('public',`process-narration-${i+1}.mp3`)); console.log(`Generated ${i+1}`)}})().catch(e=>{console.error(e);process.exit(1)});


