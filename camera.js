/**
 * camera.js
 * 카메라 스트림 관리
 */

class CameraManager {
  constructor(videoEl) {
    this.videoEl = videoEl;
    this.stream = null;
    this.active = false;
    this.facingMode = 'environment'; // 후면 카메라 기본
  }

  async start() {
    try {
      // 후면 카메라 시도
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: this.facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (e) {
      // 후면 없으면 기본 카메라
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }

    this.videoEl.srcObject = this.stream;
    await this.videoEl.play();
    this.videoEl.classList.add('active');
    this.active = true;
    return true;
  }

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    this.videoEl.srcObject = null;
    this.videoEl.classList.remove('active');
    this.active = false;
  }

  toggle() {
    if (this.active) {
      this.stop();
      return false;
    } else {
      return this.start();
    }
  }

  // 전/후면 카메라 전환
  async flip() {
    this.facingMode = this.facingMode === 'environment' ? 'user' : 'environment';
    if (this.active) {
      this.stop();
      await this.start();
    }
  }

  isReady() {
    return this.active &&
      this.videoEl.readyState >= 2 &&
      this.videoEl.videoWidth > 0;
  }
}

window.CameraManager = CameraManager;
