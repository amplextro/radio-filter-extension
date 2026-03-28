const IR_PRESETS = {
  'am-radio': {
    duration: 0.05,
    resonances: [
      { freq: 800, gain: 0.4, decay: 0.03 },
      { freq: 1200, gain: 0.25, decay: 0.02 },
      { freq: 2000, gain: 0.15, decay: 0.01 },
    ],
  },
  'shortwave': {
    duration: 0.07,
    resonances: [
      { freq: 600, gain: 0.3, decay: 0.05 },
      { freq: 1000, gain: 0.35, decay: 0.03 },
      { freq: 1800, gain: 0.1, decay: 0.015 },
    ],
  },
  'walkie-talkie': {
    duration: 0.03,
    resonances: [
      { freq: 1000, gain: 0.45, decay: 0.015 },
      { freq: 1500, gain: 0.2, decay: 0.01 },
    ],
  },
  'old-tv': {
    duration: 0.06,
    resonances: [
      { freq: 500, gain: 0.25, decay: 0.04 },
      { freq: 1000, gain: 0.35, decay: 0.03 },
      { freq: 2500, gain: 0.2, decay: 0.015 },
      { freq: 3500, gain: 0.1, decay: 0.01 },
    ],
  },
};

export function createIRBuffer(audioContext, presetName = 'am-radio') {
  const preset = IR_PRESETS[presetName];
  if (!preset) return null;

  const sampleRate = audioContext.sampleRate;
  const length = Math.ceil(preset.duration * sampleRate);
  const buffer = audioContext.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // 各共振周波数の減衰正弦波を合成
  for (const res of preset.resonances) {
    const decayRate = -Math.log(0.001) / res.decay;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      data[i] += res.gain * Math.sin(2 * Math.PI * res.freq * t) * Math.exp(-decayRate * t);
    }
  }

  // ピーク正規化
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const abs = Math.abs(data[i]);
    if (abs > peak) peak = abs;
  }
  if (peak > 0) {
    for (let i = 0; i < length; i++) {
      data[i] /= peak;
    }
  }

  return buffer;
}

export function getIRPresetNames() {
  return Object.keys(IR_PRESETS);
}
