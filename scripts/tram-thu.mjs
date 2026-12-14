// Cầu nối thử nghiệm trên máy cá nhân. Tuyệt đối không gửi khóa ra ngoài máy.
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { randomUUID } from "node:crypto";
loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
const key = process.env.IOT_LAB_KEY;
const port = Number(process.env.WEB_PORT || 8080);
if (
  !key ||
  key.length < 32 ||
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
)
  throw new Error("Kiểm tra WEB_PORT và chạy scripts/init-demo.ps1 trước.");
const humid = process.argv.includes("--humid");
const once = process.argv.includes("--once");
let n = 0;
do {
  const data = {
    sampleId: randomUUID(),
    measuredAt: new Date().toISOString(),
    humidity: (humid ? 70 : 49) + [1, 3, 4, 6, 2][n % 5],
    temperature: 23 + ((n * 3) % 7) / 10,
  };
  const payload = JSON.stringify(data);
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    let response;
    try {
      response = await fetch("http://127.0.0.1:" + port + "/api/iot/readings", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: {
          "Content-Type": "application/json",
          "X-Station-Id": "lab-01",
          "X-Station-Key": key,
        },
        body: payload,
      });
    } catch {
      console.warn("Không kết nối được trạm thử.");
    }
    if (response?.ok) {
      ok = true;
      break;
    }
    if (response && response.status < 500)
      throw new Error("Máy chủ từ chối bản tin. Mã " + response.status);
    if (attempt < 2) await wait(2000);
  }
  if (!ok) throw new Error("Không gửi được bản tin sau ba lần thử.");
  console.log(
    "lab-01",
    data.measuredAt,
    data.temperature + " °C",
    data.humidity + "%",
  );
  if (!once) await wait(300000);
  n++;
} while (!once);
