/**
 * main.js
 * 게임 루프, UI 이벤트, 렌더링 조율
 */

const video = document.getElementById('video');
const edgeCanvas = document.getElementById('edge-canvas');
const gameCanvas = document.getElementById('game-canvas');
const edgeCtx = edgeCanvas.getContext('2d');
const gameCtx = gameCanvas.getContext('2d');
const modeBadge = document.getElementById('mode-badge');

const camera = new CameraManager(video);
const edgeDetector = new EdgeDetector();

let W = 0, H = 0;
let balls = [];
let mouse = { x: -300, y: -300 };
let obstacleR = 40;
let spawnTimer = 0;
let showEdges = true;
let cameraMode = false;

// MediaPipe Hands
let handsDetector = null;
let handsMode = false;

// ── 리사이즈 ──────────────────────────────────────────────
function resize() {
  const container = document.getElementById('video-container');
  W = gameCanvas.width = edgeCanvas.width = container.clientWidth;
  H = gameCanvas.height = edgeCanvas.height = container.clientHeight;
  if (handsDetector) handsDetector.updateSize(W, H);
}

// ── 공 생성 ───────────────────────────────────────────────
function spawnBall() {
  if (balls.length >= 60) return;
  const r = 8 + Math.random() * 10;
  balls.push(new Ball(r + Math.random() * (W - r * 2), -r, r));
}

// ── 게임 루프 ─────────────────────────────────────────────
function update() {
  spawnTimer++;
  if (spawnTimer > 55 && balls.length < 35) {
    spawnBall();
    spawnTimer = 0;
  }

  const obstacles = cameraMode ? [] : [{ type: 'circle', x: mouse.x, y: mouse.y, r: obstacleR }];

  for (const ball of balls) {
    ball.update(W, H, obstacles);
    if (cameraMode) {
      edgeDetector.collideBall(ball, W, H);
    }
    if (handsMode && handsDetector && handsDetector.ready) {
      handsDetector.collideBall(ball);
    }
  }

  balls = balls.filter(b => !b.isDead(H));
  document.getElementById('ball-count').textContent = `공: ${balls.length}개`;
}

function drawEdges() {
  if (!cameraMode || !camera.isReady() || !showEdges) {
    edgeCtx.clearRect(0, 0, W, H);
    return;
  }

  const result = edgeDetector.detect(video, W, H);
  if (!result) return;

  edgeCtx.clearRect(0, 0, W, H);

  const tmp = document.createElement('canvas');
  tmp.width = result.w;
  tmp.height = result.h;
  tmp.getContext('2d').putImageData(result.imageData, 0, 0);
  edgeCtx.drawImage(tmp, 0, 0, W, H);
}

function drawGame() {
  gameCtx.clearRect(0, 0, W, H);

  // 카메라 없을 때 배경
  if (!cameraMode) {
    gameCtx.fillStyle = '#0a0a1a';
    gameCtx.fillRect(0, 0, W, H);

    // 격자선
    gameCtx.strokeStyle = 'rgba(255,255,255,0.03)';
    gameCtx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      gameCtx.beginPath();
      gameCtx.moveTo(0, H * i / 5);
      gameCtx.lineTo(W, H * i / 5);
      gameCtx.stroke();
    }
  }

  // 공 그리기
  for (const ball of balls) {
    ball.draw(gameCtx);
  }

  // 손 스켈레톤
  if (handsMode && handsDetector) {
    handsDetector.draw(gameCtx);
  }

  // 마우스 장애물 (마우스 모드)
  if (!cameraMode) {
    const mx = mouse.x, my = mouse.y;

    for (let i = 3; i > 0; i--) {
      gameCtx.beginPath();
      gameCtx.arc(mx, my, obstacleR + i * 4, 0, Math.PI * 2);
      gameCtx.strokeStyle = `rgba(55,138,221,${0.07 * i})`;
      gameCtx.lineWidth = i * 2;
      gameCtx.stroke();
    }

    gameCtx.beginPath();
    gameCtx.arc(mx, my, obstacleR, 0, Math.PI * 2);
    gameCtx.fillStyle = 'rgba(55,138,221,0.2)';
    gameCtx.fill();
    gameCtx.strokeStyle = '#378add';
    gameCtx.lineWidth = 2;
    gameCtx.stroke();

    gameCtx.strokeStyle = 'rgba(55,138,221,0.45)';
    gameCtx.lineWidth = 1;
    gameCtx.beginPath();
    gameCtx.moveTo(mx - obstacleR * 1.5, my);
    gameCtx.lineTo(mx + obstacleR * 1.5, my);
    gameCtx.moveTo(mx, my - obstacleR * 1.5);
    gameCtx.lineTo(mx, my + obstacleR * 1.5);
    gameCtx.stroke();
  }
}

