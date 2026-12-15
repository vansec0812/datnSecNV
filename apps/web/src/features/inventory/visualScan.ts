import { detectStone, overlap, type Box } from "./stoneDetector";

export interface Candidate {
  jpeg: string;
  sharpness: number;
  score: number;
}

function capture(video: HTMLVideoElement, box: Box): Candidate | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 400;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const x = Math.max(0, box.x - box.width * 0.09),
    y = Math.max(0, box.y - box.height * 0.04);
  const width = Math.min(1 - x, box.width * 1.18),
    height = Math.min(1 - y, box.height * 1.08);
  ctx.drawImage(
    video,
    x * video.videoWidth,
    y * video.videoHeight,
    width * video.videoWidth,
    height * video.videoHeight,
    0,
    0,
    320,
    400,
  );
  // Grade the inscription area. The strong silhouette against the background
  // should not turn unreadable text into a sharp image.
  const data = ctx.getImageData(64, 116, 192, 200).data;
  let sum = 0;
  for (let y = 1; y < 199; y++)
    for (let x = 1; x < 191; x++) {
      const i = (y * 192 + x) * 4 + 1;
      sum +=
        (data[i + 4] - data[i - 4]) ** 2 + (data[i + 768] - data[i - 768]) ** 2;
    }
  for (const quality of [0.87, 0.74, 0.58, 0.4]) {
    const jpeg = canvas.toDataURL("image/jpeg", quality).split(",")[1];
    if (jpeg.length <= 60000)
      return {
        jpeg,
        sharpness: Math.round(sum / (198 * 190)),
        score: box.score,
      };
  }
}

export function scanStone(
  video: HTMLVideoElement,
  onBox: (box?: Box) => void,
  onCandidate: (item: Candidate) => void,
  hint: (text: string) => void,
) {
  const ctx = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!;
  let previous: Box | undefined,
    blocked: Box | undefined,
    best: Candidate | undefined;
  let stable = 0,
    misses = 0,
    last = -1;
  function tick() {
    if (video.paused || video.readyState < 2 || video.currentTime === last)
      return;
    last = video.currentTime;
    const hit = detectStone(video, ctx);
    onBox(hit);
    if (!hit) {
      previous = undefined;
      best = undefined;
      stable = 0;
      if (++misses >= 2) blocked = undefined;
      hint("Đưa một bia đứng vào giữa khung, giữ máy gần chính diện.");
      return;
    }
    misses = 0;
    if (blocked && overlap(hit, blocked) > 0.45) {
      hint("Đã xem bia này. Đưa máy sang bia tiếp theo.");
      return;
    }
    blocked = undefined;
    if (!previous || overlap(previous, hit) < 0.55) {
      stable = 0;
      best = undefined;
    }
    previous = hit;
    const item = capture(video, hit);
    if (!item) {
      hint("Ảnh quá lớn. Hãy lùi máy một chút.");
      return;
    }
    if (!best || item.sharpness > best.sharpness) best = item;
    if (++stable < 3) {
      hint("Phát hiện vùng có thể là bia. Giữ máy ổn định…");
      return;
    }
    if (best.sharpness < 80) {
      hint("Vùng chữ bị mờ. Hãy lấy nét lại.");
      best = undefined;
      stable = 0;
      return;
    }
    video.pause();
    onCandidate(best);
    hint("Kiểm tra vùng ảnh và chọn vị trí thực tế trên sơ đồ.");
    blocked = hit;
    previous = undefined;
    stable = 0;
    best = undefined;
  }
  const id = window.setInterval(tick, 245);
  return () => window.clearInterval(id);
}
