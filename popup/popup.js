const toggle = document.getElementById('toggle');
const status = document.getElementById('status');
const controls = document.getElementById('controls');
const errorEl = document.getElementById('error');

const hpfSlider = document.getElementById('hpf');
const lpfSlider = document.getElementById('lpf');
const driveSlider = document.getElementById('drive');
const mixSlider = document.getElementById('mix');
const masterSlider = document.getElementById('master');

const hpfValue = document.getElementById('hpf-value');
const lpfValue = document.getElementById('lpf-value');
const driveValue = document.getElementById('drive-value');
const mixValue = document.getElementById('mix-value');
const masterValue = document.getElementById('master-value');

chrome.runtime.sendMessage({ type: 'get-state' }, (state) => {
  if (!state) return;
  toggle.checked = state.active;
  updateStatusUI(state.active);

  if (state.params) {
    hpfSlider.value = state.params.hpfFrequency;
    lpfSlider.value = state.params.lpfFrequency;
    driveSlider.value = Math.round((state.params.drive ?? 0.3) * 100);
    mixSlider.value = Math.round((state.params.mix ?? 0.15) * 100);
    masterSlider.value = Math.round((state.params.masterVolume ?? 1.0) * 100);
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

driveSlider.addEventListener('input', () => {
  driveValue.textContent = `${driveSlider.value}%`;
  sendParams({ drive: Number(driveSlider.value) / 100 });
});

mixSlider.addEventListener('input', () => {
  mixValue.textContent = `${mixSlider.value}%`;
  sendParams({ mix: Number(mixSlider.value) / 100 });
});

masterSlider.addEventListener('input', () => {
  masterValue.textContent = `${masterSlider.value}%`;
  sendParams({ masterVolume: Number(masterSlider.value) / 100 });
});

function updateStatusUI(active) {
  status.textContent = active ? 'ON' : 'OFF';
  status.classList.toggle('active', active);
  controls.classList.toggle('disabled', !active);
}

function updateLabels() {
  hpfValue.textContent = `${hpfSlider.value} Hz`;
  lpfValue.textContent = `${lpfSlider.value} Hz`;
  driveValue.textContent = `${driveSlider.value}%`;
  mixValue.textContent = `${mixSlider.value}%`;
  masterValue.textContent = `${masterSlider.value}%`;
}

let paramTimer = null;
function sendParams(params) {
  clearTimeout(paramTimer);
  paramTimer = setTimeout(() => {
    chrome.runtime.sendMessage({ type: 'update-params', params });
  }, 50);
}
