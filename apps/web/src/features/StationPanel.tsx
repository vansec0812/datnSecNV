import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api, post, date } from "../api";
import "./station.css";

type Point = { measuredAt: string; humidity: number; temperature: number };
type Alert = {
  id: string;
  kind: "OFFLINE" | "HUMID";
  opened_at: string;
  closed_at: string | null;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
};
interface Snapshot {
  enabled: boolean;
  simulated: boolean;
  threshold: number;
  readings: Point[];
  alerts: Alert[];
}
const names = { OFFLINE: "Mất tín hiệu", HUMID: "Độ ẩm cao" };
const number = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
function Chart({ points, limit }: { points: Point[]; limit: number }) {
  const x = (n: number) =>
    points.length === 1 ? 300 : 42 + (525 * n) / (points.length - 1);
  const y = (v: number) => 182 - v * 1.65;
  return (
    <section className="station-sheet">
      <h2>Độ ẩm qua từng lần đo</h2>
      <p className="hint">
        Tối đa 24 lần đo gần nhất. Đường đứt nét là ngưỡng thử nghiệm {limit}%.
        Khoảng cách giữa các điểm biểu thị thứ tự đo.
      </p>
      <svg
        className="chart"
        viewBox="0 0 600 212"
        role="img"
        aria-label={
          "Độ ẩm theo thứ tự đo, đơn vị phần trăm. " +
          points.map((p) => number(p.humidity)).join(", ")
        }
      >
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <text x="31" textAnchor="end" y={y(v) + 5}>
              {v}
            </text>
            <line x1="42" x2="575" y1={y(v)} y2={y(v)} stroke="#d4ddd4" />
          </g>
        ))}
        <line
          x1="42"
          x2="575"
          y1={y(limit)}
          y2={y(limit)}
          stroke="#aa4f29"
          strokeDasharray="5 5"
          strokeWidth={2}
        />
        {points.map(({ humidity, measuredAt }, i) => (
          <g key={measuredAt}>
            {i > 0 &&
              Date.parse(measuredAt) - Date.parse(points[i - 1].measuredAt) <=
                360000 && (
                <line
                  x1={x(i - 1)}
                  x2={x(i)}
                  y1={y(points[i - 1].humidity)}
                  y2={y(humidity)}
                  stroke="#366554"
                  strokeWidth="3"
                />
              )}
            <circle
              cx={x(i)}
              cy={y(humidity)}
              r="5"
              fill={humidity > limit ? "#a54220" : "#23533f"}
            >
              <title>
                {date(measuredAt)} · {number(humidity)}%
              </title>
            </circle>
          </g>
        ))}
        <text
          x={x(0)}
          y="207"
          textAnchor={points.length === 1 ? "middle" : "start"}
        >
          {date(points[0].measuredAt)}
        </text>
        {points.length > 1 && (
          <text x="570" y="207" textAnchor="end">
            {date(points[points.length - 1].measuredAt)}
          </text>
        )}
      </svg>
      <details>
        <summary>Xem bảng số đo ({points.length})</summary>
        <table>
          <thead>
            <tr>
              <th>Thời gian</th>
              <th>Độ ẩm</th>
              <th>Nhiệt độ</th>
            </tr>
          </thead>
          <tbody>
            {points
              .slice()
              .reverse()
              .map((p) => (
                <tr key={p.measuredAt}>
                  <td>{date(p.measuredAt)}</td>
                  <td>{number(p.humidity)}%</td>
                  <td>{number(p.temperature)} °C</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function StationPanel({ station }: { station: string }) {
  const base = "/iot/stations/" + station,
    cache = useQueryClient();
  const key = ["station", station];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<Snapshot>(base),
    refetchInterval: 30000,
  });
  const ack = useMutation({
    mutationFn: (id: string) => post(base + "/alerts/" + id + "/ack", {}),
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  const simulate = useMutation({
    mutationFn: (scenario: "NORMAL" | "HUMID") =>
      post("/iot/simulate", { scenario }),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  const data = q.data;
  if (q.isError)
    return (
      <div role="alert">
        Không đọc được trạm. {q.error.message}{" "}
        <button onClick={() => q.refetch()}>Thử lại</button>
      </div>
    );
  if (!data) return <p>Đang đọc số đo…</p>;
  const latest = data.readings.at(-1),
    active = data.alerts.find((a) => !a.closed_at),
    offline = active?.kind === "OFFLINE";
  return (
    <>
      <div className="station-head">
        <div>
          <strong>
            {data.simulated
              ? "Dữ liệu giả lập từ máy tính"
              : "Trạm cảm biến tại phòng lưu trữ"}{" "}
            · {station}
          </strong>
          <p className="hint">Tự làm mới mỗi 30 giây. Giờ Việt Nam.</p>
        </div>
        <button
          className="link"
          disabled={q.isFetching}
          onClick={() => q.refetch()}
        >
          <RefreshCw size={16} />
          Làm mới
        </button>
      </div>
      {!data.enabled && (
        <p className="station-sheet">
          {data.simulated
            ? "Chưa cấu hình khóa trạm thử. Chạy scripts/init-demo.ps1 và khởi động lại API."
            : "Chưa bật nhận dữ liệu từ thiết bị. Cần cảm biến, cầu nối trên máy và khóa riêng. Bạn vẫn có thể dùng mục Trạm thử."}
        </p>
      )}
      {data.enabled && data.simulated && (
        <section className="station-sheet">
          <h2>Phát số đo giả lập</h2>
          <p className="hint">
            Thử nhanh ba lần đo độ ẩm cao, sau đó ghi nhận cảnh báo và gửi số đo
            bình thường. Các lần đo được lưu ngay vào lịch sử trạm thử.
          </p>
          <div className="actions">
            <button
              disabled={simulate.isPending}
              onClick={() => simulate.mutate("HUMID")}
            >
              Phát 3 số đo ẩm cao
            </button>
            <button
              className="link"
              disabled={simulate.isPending}
              onClick={() => simulate.mutate("NORMAL")}
            >
              Gửi số đo bình thường
            </button>
          </div>
          {simulate.isPending && <p>Đang gửi số đo…</p>}
          {simulate.isError && (
            <p role="alert">Chưa thể gửi số đo. Hãy làm mới trạm và thử lại.</p>
          )}
        </section>
      )}
      {data.enabled && !data.simulated && !latest && (
        <p className="station-sheet">Trạm chưa có số đo từ thiết bị.</p>
      )}
      {latest && (
        <>
          <div className="station-latest">
            <div>
              Độ ẩm
              <strong>
                {!data.enabled || offline ? "—" : number(latest.humidity) + "%"}
              </strong>
            </div>
            <div>
              Nhiệt độ
              <strong>
                {!data.enabled || offline
                  ? "—"
                  : number(latest.temperature) + " °C"}
              </strong>
            </div>
            <div>
              Lần đo cuối<strong>{date(latest.measuredAt)}</strong>
            </div>
          </div>
          {data.enabled && (
            <div role="status" className="sensor-status" data-alert={!!active}>
              <div>
                <strong>
                  {active ? names[active.kind] : "Chưa có cảnh báo"}
                </strong>
                <p>
                  {offline
                    ? "Đã 15 phút không có số đo mới. Kiểm tra nguồn và kết nối."
                    : active
                      ? "Ba lần đo liên tiếp vượt " +
                        data.threshold +
                        "%. Kiểm tra độ ẩm tại chỗ."
                      : "Cảnh báo khi ba lần đo liên tiếp vượt " +
                        data.threshold +
                        "% hoặc khi thiếu tín hiệu 15 phút."}
                </p>
                {active &&
                  (active.acknowledged_at ? (
                    <span>
                      Đã ghi nhận bởi {active.acknowledged_by} lúc{" "}
                      {date(active.acknowledged_at)}
                    </span>
                  ) : (
                    <button
                      disabled={ack.isPending}
                      onClick={() => ack.mutate(active.id)}
                    >
                      Ghi nhận cảnh báo
                    </button>
                  ))}
              </div>
            </div>
          )}
          {ack.isError && (
            <p role="alert">
              Không thể ghi nhận. Hãy kiểm tra lại trạng thái mới nhất.
            </p>
          )}
          <Chart points={data.readings} limit={data.threshold} />
        </>
      )}
      <section className="station-sheet">
        <h2>Lịch sử cảnh báo</h2>
        {!data.alerts.length ? (
          <p>Chưa có cảnh báo được lưu.</p>
        ) : (
          <ol className="timeline">
            {data.alerts.map((a) => (
              <li key={a.id}>
                <strong>{names[a.kind]}</strong> · {date(a.opened_at)}
                <p>
                  {a.closed_at
                    ? "Kết thúc lúc " + date(a.closed_at)
                    : "Đang theo dõi"}
                </p>
                {a.acknowledged_at && (
                  <small>
                    {a.acknowledged_by} ghi nhận lúc {date(a.acknowledged_at)}
                  </small>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
      <small>
        Ngưỡng phục vụ thử nghiệm. Việc ghi nhận chỉ xác nhận đã xem cảnh báo.
        Hệ thống lưu lịch sử trên máy chủ đến khi người vận hành dọn dữ liệu.
      </small>
    </>
  );
}
