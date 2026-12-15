// Offline fixture benchmark. The frame labels belong here, never to the scanner.
// Node 24, Chrome and the project's existing Playwright package are sufficient.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const read = (file) =>
  readFileSync(new URL("../../apps/web/" + file, import.meta.url));
const source = read("src/features/inventory/stoneDetector.ts").toString();
const weights = read("src/features/inventory/stone-model.json").toString();
const detector = stripTypeScriptTypes(source)
  .replace(/^import model.*$/m, "const model=" + weights + ";")
  .replaceAll("export ", "");
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({
    content: detector + ";window.infer=detectStone;window.iou=overlap;",
  });
  const scenes = await page.evaluate(async (base64) => {
    const video = document.createElement("video");
    video.muted = true;
    const ready = new Promise((resolve) => (video.onloadeddata = resolve));
    video.src = "data:video/webm;base64," + base64;
    await ready;
    const ctx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    const results = [];
    for (let i = 0; i < 162; i += 3) {
      const seeked = new Promise((resolve) => (video.onseeked = resolve));
      video.currentTime = (i + 0.25) / 12;
      await seeked;
      const t = performance.now();
      const box = window.infer(video, ctx);
      const ms = performance.now() - t;
      const scene = Math.floor(i / 54);
      const frame = i % 54;
      const x =
        [245, 474, 360][scene] + Math.round(13 * Math.sin(frame * 0.13));
      const h = [320, 284, 296][scene];
      const w = Math.round((264 * h) / 336);
      const y = 378 - h + Math.round(3 * Math.cos(frame * 0.16));
      const expected =
        frame >= 12
          ? {
              x: (x - Math.floor(w / 2)) / 768,
              y: y / 432,
              width: w / 768,
              height: h / 432,
            }
          : null;
      results.push({
        frame: i,
        ms,
        blank: !expected,
        detected: !!box,
        iou: box && expected ? window.iou(expected, box) : 0,
      });
    }
    return results;
  }, read("public/the-kiem-ke/bia-mo-phong.webm").toString("base64"));
  const positives = scenes.filter((s) => !s.blank);
  const blank = scenes.filter((s) => s.blank);
  const hit = positives.filter((s) => s.iou >= 0.5).length;
  const falseAlarm = blank.filter((s) => s.detected).length;
  const median = scenes.map((s) => s.ms).sort((a, b) => a - b)[
    Math.floor(scenes.length / 2)
  ];
  console.log({
    frames: scenes.length,
    positives: positives.length,
    hit,
    blank: blank.length,
    falseAlarm,
    meanIoU: positives.reduce((n, s) => n + s.iou, 0) / positives.length,
    medianMs: median,
  });
  if (hit < positives.length * 0.9 || falseAlarm > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
