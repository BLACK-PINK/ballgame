/**
 * edge.js
 * 카메라 프레임에서 엣지(윤곽선) 추출
 * Sobel operator 기반 실시간 엣지 감지
 */

class EdgeDetector {
  constructor() {
    this.threshold = 30;
    this.offscreen = document.createElement('canvas');
    this.offCtx = this.offscreen.getContext('2d', { willReadFrequently: true });
    this.edgeData = null; // 최신 엣지 픽셀 데이터
    this.enabled = true;
  }

  /**
   * videoEl의 현재 프레임을 분석해서 엣지 픽셀 추출
   * @param {HTMLVideoElement} videoEl
   * @param {number} W 출력 너비
   * @param {number} H 출력 높이
   * @returns {ImageData} 엣지 이미지 (흰선=엣지, 검정=배경)
   */
  detect(videoEl, W, H) {
    // 다운샘플 처리 (성능 향상 - 절반 해상도로 감지 후 업스케일)
    const sw = Math.floor(W / 2);
    const sh = Math.floor(H / 2);

    this.offscreen.width = sw;
    this.offscreen.height = sh;

    // 비디오 프레임 복사 (좌우 반전 - 거울 모드)
    this.offCtx.save();
    this.offCtx.translate(sw, 0);
    this.offCtx.scale(-1, 1);
    this.offCtx.drawImage(videoEl, 0, 0, sw, sh);
    this.offCtx.restore();

    const imageData = this.offCtx.getImageData(0, 0, sw, sh);
    const data = imageData.data;

    // 그레이스케일 변환
    const gray = new Uint8Array(sw * sh);
    for (let i = 0; i < sw * sh; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }

    // Sobel 엣지 감지
    const output = new Uint8ClampedArray(sw * sh * 4);
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const gx =
          -gray[(y - 1) * sw + (x - 1)] + gray[(y - 1) * sw + (x + 1)]
          - 2 * gray[y * sw + (x - 1)] + 2 * gray[y * sw + (x + 1)]
          - gray[(y + 1) * sw + (x - 1)] + gray[(y + 1) * sw + (x + 1)];

        const gy =
          -gray[(y - 1) * sw + (x - 1)] - 2 * gray[(y - 1) * sw + x] - gray[(y - 1) * sw + (x + 1)]
          + gray[(y + 1) * sw + (x - 1)] + 2 * gray[(y + 1) * sw + x] + gray[(y + 1) * sw + (x + 1)];

        const magnitude = Math.min(255, Math.sqrt(gx * gx + gy * gy));
        const isEdge = magnitude > this.threshold ? 255 : 0;
        const idx = (y * sw + x) * 4;
        output[idx] = isEdge;     // R
        output[idx + 1] = isEdge * 0.6; // G (약간 파란빛)
        output[idx + 2] = isEdge; // B
        output[idx + 3] = isEdge * 0.9; // A
      }
    }

    // 업스케일 캔버스에 그리기
    const edgeImageData = new ImageData(output, sw, sh);
    this.offCtx.putImageData(edgeImageData, 0, 0);

    // 충돌 감지용 원본 크기 데이터 저장 (업스케일)
    // 성능을 위해 low-res 데이터를 직접 사용하면서 좌표 변환
    this.edgeData = output;
    this.edgeW = sw;
    this.edgeH = sh;
    this.scaleX = sw / W;
    this.scaleY = sh / H;

    return { imageData: edgeImageData, w: sw, h: sh };
  }

  /**
   * 실제 캔버스 좌표에서 엣지 여부 확인 (공 충돌용)
   */
  isEdgeAt(x, y) {
    if (!this.edgeData) return false;
    const sx = Math.floor(x * this.scaleX);
    const sy = Math.floor(y * this.scaleY);
    if (sx < 0 || sy < 0 || sx >= this.edgeW || sy >= this.edgeH) return false;
    const idx = (sy * this.edgeW + sx) * 4;
    return this.edgeData[idx] > 80;
  }

  /**
   * 공의 엣지 충돌 처리 (엣지 감지 모드용)
   */
  collideBall(ball, W, H) {
    if (!this.edgeData) return;

    const probes = [
      [ball.x, ball.y + ball.r],
      [ball.x, ball.y - ball.r],
      [ball.x + ball.r, ball.y],
      [ball.x - ball.r, ball.y],
      [ball.x + ball.r * 0.7, ball.y + ball.r * 0.7],
      [ball.x - ball.r * 0.7, ball.y + ball.r * 0.7],
      [ball.x + ball.r * 0.7, ball.y - ball.r * 0.7],
      [ball.x - ball.r * 0.7, ball.y - ball.r * 0.7],
    ];

    for (const [px, py] of probes) {
      if (this.isEdgeAt(px, py)) {
        const nx = ball.x - px;
        const ny = ball.y - py;
        const len = Math.sqrt(nx * nx + ny * ny) || 1;
        const dot = ball.vx * (nx / len) + ball.vy * (ny / len);
        if (dot < 0) {
          ball.vx -= 2 * dot * (nx / len) * 0.75;
          ball.vy -= 2 * dot * (ny / len) * 0.75;
          ball.bounces++;
          ball.spin = (Math.random() - 0.5) * 0.4;
        }
        break;
      }
    }
  }
}

window.EdgeDetector = EdgeDetector;
