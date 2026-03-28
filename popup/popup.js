const toggle = document.getElementById('toggle');
const status = document.getElementById('status');
const controls = document.getElementById('controls');
const errorEl = document.getElementById('error');

const hpfSlider = document.getElementById('hpf');
const lpfSlider = document.getElementById('lpf');
const noiseSlider = document.getElementById('noise');

const hpfValue = document.getElementById('hpf-value');
const lpfValue = document.getElementById('lpf-value');
const noiseValue = document.getElementById('noise-value');

chrome.runtime.sendMessage({ type: 'get-state' }, (state) => {
  if (!state) return;
  toggle.checked = state.active;
  updateStatusUI(state.active);

  if (state.params) {
    hpfSlider.value = state.params.hpfFrequency;
    lpfSlider.value = state.params.lpfFrequency;
    noiseSlider.value = Math.round(state.params.noiseLevel / 0.1 * 100);
    updateLabels();
  }
});

toggle.addEventListener('change', () => {
  errorEl.textContent = '';
  const type = toggle.checked ? 'toggle-filter-on' : 'toggle-filter-off';

  chrome.runtime.sendMessage({ type }, (response) => {
    if (response && response.success) {
      updateStatusUI(toggle.checked);
    } else {
      toggle.checked = !toggle.checked;
      errorEl.textContent = response?.error || 'エラーが発生しました';
    }
  });
});

hpfSlider.addEventListener('input', () => {
  hpfValue.textContent = `${hpfSlider.value} Hz`;
  sendParams({ hpfFrequency: Number(hpfSlider.value) });
});

lpfSlider.addEventListener('input', () => {
  lpfValue.textContent = `${lpfSlider.value} Hz`;
  sendParams({ lpfFrequency: Number(lpfSlider.value) });
});

noiseSlider.addEventListener('input', () => {
  noiseValue.textContent = `${noiseSlider.value}%`;
  sendParams({ noiseLevel: Number(noiseSlider.value) / 100 * 0.1 });
});

function updateStatusUI(active) {
  status.textContent = active ? 'ON' : 'OFF';
  status.classList.toggle('active', active);
  controls.classList.toggle('disabled', !active);
}

function updateLabels() {
  hpfValue.textContent = `${hpfSlider.value} Hz`;
  lpfValue.textContent = `${lpfSlider.value} Hz`;
  noiseValue.textContent = `${noiseSlider.value}%`;
}

let paramTimer = null;
function sendParams(params) {
  clearTimeout(paramTimer);
  paramTimer = setTimeout(() => {
    chrome.runtime.sendMessage({ type: 'update-params', params });
  }, 50);
}
