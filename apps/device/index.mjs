// Trạm ảo: đóng vai cảm biến thật, gửi MQTT QoS 1 qua broker nội bộ.
import { randomUUID } from "node:crypto";
import mqtt from "mqtt";
import { Buffer } from "./buffer.mjs";

const { STATION, STATION_KEY, MQTT_URL = "mqtt://mqtt:1883", SCENARIO = "NORMAL" } = process.env;
const interval = Number(process.env.INTERVAL_SECONDS || 60) * 1000;
if (!STATION || !STATION_KEY || STATION_KEY.length < 32 || !(interval >= 5000))
  throw new Error("Cần STATION, STATION_KEY từ 32 ký tự và INTERVAL_SECONDS từ 5.");

const base = `venha/tram/${STATION}`;
const queue = new Buffer(process.env.BUFFER_FILE || `/data/${STATION}.json`);
const client = mqtt.connect(MQTT_URL, {
  clientId: STATION,
  username: STATION,
  password: STATION_KEY,
  clean: true,
  keepalive: 20,
  reconnectPeriod: 3000,
  queueQoSZero: false,
  will: { topic: `${base}/trang-thai`, payload: "OFFLINE", qos: 1, retain: true },
});
const baseTemperature = Number(process.env.BASE_TEMPERATURE || 21), hotTemperature = Number(process.env.HOT_TEMPERATURE || 34);
let n = 0;
function measure() {
  const wave = Math.sin(n++ / 6);
  const humid = SCENARIO === "HUMID", hot = SCENARIO === "HOT";
  return {
    sampleId: randomUUID(),
    measuredAt: new Date().toISOString(),
    humidity: Number(((humid ? 78 : 52) + wave * 3).toFixed(1)),
    temperature: Number(((hot ? hotTemperature : baseTemperature) + wave).toFixed(1)),
    battery: Math.max(5, 98 - Math.floor(n / 30)),
    lidOpen: false,
    water: false,
  };
}
let sending = false;
async function flush() {
  if (sending || !client.connected) return;
  sending = true;
  try {
    for (let item; client.connected && (item = queue.next()); ) {
      await client.publishAsync(`${base}/so-do`, JSON.stringify(item), { qos: 1 });
      queue.done(item.sampleId);
    }
  } catch {
    console.warn(STATION, "chưa gửi được, giữ", queue.items.length, "mẫu");
  } finally {
    sending = false;
  }
}
client.on("connect", () => {
  console.log(STATION, "đã kết nối, chờ gửi", queue.items.length, "mẫu");
  client.publish(`${base}/trang-thai`, "ONLINE", { qos: 1, retain: true });
  void flush();
});
client.on("error", (e) => console.warn(STATION, "lỗi kết nối", e.code ?? e.message));
function tick() {
  queue.add(measure());
  void flush();
}
tick();
setInterval(tick, interval);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, async () => {
    if (client.connected)
      await client.publishAsync(`${base}/trang-thai`, "OFFLINE", { qos: 1, retain: true });
    client.end(false, {}, () => process.exit(0));
  });
