import model from "./stone-model.json" with { type: "json" };

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  score: number;
}
interface Hit extends Box {
  logit: number;
}

export function overlap(a: Box, b: Box) {
  const w = Math.max(
    0,
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
  );
  const h = Math.max(
    0,
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
  );
  return (w * h) / (a.width * a.height + b.width * b.height - w * h);
}

const weights = Float32Array.from(model.weights);
const cutoff = Math.log(model.threshold / (1 - model.threshold));

// Match the 48 × 64 windows used in scripts/vision/train.py. Ignore the outer
// pixel of a window so the neighbouring background cannot supply its edges.
function proposals(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  hits: Hit[],
) {
  const gray = new Float32Array(w * h),
    bins = new Uint8Array(w * h),
    mag = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    const k = i * 4;
    gray[i] = pixels[k] * 0.299 + pixels[k + 1] * 0.587 + pixels[k + 2] * 0.114;
  }
  for (let i = w + 1; i < gray.length - w - 1; i++) {
    const dx = gray[i + 1] - gray[i - 1],
      dy = gray[i + w] - gray[i - w];
    bins[i] = (Math.floor((Math.atan2(dy, dx) * 6) / Math.PI + 0.5) + 6) % 6;
    mag[i] = Math.sqrt(dx * dx + dy * dy);
  }
  const hist = new Float32Array(288);
  const hidden = new Float32Array(model.bias.length);
  for (let y = 0; y <= h - 64; y += 4) {
    for (let x = 0; x <= w - 48; x += 4) {
      hist.fill(0);
      for (let j = 1; j < 63; j++) {
        const row = (j >> 3) * 36;
        let i = (y + j) * w + x + 1;
        for (let k = 1; k < 47; k++, i++)
          hist[row + (k >> 3) * 6 + bins[i]] += mag[i];
      }
      hidden.set(model.bias);
      for (let cell = 0; cell < 288; cell += 6) {
        let sq = 160 * 160;
        for (let b = cell; b < cell + 6; b++) sq += hist[b] * hist[b];
        const norm = 1 / Math.sqrt(sq);
        for (let b = cell; b < cell + 6; b++) {
          const value = hist[b] * norm;
          if (!value) continue;
          const offset = b * hidden.length;
          for (let i = 0; i < hidden.length; i++)
            hidden[i] += value * weights[offset + i];
        }
      }
      let logit = model.offset;
      for (let i = 0; i < hidden.length; i++)
        logit += Math.tanh(hidden[i]) * model.output[i];
      if (logit >= cutoff) {
        hits.push({
          x: (x + 5) / w,
          y: (y + 4) / h,
          width: 38 / w,
          height: 56 / h,
          score: 1 / (1 + Math.exp(-logit)),
          logit,
        });
      }
    }
  }
}

// Select one close-up only. A cluster at adjacent sizes is more credible than
// a single high response on an isolated edge. Return normalised coordinates.
export function detectStone(
  frame: HTMLVideoElement,
  ctx: CanvasRenderingContext2D,
): Box | undefined {
  const hits: Hit[] = [];
  const aspect = frame.videoWidth / frame.videoHeight;
  for (const h of [68, 80, 92, 108, 128]) {
    const w = Math.max(48, Math.min(290, Math.round(h * aspect)));
    ctx.canvas.width = w;
    ctx.canvas.height = h;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(frame, 0, 0, w, h);
    proposals(ctx.getImageData(0, 0, w, h).data, w, h, hits);
  }
  hits.sort((a, b) => b.logit - a.logit);
  let best: Box | undefined;
  let bestRank = -Infinity;
  for (const hit of hits.slice(0, 64)) {
    const group = hits.filter((b) => overlap(hit, b) > 0.59);
    // An isolated match on leaves or a sign can score highly. Demand support
    // from neighbouring windows at more than one scale, and favour a close-up.
    if (group.length < 12 || !group.some((b) => b.height !== hit.height))
      continue;
    const rank =
      Math.min(hit.logit, 9) + 4 * Math.log(group.length) + 3 * hit.height;
    if (rank <= bestRank) continue;
    bestRank = rank;
    let x = 0,
      y = 0,
      width = 0,
      height = 0;
    for (const box of group) {
      x += box.x;
      y += box.y;
      width += box.width;
      height += box.height;
    }
    const n = group.length;
    best = {
      x: x / n,
      y: y / n,
      width: width / n,
      height: height / n,
      score: hit.score,
    };
  }
  // Small distant objects do not have enough inscription detail for this mode.
  return best && best.height >= 0.55 ? best : undefined;
}
