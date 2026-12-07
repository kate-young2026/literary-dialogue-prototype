const { EdgeTTS } = require('node-edge-tts');
const path = require('path');
const lines = [
 '고등학교 1학년 학생과 선생님을 위한 문학 대화 학습 도구. 작품을 읽고, 질문하며, 생각을 키웁니다.',
 '관내분실의 인물과 사건을 살펴봅니다. 인물이 다른 선택을 했다면 어떤 일이 일어났을까요?',
 '학생은 학습용 AI 인물과 대화하며 질문하고, 작품 속 근거를 찾습니다. 다른 관점에서 생각하고 반론도 나눕니다.',
 '열 번의 대화를 마치면 핵심 어휘와 근거를 활용해, 자신의 해석을 삼백 자 이내로 정리합니다.',
 '선생님은 대화와 요약을 살피고 피드백을 확정합니다. 학생은 이를 반영해 다시 쓰며 성장합니다.',
 '읽는 경험이 생각하는 힘으로. 문학과 대화하며 함께 성장하는 수업을 만나보세요.'
];
(async()=>{for(let i=0;i<lines.length;i++){let tts=new EdgeTTS({voice:'ko-KR-SunHiNeural',lang:'ko-KR',rate:'-5%',timeout:60000}); await tts.ttsPromise(lines[i],path.join('public',`narration-${i+1}.mp3`)); console.log(i+1, lines[i]);}})().catch(e=>{console.error(e);process.exit(1)});
