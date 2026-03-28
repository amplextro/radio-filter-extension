import { NoiseGenerator } from './noise-generator.js';
import { DEFAULT_PRESET } from './presets.js';

export class FilterChain {
  constructor(audioContext, mediaStream, params = {}) {
    const p = { ...DEFAULT_PRESET, ...params };
    this.audioContext = audioContext;
    this.mediaStream = mediaStream;

    this.source = audioContext.createMediaStreamSource(mediaStream);

    this.hpf = audioContext.createBiquadFilter();
    this.hpf.type = 'highpass';
    this.hpf.frequency.value = p.hpfFrequency;

    this.lpf = audioContext.createBiquadFilter();
    this.lpf.type = 'lowpass';
    this.lpf.frequency.value = p.lpfFrequency;

    this.compressor = audioContext.createDynamicsCompressor();
    this.compressor.threshold.value = p.compressorThreshold;
    this.compressor.ratio.value = p.compressorRatio;
    this.compressor.attack.value = p.compressorAttack;
    this.compressor.release.value = p.compressorRelease;

    this.mixGain = audioContext.createGain();
    this.mixGain.gain.value = 1.0;

    this.baseNoiseLevel = p.noiseLevel;
    this.videoVolume = 1;

    this.noiseGenerator = new NoiseGenerator(audioContext);
    this.noiseGenerator.setLevel(this.baseNoiseLevel);

    this.noiseHpf = audioContext.createBiquadFilter();
    this.noiseHpf.type = 'highpass';
    this.noiseHpf.frequency.value = p.hpfFrequency;

    this.noiseLpf = audioContext.createBiquadFilter();
    this.noiseLpf.type = 'lowpass';
    this.noiseLpf.frequency.value = p.lpfFrequency;

    this.destination = audioContext.destination;
    this.bypassed = false;

    this.source
      .connect(this.hpf)
      .connect(this.lpf)
      .connect(this.compressor)
      .connect(this.mixGain);

    this.noiseGenerator.output
      .connect(this.noiseHpf)
      .connect(this.noiseLpf)
      .connect(this.mixGain);
    this.mixGain.connect(this.destination);
  }

  start() {
    this.noiseGenerator.start();
  }

  bypass() {
    if (this.bypassed) return;
    this.bypassed = true;
    this.source.disconnect();
    this.mixGain.disconnect();
    this.noiseGenerator.stop();
    this.source.connect(this.destination);
  }

  engage() {
    if (!this.bypassed) return;
    this.bypassed = false;
    this.source.disconnect();
    this.source
      .connect(this.hpf)
      .connect(this.lpf)
      .connect(this.compressor)
      .connect(this.mixGain);
    this.mixGain.connect(this.destination);
    this.noiseGenerator.start();
  }

  setHPFFrequency(hz) {
    this.hpf.frequency.value = hz;
    this.noiseHpf.frequency.value = hz;
  }

  setLPFFrequency(hz) {
    this.lpf.frequency.value = hz;
    this.noiseLpf.frequency.value = hz;
  }

  setNoiseLevel(gain) {
    this.baseNoiseLevel = gain;
    this._applyNoiseLevel();
  }

  setVideoVolume(volume) {
    this.videoVolume = volume;
    this._applyNoiseLevel();
  }

  _applyNoiseLevel() {
    this.noiseGenerator.setLevel(this.baseNoiseLevel * this.videoVolume);
  }

  updateParams(params) {
    if (params.hpfFrequency !== undefined) this.setHPFFrequency(params.hpfFrequency);
    if (params.lpfFrequency !== undefined) this.setLPFFrequency(params.lpfFrequency);
    if (params.noiseLevel !== undefined) this.setNoiseLevel(params.noiseLevel);
  }

  destroy() {
    this.noiseGenerator.stop();
    this.source.disconnect();
    this.hpf.disconnect();
    this.lpf.disconnect();
    this.compressor.disconnect();
    this.mixGain.disconnect();
    this.noiseGenerator.output.disconnect();
    this.noiseHpf.disconnect();
    this.noiseLpf.disconnect();
    this.mediaStream.getTracks().forEach(track => track.stop());
  }
}
