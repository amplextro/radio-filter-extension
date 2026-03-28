import { NoiseGenerator } from './noise-generator.js';
import { DEFAULT_PRESET } from './presets.js';

export class FilterChain {
  constructor(audioContext, mediaStream, params = {}) {
    const p = { ...DEFAULT_PRESET, ...params };
    this.audioContext = audioContext;
    this.mediaStream = mediaStream;

    this.source = audioContext.createMediaStreamSource(mediaStream);

    this.mono = audioContext.createGain();
    this.mono.channelCount = 1;
    this.mono.channelCountMode = 'explicit';

    this.hpf = audioContext.createBiquadFilter();
    this.hpf.type = 'highpass';
    this.hpf.frequency.value = p.hpfFrequency;
    this.hpf.Q.value = 0.707;

    this.lpf = audioContext.createBiquadFilter();
    this.lpf.type = 'lowpass';
    this.lpf.frequency.value = p.lpfFrequency;
    this.lpf.Q.value = 0.707;

    this.compressor = audioContext.createDynamicsCompressor();
    this.compressor.threshold.value = p.compressorThreshold;
    this.compressor.ratio.value = p.compressorRatio;
    this.compressor.attack.value = p.compressorAttack;
    this.compressor.release.value = p.compressorRelease;

    this.distortion = audioContext.createWaveShaper();
    this.distortion.oversample = '4x';
    this._updateDistortionCurve(p.drive);

    this.signalGain = audioContext.createGain();
    this.noiseGain = audioContext.createGain();
    this.sumGain = audioContext.createGain();
    this.sumGain.gain.value = 1.0;

    this.mix = p.mix;
    this.videoVolume = 1;
    this.masterVolume = p.masterVolume;
    this.drive = p.drive;
    this._applyMix();

    this.outputGain = audioContext.createGain();
    this._applyOutputGain();

    this.noiseGenerator = new NoiseGenerator(audioContext);
    this.noiseGenerator.setLevel(0.3);

    this.noiseHpf = audioContext.createBiquadFilter();
    this.noiseHpf.type = 'highpass';
    this.noiseHpf.frequency.value = p.hpfFrequency;
    this.noiseHpf.Q.value = 0.707;

    this.noiseLpf = audioContext.createBiquadFilter();
    this.noiseLpf.type = 'lowpass';
    this.noiseLpf.frequency.value = p.lpfFrequency;
    this.noiseLpf.Q.value = 0.707;

    this.destination = audioContext.destination;
    this.bypassed = false;

    this.source
      .connect(this.mono)
      .connect(this.hpf)
      .connect(this.lpf)
      .connect(this.compressor)
      .connect(this.signalGain)
      .connect(this.sumGain);

    this.noiseGenerator.output
      .connect(this.noiseHpf)
      .connect(this.noiseLpf)
      .connect(this.noiseGain)
      .connect(this.sumGain);

    this.sumGain
      .connect(this.distortion)
      .connect(this.outputGain)
      .connect(this.destination);
  }

  start() {
    this.noiseGenerator.start();
  }

  bypass() {
    if (this.bypassed) return;
    this.bypassed = true;
    this.source.disconnect();
    this.outputGain.disconnect();
    this.noiseGenerator.stop();
    this.source.connect(this.destination);
  }

  engage() {
    if (!this.bypassed) return;
    this.bypassed = false;
    this.source.disconnect();
    this.source
      .connect(this.mono)
      .connect(this.hpf)
      .connect(this.lpf)
      .connect(this.compressor)
      .connect(this.signalGain)
      .connect(this.sumGain);
    this.outputGain.connect(this.destination);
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

  setMix(ratio) {
    this.mix = ratio;
    this._applyMix();
  }

  setMasterVolume(vol) {
    this.masterVolume = vol;
    this._applyOutputGain();
  }

  setVideoVolume(volume) {
    this.videoVolume = volume;
    this._applyMix();
  }

  setDrive(amount) {
    this.drive = amount;
    this._updateDistortionCurve(amount);
    this._applyOutputGain();
  }

  _applyMix() {
    // mix 0 = signal only, mix 1 = noise only
    this.signalGain.gain.value = 1.0 - this.mix;
    this.noiseGain.gain.value = this.mix * this.videoVolume;
  }

  _applyOutputGain() {
    // masterVolume × drive補正(drive 0→1.0, drive 1→0.5)
    this.outputGain.gain.value = this.masterVolume * (1.0 - this.drive * 0.5);
  }

  _updateDistortionCurve(drive) {
    const samples = 8192;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      const k = drive * 50;
      curve[i] = k === 0 ? x : Math.tanh(k * x) / Math.tanh(k);
    }
    this.distortion.curve = curve;
  }

  updateParams(params) {
    if (params.hpfFrequency !== undefined) this.setHPFFrequency(params.hpfFrequency);
    if (params.lpfFrequency !== undefined) this.setLPFFrequency(params.lpfFrequency);
    if (params.mix !== undefined) this.setMix(params.mix);
    if (params.masterVolume !== undefined) this.setMasterVolume(params.masterVolume);
    if (params.drive !== undefined) this.setDrive(params.drive);
  }

  destroy() {
    this.noiseGenerator.stop();
    this.source.disconnect();
    this.mono.disconnect();
    this.hpf.disconnect();
    this.lpf.disconnect();
    this.compressor.disconnect();
    this.signalGain.disconnect();
    this.noiseGain.disconnect();
    this.sumGain.disconnect();
    this.distortion.disconnect();
    this.outputGain.disconnect();
    this.noiseGenerator.output.disconnect();
    this.noiseHpf.disconnect();
    this.noiseLpf.disconnect();
    this.mediaStream.getTracks().forEach(track => track.stop());
  }
}
