import { FilterChain } from '../audio/filter-chain.js';

let audioContext = null;
let filterChain = null;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== 'offscreen') return;

  switch (message.type) {
    case 'start-capture':
      handleStartCapture(message.streamId, message.params, message.videoVolume)
        .then(result => sendResponse(result))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;

    case 'stop-capture':
      if (filterChain) filterChain.bypass();
      sendResponse({ success: true });
      return;

    case 'resume-capture':
      if (filterChain) {
        filterChain.setVideoVolume(message.videoVolume ?? 1);
        filterChain.engage();
      }
      sendResponse({ success: true });
      return;

    case 'update-params':
      if (filterChain) {
        filterChain.updateParams(message.params);
      }
      sendResponse({ success: true });
      return;

    case 'video-volume':
      if (filterChain) {
        filterChain.setVideoVolume(message.volume);
      }
      sendResponse({ success: true });
      return;

    case 'get-state':
      sendResponse({
        hasFilterChain: filterChain !== null,
        active: filterChain !== null && !filterChain.bypassed,
      });
      return;
  }
});

async function handleStartCapture(streamId, params, videoVolume) {
  if (filterChain) {
    handleStopCapture();
  }

  const mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    },
    video: false,
  });

  audioContext = new AudioContext();
  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }

  filterChain = new FilterChain(audioContext, mediaStream, params);
  filterChain.setVideoVolume(videoVolume ?? 1);
  filterChain.start();

  mediaStream.getAudioTracks()[0].addEventListener('ended', () => {
    handleStopCapture();
    chrome.runtime.sendMessage({ target: 'service-worker', type: 'capture-ended' });
  });

  return { success: true };
}

function handleStopCapture() {
  if (filterChain) {
    filterChain.destroy();
    filterChain = null;
  }
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
}
