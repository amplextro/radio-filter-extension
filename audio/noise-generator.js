export class NoiseGenerator {
  constructor(audioContext) {
    this.audioContext = audioContext;
    this.gainNode = audioContext.createGain();
    this.gainNode.gain.value = 0.03;
    this.sourceNode = null;
    this.buffer = this._createNoiseBuffer();
  }

  _createNoiseBuffer() {
    const sampleRate = this.audioContext.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  get output() {
    return this.gainNode;
  }

  start() {
    if (this.sourceNode) {
      this.stop();
    }
    this.sourceNode = this.audioContext.createBufferSource();
    this.sourceNode.buffer = this.buffer;
    this.sourceNode.loop = true;
    this.sourceNode.connect(this.gainNode);
    this.sourceNode.start();
  }

  stop() {
    if (this.sourceNode) {
      this.sourceNode.stop();
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
  }

  setLevel(gain) {
    this.gainNode.gain.value = gain;
  }
}
