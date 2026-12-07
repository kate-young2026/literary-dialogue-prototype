# 문학과 대화 — 1분 트레일러

고등학교 1학년 학생과 교사를 위한 문학 대화·과정평가 시범 프로젝트 소개 영상입니다. 화면은 실제 앱의 녹화가 아닌 설명용 모션 그래픽이며, 대화는 예시입니다. 한국어 여성 AI 음성 내레이션을 포함합니다.

## 렌더링

```powershell
npm install
New-Item -ItemType Directory -Force .tmp | Out-Null
$env:TEMP = (Resolve-Path .tmp).Path
$env:TMP = $env:TEMP
npx remotion render index.jsx Trailer trailer.mp4 --browser-executable 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

1920×1080, 30fps, 60초. 각 장면의 문구와 길이는 `index.jsx`, 디자인은 `style.css`에서 수정합니다. Chrome 경로는 환경에 맞게 바꿉니다.

## 내레이션

`public/narration-1.wav`부터 `narration-6.wav`까지 한국어 여성 AI 음성으로 생성했으며 장면마다 배치됩니다. 원고와 생성 방법은 `narration.cjs`를 참고하세요. Microsoft Edge 온라인 음성 합성을 이용하므로 다시 생성할 때 네트워크 연결이 필요합니다. Remotion 렌더링은 이미 저장된 음성 파일을 사용합니다.


