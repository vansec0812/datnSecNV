import jsQR from "jsqr";

export type Source = "DEMO" | "EXTRA" | "CAMERA" | "FILE";
export interface Capture {
  id: string;
  position: string;
  sharpness: number;
  jpeg: string;
  source: Source;
  detection?: "HOG_MLP_V1";
  score?: number;
}

function context(width: number, height: number) {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  return node.getContext("2d", { willReadFrequently: true })!;
}

// Mean squared gradient inside the printed label, excluding its border.
function sharpness(ctx: CanvasRenderingContext2D) {
  const data = ctx.getImageData(0, 0, 288, 136).data;
  let sum = 0;
  for (let y = 12; y < 124; y++) {
    for (let x = 12; x < 276; x++) {
      const i = (y * 288 + x) * 4 + 1;
      sum +=
        (data[i + 4] - data[i - 4]) ** 2 +
        (data[i + 1152] - data[i - 1152]) ** 2;
    }
  }
  return Math.round(sum / (112 * 264));
}

export function scanVideo(
  video: HTMLVideoElement,
  source: Source,
  onScan: (event: Capture) => void,
  hint: (text: string) => void,
) {
  const width = 768,
    height = Math.max(
      1,
      Math.round((video.videoHeight * width) / video.videoWidth),
    );
  const frame = context(width, height),
    crop = context(288, 136);
  let best: Capture | undefined;
  let stable = 0,
    misses = 0,
    lastTime = -1;
  function tick() {
    if (video.readyState < 2 || video.paused || lastTime === video.currentTime)
      return;
    lastTime = video.currentTime;
    frame.drawImage(video, 0, 0, width, height);
    const qr = jsQR(
      frame.getImageData(0, 0, width, height).data,
      width,
      height,
      { inversionAttempts: "dontInvert" },
    );
    const position = qr?.data.match(/^VN-DEMO:(A0[1-6])$/)?.[1];
    if (!qr || !position) {
      if (++misses >= 3) {
        best = undefined;
        stable = 0;
        hint("Đưa trọn một thẻ mẫu vào khung hình.");
      }
      return;
    }
    misses = 0;
    // Transform the QR's 168 × 168 square to the coordinate system of the printed card.
    const {
      topLeftCorner: o,
      topRightCorner: r,
      bottomLeftCorner: b,
    } = qr.location;
    const transform = new DOMMatrix([
      (r.x - o.x) / 168,
      (r.y - o.y) / 168,
      (b.x - o.x) / 168,
      (b.y - o.y) / 168,
      o.x,
      o.y,
    ]);
    const corners = [
      [210, 16],
      [498, 16],
      [210, 152],
      [498, 152],
    ].map(([x, y]) => transform.transformPoint({ x, y }));
    if (
      Math.hypot(r.x - o.x, r.y - o.y) < 68 ||
      corners.some(({ x, y }) => x < 0 || y < 0 || x > width || y > height)
    ) {
      hint("Giữ thẻ gần hơn và để cả phần chữ trong khung.");
      best = undefined;
      stable = 0;
      return;
    }
    crop.setTransform(
      new DOMMatrix().translate(-210, -16).multiply(transform.inverse()),
    );
    crop.drawImage(frame.canvas, 0, 0);
    const score = sharpness(crop);
    if (best?.position !== position) {
      stable = 0;
      best = undefined;
    }
    // A clear view after a blurry capture is a new attempt, even if the QR stayed in view.
    if (stable >= 3 && best && best.sharpness < 80 && score >= 80) {
      best = undefined;
      stable = 0;
    }
    if (stable >= 3) return;
    if (!best || score > best.sharpness)
      best = {
        id: crypto.randomUUID(),
        source,
        position,
        sharpness: score,
        jpeg: crop.canvas.toDataURL("image/jpeg", 0.89).split(",")[1],
      };
    stable++;
    if (stable === 3) {
      onScan(best);
      hint(
        position +
          (best.sharpness < 80
            ? " · Chữ bị mờ, cần quét lại."
            : " · Đã lấy ảnh. Chuyển sang thẻ tiếp theo."),
      );
    } else hint(position + " · Giữ thẻ ổn định…");
  }
  const timer = window.setInterval(tick, 190);
  return () => window.clearInterval(timer);
}
