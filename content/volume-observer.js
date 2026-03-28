let observedVideo = null;

function findVideo() {
  return document.querySelector('video');
}

function onVolumeChange() {
  if (!observedVideo) return;
  chrome.runtime.sendMessage({
    type: 'volume-change',
    volume: observedVideo.muted ? 0 : observedVideo.volume,
  }).catch(() => {});
}

function observe(video) {
  if (observedVideo === video) return;
  if (observedVideo) {
    observedVideo.removeEventListener('volumechange', onVolumeChange);
  }
  observedVideo = video;
  video.addEventListener('volumechange', onVolumeChange);
  onVolumeChange();
}

function tryObserve() {
  const video = findVideo();
  if (video) observe(video);
}

tryObserve();

const observer = new MutationObserver(() => tryObserve());
observer.observe(document.body, { childList: true, subtree: true });
