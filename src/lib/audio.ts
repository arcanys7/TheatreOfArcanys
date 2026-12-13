// Reads bass and loudness from whatever is playing, for the seat shake.
let ctx: AudioContext | null = null, node: AnalyserNode | null = null, key: unknown = null;
const data = new Uint8Array(256);

function listen(stream: MediaStream) {
  if (!stream.getAudioTracks().length) return false;
  ctx ??= new AudioContext(); void ctx.resume();
  node = ctx.createAnalyser(); node.fftSize = 512; node.smoothingTimeConstant = .35;
  ctx.createMediaStreamSource(stream).connect(node);
  return true;
}
/** 0 (calm) to 1 (very loud or bassy). */
export function shakeLevel(video: (HTMLVideoElement & { captureStream?(): MediaStream }) | null, isFile: boolean) {
  // only the video element's own sound can be read; a YouTube embed keeps its audio private
  if (!isFile || !video || video.paused) return 0;
  const now = video.srcObject ?? video.currentSrc;
  if (now !== key) { const s = (video.srcObject as MediaStream | null) ?? video.captureStream?.(); if (s && listen(s)) key = now; }
  if (!node) return 0;
  node.getByteFrequencyData(data);
  const bass = (data[1] + data[2]) / 510, loud = data.reduce((a, v) => a + v, 0) / (data.length * 255);
  return Math.min(1, Math.max(0, (bass - .78) * 4.5, (loud - .42) * 3));
}
