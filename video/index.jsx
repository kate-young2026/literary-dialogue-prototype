import React from 'react';
import {AbsoluteFill, Audio, staticFile, Composition, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, registerRoot} from 'remotion';
import './style.css';

const scenes = [
 {tag:'FOR STUDENTS & TEACHERS', title:<>문학을 읽고,<br/><em>생각을 나누다.</em></>, desc:'고등학교 1학년 학생과 교사를 위한\n문학 대화·과정평가 학습 도구', type:'intro'},
 {tag:'01  시작은 하나의 질문', title:<>작품 속 선택을<br/><em>다시 묻다.</em></>, desc:'「관내분실」의 인물과 사건을 살펴보고\n다른 선택과 그 결과를 상상합니다.', type:'question'},
 {tag:'02  대화하며 깊어지는 생각', title:<>AI 인물과 대화하며<br/><em>근거를 발견하다.</em></>, desc:'학생은 질문하고 반론하며\n자신의 관점을 조금씩 넓혀 갑니다.', type:'chat'},
 {tag:'03  나의 말로 정리하기', title:<>열 번의 대화,<br/><em>300자의 생각.</em></>, desc:'핵심 어휘와 작품의 근거를 활용해\n나만의 해석을 짧게 정리합니다.', type:'summary'},
 {tag:'04  교사와 함께 성장하기', title:<>결과보다 과정을<br/><em>함께 살피다.</em></>, desc:'교사는 대화와 요약을 검토하고\n피드백을 확정합니다. 학생은 다시 고쳐 씁니다.', type:'feedback'},
 {tag:'READ · QUESTION · GROW', title:<>읽는 경험이<br/><em>생각하는 힘으로.</em></>, desc:'작품과 대화하고, 근거로 설명하고,\n피드백을 통해 성장하는 수업', type:'end'},
];
const durations=[270,300,330,300,330,270];
function Visual({type,frame}){
 const p=interpolate(frame,[0,25],[0,1],{extrapolateRight:'clamp'});
 if(type==='intro'||type==='end') return <div className="orbital" style={{transform:`scale(${.9+p*.1}) rotate(${frame*.025}deg)`}}><div className="ring r1"/><div className="ring r2"/><div className="core">생각<br/><span>THINK</span></div><div className="sat s1">읽기</div><div className="sat s2">질문</div><div className="sat s3">성장</div></div>;
 if(type==='question') return <div className="book"><div className="booklabel">수업 속 작품</div><div className="booktitle">관내분실</div><div className="line"/><div className="booktext">인물이 다른 선택을 했다면<br/>어떤 일이 일어났을까?</div><div className="bookfoot">상상은 근거에서 시작됩니다</div></div>;
 if(type==='chat') return <div className="panel"><div className="paneltop"><span className="dot"/> 인물과 대화 <small>학습용 AI 재구성</small></div><div className="bubble student">그 선택에는 어떤 이유가 있었을까요?</div><div className="bubble ai">작품 속 어떤 장면을 근거로<br/>생각해 볼 수 있을까요?</div><div className="bubble student">다른 인물의 입장도 살펴볼게요.</div><div className="typing">질문을 입력하세요 <b>↗</b></div></div>;
 if(type==='summary') return <div className="panel summary"><div className="paneltop"><span className="dot"/> 나의 해석 정리</div><div className="progress"><span>대화 진행</span><b>10 / 10</b><div><i/></div></div><div className="paper"><div className="paperlabel">핵심 어휘 · 근거 · 나의 생각</div><div className="paperline"/><div className="paperline short"/><div className="paperline"/><div className="count">공백·문장부호 포함 300자 이내</div></div></div>;
 return <div className="panel feedback"><div className="paneltop"><span className="dot"/> 함께 만드는 피드백</div><div className="step"><b>01</b><div><strong>학생의 대화와 요약</strong><p>생각의 과정과 근거를 확인</p></div></div><div className="step"><b>02</b><div><strong>교사의 검토와 피드백</strong><p>AI 초안을 살피고 직접 확정</p></div></div><div className="step"><b>03</b><div><strong>학생의 수정과 성장</strong><p>피드백을 반영해 다시 쓰기</p></div></div></div>;
}
function Scene({data,index}){const f=useCurrentFrame();const {fps}=useVideoConfig();const enter=spring({frame:f,fps,config:{damping:18}});const opacity=interpolate(f,[0,15,durations[index]-18,durations[index]],[0,1,1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});return <AbsoluteFill className="scene" style={{opacity}}><div className="grid"/><div className="top"><div className="brand"><span>●</span> 문학과 대화</div><div className="topright">LEARNING IN DIALOGUE <span> /  {String(index+1).padStart(2,'0')}</span></div></div><div className="content"><div className="copy" style={{transform:`translateY(${(1-enter)*35}px)`}}><div className="eyebrow"><span/> {data.tag}</div><h1>{data.title}</h1><p>{data.desc}</p><div className="rule"/><div className="caption">{index===0?'학생의 질문에서 교사의 피드백까지':index===5?'고등학교 문학 수업 시범 프로젝트':'문학 대화 · 과정 중심 학습'}</div></div><div className="visual" style={{opacity:enter,transform:`translateX(${(1-enter)*45}px)`}}><Visual type={data.type} frame={f}/></div></div><div className="bottom"><span>{index===2?'대화 내용은 이해를 돕기 위한 예시입니다.':index===4?'평가와 피드백의 최종 판단은 교사가 합니다.':'교사 검토를 바탕으로 운영하는 학습 시범 도구'}</span><div className="bar"><i style={{width:`${(index+1)/6*100}%`}}/></div><span>{String(index+1).padStart(2,'0')} / 06</span></div></AbsoluteFill>}
function Trailer(){let at=0;return <AbsoluteFill>{scenes.map((s,i)=>{const start=at;at+=durations[i];return <Sequence key={s.type} from={start} durationInFrames={durations[i]}><Scene data={s} index={i}/><Sequence from={6}><Audio src={staticFile(`narration-${i+1}.wav`)} playbackRate={1.1}/></Sequence></Sequence>})}</AbsoluteFill>}
registerRoot(()=> <Composition id="Trailer" component={Trailer} durationInFrames={1800} fps={30} width={1920} height={1080}/>);