function loop() {
  update();
  drawEdges();
  drawGame();
  requestAnimationFrame(loop);
}

// ── 이벤트 ────────────────────────────────────────────────
gameCanvas.addEventListener('mousemove', e => {
  const r = gameCanvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (W / r.width);
  mouse.y = (e.clientY - r.top) * (H / r.height);
});

gameCanvas.addEventListener('touchmove', e => {
  e.preventDefault();
  const r = gameCanvas.getBoundingClientRect();
  const t = e.touches[0];
  mouse.x = (t.clientX - r.left) * (W / r.width);
  mouse.y = (t.clientY - r.top) * (H / r.height);
}, { passive: false });

gameCanvas.addEventListener('mouseleave', () => {
  mouse.x = -300; mouse.y = -300;
});

document.getElementById('btn-camera').addEventListener('click', async () => {
  const btn = document.getElementById('btn-camera');
  try {
    if (camera.active) {
      // 카메라 끌 때 손 감지도 함께 끄기
      if (handsMode) {
        handsMode = false;
        if (handsDetector) handsDetector.enabled = false;
        document.getElementById('btn-hands').classList.remove('active');
      }
      camera.stop();
      cameraMode = false;
      btn.textContent = '카메라 켜기';
      btn.classList.remove('active');
      modeBadge.textContent = '마우스 모드';
    } else {
      await camera.start();
      cameraMode = true;
      btn.textContent = '카메라 끄기';
      btn.classList.add('active');
      modeBadge.textContent = '카메라 모드 (엣지 감지)';
    }
  } catch (err) {
    alert('카메라 접근 실패: ' + err.message);
  }
});

document.getElementById('btn-hands').addEventListener('click', async () => {
  const btn = document.getElementById('btn-hands');

  if (handsMode) {
    // 손 감지 끄기
    handsMode = false;
    if (handsDetector) handsDetector.enabled = false;
    btn.classList.remove('active');
    modeBadge.textContent = cameraMode ? '카메라 모드 (엣지 감지)' : '마우스 모드';
    return;
  }

  // 카메라가 꺼져 있으면 먼저 켜기
  if (!camera.active) {
    try {
      await camera.start();
      cameraMode = true;
      document.getElementById('btn-camera').textContent = '카메라 끄기';
      document.getElementById('btn-camera').classList.add('active');
    } catch (err) {
      alert('카메라 접근 실패: ' + err.message);
      return;
    }
  }

  // HandsDetector 초기화 (최초 1회)
  if (!handsDetector) {
    if (typeof Hands === 'undefined') {
      alert('MediaPipe Hands 라이브러리 로딩 중입니다. 잠시 후 다시 시도해주세요.');
      return;
    }
    handsDetector = new HandsDetector();
    await handsDetector.init(video, W, H);
  }

  handsMode = true;
  handsDetector.enabled = true;
  btn.classList.add('active');
  modeBadge.textContent = '손 감지 모드 ✋';
});

document.getElementById('btn-add').addEventListener('click', () => {
  for (let i = 0; i < 5; i++) setTimeout(spawnBall, i * 80);
});

document.getElementById('btn-clear').addEventListener('click', () => {
  balls = [];
});

document.getElementById('obstacle-size').addEventListener('input', function () {
  obstacleR = +this.value;
  document.getElementById('obstacle-size-val').textContent = this.value;
});

document.getElementById('edge-threshold').addEventListener('input', function () {
  edgeDetector.threshold = +this.value;
  document.getElementById('edge-threshold-val').textContent = this.value;
});

document.getElementById('show-edges').addEventListener('change', function () {
  showEdges = this.checked;
});

window.addEventListener('resize', resize);

// ── 시작 ─────────────────────────────────────────────────
resize();
for (let i = 0; i < 8; i++) setTimeout(spawnBall, i * 180);
loop();
