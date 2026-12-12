import { record } from '../../../contracts/dictionary-lookup';
import { cueWords, isVideoCue, isVideoPage, replayPoint, type VideoCue } from './video-cues';

function nearby(track: TextTrack, time: number) {
  const cues = track.cues;
  const active = Array.prototype.slice.call(track.activeCues ?? [], 0, 5) as TextTrackCue[];
  if (!cues?.length) return active;
  // TextTrack cues are in start-time order. Avoid reading a whole movie's subtitles.
  let low = 0, high = cues.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (cues[mid].startTime <= time) low = mid + 1;
    else high = mid;
  }
  const result = new Set(active);
  for (let i = Math.max(0, low - 3); i < Math.min(cues.length, low + 3); i++) result.add(cues[i]);
  return [...result];
}

function readCues() {
  const candidates: (VideoCue & { distance: number })[] = [];
  const videos = document.querySelectorAll('video');
  for (let video = 0; video < Math.min(videos.length, 16); video++) {
    const { textTracks, currentTime } = videos[video];
    for (let i = 0; i < Math.min(textTracks.length, 32); i++) {
      const track = textTracks[i];
      if (!['subtitles', 'captions'].includes(track.kind) || track.mode === 'disabled') continue;
      try {
        for (const cue of nearby(track, currentTime)) {
          if (!('text' in cue) || typeof cue.text !== 'string' || cue.text.length > 4096) continue;
          const plain = (cue as VTTCue).getCueAsHTML?.().textContent ?? cue.text;
          const sentence = plain.replace(/\s+/g, ' ').trim();
          const item = { video, seconds: cue.startTime, sentence };
          if (!isVideoCue(item) || !cueWords(sentence).length) continue;
          const distance = Math.max(0, cue.startTime - currentTime, currentTime - cue.endTime);
          candidates.push({ ...item, distance });
        }
      } catch { /* An unavailable track must not hide other readable tracks. */ }
    }
  }
  return candidates.sort((a, b) => a.distance - b.distance).slice(0, 30)
    .map(({ video, seconds, sentence }) => ({ video, seconds, sentence }));
}

async function allowed(page: string) {
  if (!isVideoPage(page) || page !== location.href) return false;
  const reply = await browser.runtime.sendMessage({ type: 'SITE_ACCESS' });
  return reply?.success === true && reply.data?.enabled === true && page === location.href;
}

export function installVideoCapture(): () => void {
  if (window.top !== window) return () => {};
  let disposed = false;
  function onMessage(message: unknown, sender: { url?: string; frameId?: number }, respond: (value: unknown) => void) {
    if (!record(message) || message.type !== 'VIDEO_CUES' || (sender.frameId ?? 0) !== 0
      || sender.url?.split(/[?#]/)[0] !== browser.runtime.getURL('/popup.html')) return false;
    const page = location.href;
    if (message.page !== page) { respond({}); return true; }
    void allowed(page).then(enabled => {
      respond(enabled && !disposed ? { page, cues: readCues() } : { disabled: true });
    }).catch(() => respond({ disabled: true }));
    return true;
  }
  browser.runtime.onMessage.addListener(onMessage);

  // A normal page has no video listeners. On a history visit, wait for a player
  // (including late-created players) and seek once, without initiating playback.
  const page = location.href;
  const point = replayPoint(page);
  function seek() {
    if (!point) return;
    const player = document.querySelectorAll('video')[point.video];
    if (!player?.readyState) return;
    document.removeEventListener('loadedmetadata', seek, true);
    void allowed(page).then(enabled => {
      if (enabled && !disposed && player.isConnected && (!Number.isFinite(player.duration) || point.seconds <= player.duration)) {
        player.currentTime = point.seconds;
      }
    }).catch(() => { /* The player may not support seeking or the page may have navigated. */ });
  }
  if (point) {
    document.addEventListener('loadedmetadata', seek, true);
    seek();
  }

  return () => {
    disposed = true;
    document.removeEventListener('loadedmetadata', seek, true);
    try { browser.runtime.onMessage.removeListener(onMessage); } catch { /* Context invalidated. */ }
  };
}
