import { useState } from "react";
import { StationPanel } from "./StationPanel";
import {
  Droplets,
  Thermometer,
  Radio,
  RadioTower,
  BellRing,
  CheckCircle2,
} from "lucide-react";
const scenarios = [
  {
    name: "Ổn định",
    samples: [50, 51, 52, 51, 52, 54, 53, 52, 51, 52, 52, 53],
    temperature: 23.2,
  },
  {
    name: "Độ ẩm tăng",
    samples: [50, 51, 52, 54, 53, 55, 59, 62, 67, 71, 74, 78],
    temperature: 26.8,
  },
  {
    name: "Mất tín hiệu",
    samples: [51, 52, 53, 53, 55, 54, 54, 53, 52],
    temperature: null,
  },
];
export function Preservation() {
  const [mode, setMode] = useState("sandbox");
  return (
    <div className="preserve">
      <h1>Bảo quản tư liệu</h1>
      <nav className="station-nav" aria-label="Nguồn số đo">
        {[
          ["sandbox", "Thử kịch bản"],
          ["lab-01", "Trạm thử"],
          ["archive-01", "Thiết bị"],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            onClick={() => setMode(id)}
            aria-pressed={mode === id}
          >
            {label}
          </button>
        ))}
      </nav>
      {mode === "sandbox" ? (
        <Sandbox />
      ) : (
        <StationPanel key={mode} station={mode} />
      )}
    </div>
  );
}
function Sandbox() {
  const [scenario, choose] = useState(0),
    [threshold, setThreshold] = useState(65),
    [confirmed, setConfirmed] = useState(false);
  const { samples, temperature } = scenarios[scenario];
  const offline = temperature === null;
  const humid = !offline && samples.slice(-3).every((v) => v > threshold);
  const alert = humid || offline;
  const y = (v: number) => 180 - (v - 40) * 3;
  const points = samples.map((v, i) => [i * 50 + 24, y(v)].join(",")).join(" ");
  return (
    <div>
      <p className="hint">
        Số đo mẫu để thử quy tắc cảnh báo. Thao tác ở đây chỉ có hiệu lực trên
        màn hình này.
      </p>
      <div className="switch" aria-label="Chọn kịch bản">
        {scenarios.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={i === scenario}
            onClick={() => {
              choose(i);
              setConfirmed(false);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <section className="readings">
        <div>
          <Droplets />
          Độ ẩm hiện tại<strong>{offline ? "—" : samples.at(-1) + "%"}</strong>
        </div>
        <div>
          <Thermometer />
          Nhiệt độ
          <strong>
            {offline ? "—" : temperature.toLocaleString("vi-VN") + " °C"}
          </strong>
        </div>
        <div>
          <Radio />
          Cảm biến<strong>{offline ? "Mất kết nối" : "Trực tuyến"}</strong>
        </div>
      </section>
      <div className="sensor-status" role="status" data-alert={alert}>
        {alert ? <BellRing /> : <CheckCircle2 />}
        <div>
          <strong>
            {offline
              ? "Thiếu 3 lần đo gần nhất"
              : humid
                ? "Độ ẩm vượt ngưỡng 3 lần liên tiếp"
                : "Chưa có cảnh báo"}
          </strong>
          {alert && (
            <p>
              {offline
                ? "Kiểm tra nguồn và kết nối của trạm. Không suy đoán số đo còn thiếu."
                : "Đề nghị kiểm tra phòng lưu giữ và đối chiếu với thiết bị đo độc lập."}
            </p>
          )}
          {alert &&
            (confirmed ? (
              <b>Đã ghi nhận để kiểm tra trong phiên mô phỏng.</b>
            ) : (
              <button onClick={() => setConfirmed(true)}>
                Ghi nhận cảnh báo
              </button>
            ))}
        </div>
      </div>
      <section className="panel">
        <h2>
          <RadioTower size={24} /> Độ ẩm theo thời gian
        </h2>
        <p className="hint">
          Mỗi 5 phút một lần đo. Đường đứt nét biểu thị ngưỡng cảnh báo.
        </p>
        <svg
          className="chart"
          viewBox="0 0 600 202"
          role="img"
          aria-label={"Độ ẩm phần trăm theo thứ tự đo: " + samples.join(", ")}
        >
          {[50, 60, 70, 80, 90].map((v) => (
            <line
              key={v}
              x1={12}
              x2={590}
              y1={y(v)}
              y2={y(v)}
              stroke="#e0e6db"
            />
          ))}
          <line
            x1="12"
            x2="590"
            y1={y(threshold)}
            y2={y(threshold)}
            stroke="#b05e2c"
            strokeDasharray="6 4"
            strokeWidth="2"
          />
          <polyline
            points={points}
            fill="none"
            stroke="#39705b"
            strokeWidth={3}
          />
          {samples.map((v, i) => (
            <g key={i}>
              <circle
                cx={24 + 50 * i}
                cy={y(v)}
                r={5}
                fill={v > threshold ? "#b05e2c" : "#1e5843"}
              />
              <text textAnchor="middle" x={24 + 50 * i} y={y(v) - 12}>
                {v}
              </text>
            </g>
          ))}
          {["08:00", "08:15", "08:30", "08:45", "08:55"].map((t, i) => (
            <text
              key={t}
              x={[24, 174, 324, 474, 574][i]}
              y={194}
              textAnchor="middle"
            >
              {t}
            </text>
          ))}
        </svg>
        <label>
          Ngưỡng giả lập · {threshold}%
          <input
            type="range"
            min="55"
            max="80"
            value={threshold}
            onChange={(e) => {
              setThreshold(Number(e.target.value));
              setConfirmed(false);
            }}
          />
        </label>
        <small>
          Ngưỡng phục vụ trình diễn. Cần chuyên gia lưu trữ thẩm định trước khi
          sử dụng thực tế. Hệ thống chỉ đề nghị kiểm tra, không tự điều khiển
          thiết bị hay thay đổi hồ sơ.
        </small>
      </section>
    </div>
  );
}
