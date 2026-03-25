/**
 * hands.js
 * MediaPipe Hands 손 랜드마크 감지 + 공 충돌 처리
 */

class HandsDetector {
  constructor() {
    this.mp = null;
    this.landmarks = []; // 감지된 각 손의 21개 좌표 배열
    this.enabled = false;
    this.ready = false;
    this.canvasW = 0;
    this.canvasH = 0;
    this.videoEl = null;
  }

  async init(videoEl, canvasW, canvasH) {
    this.videoEl = videoEl;
    this.canvasW = canvasW;
    this.canvasH = canvasH;

    this.mp = new Hands({
      locateFile: file =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    this.mp.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
    });

    this.mp.onResults(results => {
      this.landmarks = [];
      if (!results.multiHandLandmarks) return;
      for (const hand of results.multiHandLandmarks) {
        // 정규화 좌표(0~1) → 캔버스 픽셀 좌표 (좌우 반전 = 거울 모드)
        this.landmarks.push(
          hand.map(lm => ({
            x: (1 - lm.x) * this.canvasW,
            y: lm.y * this.canvasH,
          }))
        );
      }
    });

    this.ready = true;
    this._loop();
  }

  _loop() {
    const tick = async () => {
      if (
        this.enabled &&
        this.videoEl &&
        this.videoEl.readyState >= 2 &&
        this.videoEl.videoWidth > 0
      ) {
        try {
          await this.mp.send({ image: this.videoEl });
        } catch (_) {}
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  // MediaPipe Hands 21개 랜드마크 연결 관계
  static get CONNECTIONS() {
    return [
      [0, 1], [1, 2], [2, 3], [3, 4],       // 엄지
      [0, 5], [5, 6], [6, 7], [7, 8],       // 검지
      [0, 9], [9, 10], [10, 11], [11, 12],  // 중지
      [0, 13], [13, 14], [14, 15], [15, 16],// 약지
      [0, 17], [17, 18], [18, 19], [19, 20],// 소지
      [5, 9], [9, 13], [13, 17],             // 손바닥 가로
    ];
  }

  /** 공과 손 전체 충돌 처리 */
  collideBall(ball) {
    for (const pts of this.landmarks) {
      for (const [a, b] of HandsDetector.CONNECTIONS) {
        this._segCollide(ball, pts[a], pts[b]);
      }
    }
  }

  /** 공과 선분 하나의 충돌 처리 */
  _segCollide(ball, p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1) return;

    // 공 위치에서 선분의 최근접점 t
    let t = ((ball.x - p1.x) * dx + (ball.y - p1.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));

    const cx = p1.x + t * dx;
    const cy = p1.y + t * dy;

    const nx = ball.x - cx;
    const ny = ball.y - cy;
    const dist = Math.sqrt(nx * nx + ny * ny);
    const SEG_R = 12; // 손가락 충돌 반경

    if (dist < ball.r + SEG_R && dist > 0.1) {
      const nnx = nx / dist;
      const nny = ny / dist;
      const dot = ball.vx * nnx + ball.vy * nny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nnx * 0.82;
        ball.vy -= 2 * dot * nny * 0.82;
        // 겹침 보정
        const overlap = ball.r + SEG_R - dist;
        ball.x += nnx * overlap;
        ball.y += nny * overlap;
        ball.bounces++;
        ball.spin = (Math.random() - 0.5) * 0.5;
      }
    }
  }

  /** 손 스켈레톤 시각화 */
  draw(ctx) {
    for (const pts of this.landmarks) {
      // 연결선
      ctx.strokeStyle = 'rgba(0, 220, 150, 0.75)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const [a, b] of HandsDetector.CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
        ctx.stroke();
      }

      // 랜드마크 점
      for (let i = 0; i < pts.length; i++) {
        const r = i === 0 ? 6 : 4; // 손목은 크게
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, r, 0, Math.PI * 2);
        ctx.fillStyle = i === 0
          ? 'rgba(255, 200, 0, 0.9)'
          : 'rgba(0, 255, 180, 0.85)';
        ctx.fill();
      }
    }
  }

  updateSize(W, H) {
    this.canvasW = W;
    this.canvasH = H;
  }
}

window.HandsDetector = HandsDetector;
