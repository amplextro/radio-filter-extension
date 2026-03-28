import { NoiseGenerator } from './noise-generator.js';
import { DEFAULT_PRESET } from './presets.js';
import { createIRBuffer } from './ir-cabinet.js';

export class FilterChain {
  constructor(audioContext, mediaStream, params = {}) {
    const p = { ...DEFAULT_PRESET, ...params };
    this.audioContext = audioContext;
    this.mediaStream = mediaStream;
    this.destination = audioContext.destination;
    this.bypassed = false;
    this.mode = p.mode; // 'filter' or 'ir'

    this.source = audioContext.createMediaStreamSource(mediaStream);

    this.mono = audioContext.createGain();
    this.mono.channelCount = 1;
    this.mono.channelCountMode = 'explicit';

    // --- Filter mode nodes ---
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
    this.drive = p.drive;
    this._updateDistortionCurve(p.drive);

    this.signalGain = audioContext.createGain();
    this.noiseGain = audioContext.createGain();
    this.sumGain = audioContext.createGain();
    this.sumGain.gain.value = 1.0;

    this.mix = p.mix;
    this.videoVolume = 1;
    this.masterVolume = p.masterVolume;
    this._applyMix();

    this.filterOutputGain = audioContext.createGain();
    this._applyFilterOutputGain();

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

    // --- IR mode nodes ---
    this.convolver = audioContext.createConvolver();
    this.convolver.normalize = false;
    this.irPreset = p.irPreset;
    this.irVolume = p.irVolume;
    const irBuffer = createIRBuffer(audioContext, this.irPreset);
    if (irBuffer) this.convolver.buffer = irBuffer;

    this.irGain = audioContext.createGain();
    this.irGain.gain.value = this.irVolume;

    // --- Connect ---
    this._connectChain();
  }

  _disconnectAll() {
    this.source.disconnect();
    this.mono.disconnect();
    this.hpf.disconnect();
    this.lpf.disconnect();
    this.compressor.disconnect();
    this.signalGain.disconnect();
    this.noiseGain.disconnect();
    this.sumGain.disconnect();
    this.distortion.disconnect();
    this.filterOutputGain.disconnect();
    this.noiseGenerator.output.disconnect();
    this.noiseHpf.disconnect();
    this.noiseLpf.disconnect();
    this.convolver.disconnect();
    this.irGain.disconnect();
  }

  _connectChain() {
    if (this.mode === 'ir') {
      this.source
        .connect(this.mono)
        .connect(this.convolver)
        .connect(this.irGain)
        .connect(this.destination);
    } else {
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
        .connect(this.filterOutputGain)
        .connect(this.destination);
    }
  }

  start() {
    if (this.mode === 'filter') {
      this.noiseGenerator.start();
    }
  }

  bypass() {
    if (this.bypassed) return;
    this.bypassed = true;
    this._disconnectAll();
    if (this.mode === 'filter') this.noiseGenerator.stop();
    this.source.connect(this.destination);
  }

  engage() {
    if (!this.bypassed) return;
    this.bypassed = false;
    this.source.disconnect();
    this._connectChain();
    if (this.mode === 'filter') this.noiseGenerator.start();
  }

  setMode(mode) {
    if (this.mode === mode) return;
    const wasBypassed = this.bypassed;
    if (!wasBypassed) {
      this._disconnectAll();
      if (this.mode === 'filter') this.noiseGenerator.stop();
    }
    this.mode = mode;
    if (!wasBypassed) {
      this._connectChain();
      if (this.mode === 'filter') this.noiseGenerator.start();
    }
  }

  // --- Filter mode setters ---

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
    this._applyFilterOutputGain();
  }

  setVideoVolume(volume) {
    this.videoVolume = volume;
    this._applyMix();
  }

  setDrive(amount) {
    this.drive = amount;
    this._updateDistortionCurve(amount);
    this._applyFilterOutputGain();
  }

  _applyMix() {
    this.signalGain.gain.value = 1.0 - this.mix;
    this.noiseGain.gain.value = this.mix * this.videoVolume;
  }

  _applyFilterOutputGain() {
    this.filterOutputGain.gain.value = this.masterVolume * (1.0 - this.drive * 0.5);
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

  // --- IR mode setters ---

  setIRPreset(presetName) {
    this.irPreset = presetName;
    const irBuffer = createIRBuffer(this.audioContext, presetName);
    if (irBuffer) this.convolver.buffer = irBuffer;
  }

  setIRVolume(vol) {
    this.irVolume = vol;
    this.irGain.gain.value = vol;
  }

  // --- Common ---

  updateParams(params) {
    if (params.mode !== undefined) this.setMode(params.mode);
    if (params.hpfFrequency !== undefined) this.setHPFFrequency(params.hpfFrequency);
    if (params.lpfFrequency !== undefined) this.setLPFFrequency(params.lpfFrequency);
    if (params.mix !== undefined) this.setMix(params.mix);
    if (params.masterVolume !== undefined) this.setMasterVolume(params.masterVolume);
    if (params.drive !== undefined) this.setDrive(params.drive);
    if (params.irPreset !== undefined) this.setIRPreset(params.irPreset);
    if (params.irVolume !== undefined) this.setIRVolume(params.irVolume);
  }

  destroy() {
    if (this.mode === 'filter') this.noiseGenerator.stop();
    this._disconnectAll();
    this.mediaStream.getTracks().forEach(track => track.stop());
  }
}
