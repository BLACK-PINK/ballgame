# Ball Drop AR — Claude Code 작업 가이드

## 프로젝트 개요
카메라로 실시간 장애물을 인식하고 공이 튕기는 물리 시뮬레이션 웹앱.
GitHub Pages 배포 가능 (HTTPS 필수 → 카메라 접근 가능).

## 파일 구조
```
ball-drop/
├── index.html   — HTML 레이아웃, canvas 3개 (video/edge/game)
├── style.css    — 스타일
├── physics.js   — Ball 클래스 (중력, 충돌, 잔상 렌더링)
├── edge.js      — EdgeDetector 클래스 (Sobel 엣지 감지)
├── camera.js    — CameraManager 클래스 (카메라 스트림)
└── main.js      — 게임 루프, UI 이벤트 연결
```

## 로컬 실행
```bash
# Python
python -m http.server 8080

# Node.js
npx serve .

# 그냥 index.html 열면 카메라가 안 됨 (HTTPS/localhost 필요)
```

## 현재 구현된 기능
- [x] 물리 엔진 (중력, 반발, 잔상)
- [x] 마우스 장애물 (원형 충돌)
- [x] 카메라 스트림
- [x] Sobel 엣지 감지 → 공 충돌
- [x] 엣지 감도 조절 슬라이더

## 다음 개발 아이디어 (우선순위 순)

### 1. MediaPipe Hands 통합
손을 직접 장애물로 인식 (공이 손바닥에 튕김)
```html
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js"></script>
```
- `edge.js` 옆에 `hands.js` 파일 추가
- 손 랜드마크 21개 좌표 → 선분 충돌 처리
- `main.js`에서 모드 전환 추가

### 2. 물체 인식 (TensorFlow.js COCO-SSD)
모니터, 컵 등 물체를 바운딩 박스로 인식
```html
<script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs"></script>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd"></script>
```
- 감지된 bbox → 사각형 충돌 박스 변환
- `physics.js`의 Ball.update()에 rect 충돌 추가 필요

### 3. 충돌 이펙트
- 충돌 시 파티클 폭발
- 점수 카운터
- 공 색상이 충돌 횟수에 따라 변화

### 4. 공 커스터마이징
- 공 크기/무게/탄성 슬라이더
- 공 모양 (별, 다이아몬드)
- 중력 방향 변경 (기울기 센서 연동)

### 5. GitHub Pages 배포
```bash
git init
git add .
git commit -m "initial"
gh repo create ball-drop-ar --public --push --source=.
# Settings → Pages → Deploy from branch (main)
```

## 주요 기술 포인트

### 엣지 감지 성능
현재 1/2 해상도로 다운샘플 후 Sobel 적용.
성능 더 필요하면 1/4로 줄이거나 requestAnimationFrame마다 처리 대신
setInterval로 주기 늘리기 (edge.js `detect()` 호출 빈도 조절).

### 카메라 거울 모드
`edge.js`에서 `ctx.scale(-1, 1)` 로 좌우 반전 적용 중.
셀카 모드 (`facingMode: 'user'`) 에서 자연스럽게 보임.

### iOS Safari 주의
- `playsinline` 속성 필수 (index.html에 이미 적용)
- 카메라 권한은 HTTPS에서만 작동
- `getUserMedia` fallback 처리 (`camera.js`에 구현됨)
