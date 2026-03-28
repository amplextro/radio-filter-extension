export const PARAM_RANGES = {
  hpfFrequency: { min: 100, max: 1000, default: 300 },
  lpfFrequency: { min: 1000, max: 8000, default: 3000 },
  noiseLevel: { min: 0, max: 0.1, default: 0.03 },
  compressorThreshold: { min: -50, max: 0, default: -24 },
  compressorRatio: { min: 1, max: 20, default: 4 },
  compressorAttack: { min: 0, max: 0.1, default: 0.003 },
  compressorRelease: { min: 0, max: 1, default: 0.25 },
};

export const DEFAULT_PRESET = {
  hpfFrequency: 300,
  lpfFrequency: 3000,
  noiseLevel: 0.03,
  compressorThreshold: -24,
  compressorRatio: 4,
  compressorAttack: 0.003,
  compressorRelease: 0.25,
};
