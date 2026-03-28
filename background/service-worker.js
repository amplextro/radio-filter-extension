let state = {
  active: false,
  tabId: null,
  videoVolume: 1,
  params: {
    hpfFrequency: 300,
    lpfFrequency: 3000,
    mix: 0.05,
    masterVolume: 0.5,
    drive: 0.3,
    mode: 'filter',
    irPreset: 'am-radio',
    irVolume: 0.5,
  },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target === 'service-worker') {
    handleServiceWorkerMessage(message, sendResponse);
    return true;
  }

  switch (message.type) {
    case 'toggle-filter-on':
      handleFilterOn(sendResponse);
      return true;

    case 'toggle-filter-off':
      handleFilterOff(sendResponse);
      return true;

    case 'update-params':
      handleUpdateParams(message.params, sendResponse);
      return true;

    case 'volume-change':
      handleVolumeChange(message.volume, sender, sendResponse);
      return true;

    case 'get-state':
      syncAndGetState()
        .then(s => sendResponse(s))
        .catch(() => sendResponse({ ...state }));
      return true;
  }
});

function handleServiceWorkerMessage(message, sendResponse) {
  if (message.type === 'capture-ended') {
    state.active = false;
    state.tabId = null;
  }
  sendResponse({ success: true });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === state.tabId) {
    state.active = false;
    state.tabId = null;
  }
});

async function handleFilterOn(sendResponse) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      sendResponse({ success: false, error: 'アクティブなタブが見つかりません' });
      return;
    }

    // 同じタブで既にキャプチャ済みならresumeするだけ
    if (state.tabId === tab.id) {
      const response = await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'resume-capture',
        videoVolume: state.videoVolume,
      });
      if (response.success) state.active = true;
      sendResponse(response);
      return;
    }

    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });

    await ensureOffscreenDocument();

    const response = await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'start-capture',
      streamId,
      params: state.params,
      videoVolume: state.videoVolume,
    });

    if (response.success) {
      state.active = true;
      state.tabId = tab.id;
    }

    sendResponse(response);
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

async function handleFilterOff(sendResponse) {
  try {
    await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'stop-capture',
    });

    state.active = false;
    // tabIdは保持 → 同じタブならresumeで復帰できるようにする

    sendResponse({ success: true });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

async function handleVolumeChange(volume, sender, sendResponse) {
  try {
    if (sender.tab?.id !== state.tabId) {
      sendResponse({ success: true });
      return;
    }

    state.videoVolume = volume;

    if (state.active) {
      await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'video-volume',
        volume,
      });
    }

    sendResponse({ success: true });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

async function handleUpdateParams(params, sendResponse) {
  try {
    Object.assign(state.params, params);

    if (state.active) {
      await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'update-params',
        params,
      });
    }

    sendResponse({ success: true });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

async function syncAndGetState() {
  try {
    const exists = await chrome.offscreen.hasDocument();
    if (exists) {
      const offscreenState = await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'get-state',
      });
      state.active = offscreenState.active;
      if (!offscreenState.hasFilterChain) {
        state.tabId = null;
      }
    } else {
      state.active = false;
      state.tabId = null;
    }
  } catch {
    // offscreen問い合わせ失敗時は現在のstateをそのまま返す
  }
  return { ...state };
}

async function ensureOffscreenDocument() {
  const exists = await chrome.offscreen.hasDocument();
  if (exists) return;

  await chrome.offscreen.createDocument({
    url: 'offscreen/offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Tab audio capture and radio filter processing',
  });
}
