/**
 * physics.js
 * 공 물리 엔진 - 중력, 충돌, 튕김 처리
 */

const COLORS = [
  '#7f77dd', '#1d9e75', '#d85a30', '#d4537e',
  '#378add', '#639922', '#ef9f27', '#e24b4a'
];

class Ball {
  constructor(x, y, r) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.vx = (Math.random() - 0.5) * 3;
    this.vy = 1 + Math.random() * 2;
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.trail = [];
    this.spin = (Math.random() - 0.5) * 0.3;
    this.angle = 0;
    this.bounces = 0;
    this.life = 1.0; // 수명 (0이 되면 제거)
  }

  update(W, H, obstacles) {
    // 잔상 저장
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 7) this.trail.shift();

    // 중력 + 공기 저항
    this.vy += 0.38;
    this.vx *= 0.999;
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.spin;

    // 장애물 충돌 (원형 - 마우스 모드)
    for (const obs of obstacles) {
      if (obs.type === 'circle') {
        const dx = this.x - obs.x;
        const dy = this.y - obs.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = this.r + obs.r;
        if (dist < minDist && dist > 0.1) {
          const nx = dx / dist, ny = dy / dist;
          const dot = this.vx * nx + this.vy * ny;
          this.vx = (this.vx - 2 * dot * nx) * 0.82;
          this.vy = (this.vy - 2 * dot * ny) * 0.82;
          this.x = obs.x + nx * (minDist + 1);
          this.y = obs.y + ny * (minDist + 1);
          this.bounces++;
          this.spin = (Math.random() - 0.5) * 0.5;
        }
      }
    }

    // 벽 충돌
    if (this.x - this.r < 0) {
      this.x = this.r;
      this.vx = Math.abs(this.vx) * 0.8;
    }
    if (this.x + this.r > W) {
      this.x = W - this.r;
      this.vx = -Math.abs(this.vx) * 0.8;
    }
    if (this.y + this.r > H) {
      this.y = H - this.r;
      this.vy = -Math.abs(this.vy) * 0.72;
      this.vx *= 0.9;
    }
  }

  /**
   * 엣지 픽셀과의 충돌
   * edgeData: Uint8ClampedArray (ImageData.data) — alpha값이 0이면 빈공간
   * W, H: 캔버스 크기
   */
  collideEdge(edgeData, W, H) {
    if (!edgeData) return;
    // 공 주변 8방향 샘플링
    const probes = [
      [this.x, this.y + this.r],
      [this.x, this.y - this.r],
      [this.x + this.r, this.y],
      [this.x - this.r, this.y],
      [this.x + this.r * 0.7, this.y + this.r * 0.7],
      [this.x - this.r * 0.7, this.y + this.r * 0.7],
      [this.x + this.r * 0.7, this.y - this.r * 0.7],
      [this.x - this.r * 0.7, this.y - this.r * 0.7],
    ];

    for (const [px, py] of probes) {
      const ix = Math.floor(px);
      const iy = Math.floor(py);
      if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
      const idx = (iy * W + ix) * 4;
      const brightness = edgeData[idx]; // R channel
      if (brightness > 80) {
        // 엣지에 닿음 → 수직 방향 튕김
        const nx = this.x - px;
        const ny = this.y - py;
        const len = Math.sqrt(nx * nx + ny * ny) || 1;
        const dot = this.vx * (nx / len) + this.vy * (ny / len);
        if (dot < 0) {
          this.vx -= 2 * dot * (nx / len) * 0.75;
          this.vy -= 2 * dot * (ny / len) * 0.75;
          this.bounces++;
          this.spin = (Math.random() - 0.5) * 0.4;
        }
        break;
      }
    }
  }

  draw(ctx) {
    // 잔상
    for (let i = 1; i < this.trail.length; i++) {
      const alpha = (i / this.trail.length) * 0.25;
      const hexAlpha = Math.floor(alpha * 255).toString(16).padStart(2, '0');
      ctx.strokeStyle = this.color + hexAlpha;
      ctx.lineWidth = this.r * (i / this.trail.length) * 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
      ctx.lineTo(this.trail[i].x, this.trail[i].y);
      ctx.stroke();
    }

    // 공 본체
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.beginPath();
    ctx.arc(0, 0, this.r, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();

    // 하이라이트
    ctx.beginPath();
    ctx.arc(-this.r * 0.28, -this.r * 0.28, this.r * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    ctx.restore();
  }

  isDead(H) {
    return this.y > H + 80 || this.bounces > 50;
  }
}

// 전역으로 노출
window.Ball = Ball;
