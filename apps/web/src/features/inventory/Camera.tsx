import { useState, useRef, useEffect } from "react";
import { Camera as CameraIcon, Play, Square, Film } from "lucide-react";
import { post, ApiError } from "../../api";
import { scanVideo, type Capture, type Source } from "./scanner";

const options: Record<Source, string> = {
  DEMO: "Video lượt đầu",
  EXTRA: "Video quét bù",
  FILE: "Video trên máy",
  CAMERA: "Webcam",
};
const instructions = "Giữ trọn một thẻ mẫu trong khung hình khoảng một giây.";
type Props = {
  path: string;
  updated: () => void;
  busy: (value: boolean) => void;
};

export function Camera({ path, updated, busy }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [source, choose] = useState<Source>("DEMO");
  const [file, setFile] = useState<File>();
  const [active, setActive] = useState(false);
  const [hint, setHint] = useState(
    "Lượt đầu dài 16 giây. Hệ thống tự chọn ảnh từ video.",
  );
  const [count, setCount] = useState(0);
  const [warning, warn] = useState("");
  const queue = useRef<Capture[]>([]);
  const cancel = useRef<() => void>(() => {});
  const sending = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    busy(active || count > 0);
  }, [active, count, busy]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancel.current();
      busy(false);
    };
  }, [busy]);

  useEffect(() => {
    if (!count) return;
    function protect(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", protect);
    async function flush() {
      if (sending.current || !alive.current || !queue.current.length) return;
      sending.current = true;
      try {
        while (alive.current && queue.current.length) {
          await post(path + "/scan", queue.current[0]);
          queue.current.shift();
          if (alive.current) {
            setCount(queue.current.length);
            warn("");
            updated();
          }
        }
      } catch (error) {
        if (
          error instanceof ApiError &&
          [400, 401, 403, 404, 409].includes(error.status)
        ) {
          warn(error.message + " Lượt chưa gửi được giữ trong tab này.");
        } else warn("Chờ kết nối lại. Giữ trang mở để tự đồng bộ.");
      } finally {
        sending.current = false;
      }
    }
    void flush();
    const interval = window.setInterval(flush, 2200);
    window.addEventListener("online", flush);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", flush);
      window.removeEventListener("beforeunload", protect);
    };
  }, [count, path, updated]);

  function stop(message: string) {
    cancel.current();
    setActive(false);
    setHint(message);
  }

  async function start() {
    const el = video.current!;
    let disposed = false,
      stream: MediaStream | undefined,
      url: string | undefined;
    let endScan: (() => void) | undefined, timer: number | undefined;
    cancel.current = () => {
      disposed = true;
      endScan?.();
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      el.pause();
      el.srcObject = null;
      el.removeAttribute("src");
      el.load();
      if (url) URL.revokeObjectURL(url);
    };
    setActive(true);
    setHint("Đang mở nguồn hình…");
    try {
      if (source === "CAMERA") {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        el.srcObject = stream;
        stream.getVideoTracks()[0].onended = () => {
          if (!disposed) stop("Webcam đã ngắt kết nối.");
        };
      } else {
        if (source === "FILE") url = URL.createObjectURL(file!);
        el.src =
          url ??
          "/the-kiem-ke/" +
            (source === "DEMO" ? "luot-dau" : "quet-bu") +
            ".webm";
      }
      await el.play();
      if (disposed) return;
      setHint(instructions);
      const ping = () => {
        void post(path + "/ping", {}).catch(() => {});
      };
      ping();
      timer = window.setInterval(ping, 4500);
      endScan = scanVideo(
        el,
        source,
        (item) => {
          queue.current.push(item);
          setCount(queue.current.length);
        },
        setHint,
      );
    } catch {
      if (!disposed)
        stop(
          source === "CAMERA"
            ? "Không mở được webcam. Kiểm tra quyền camera hoặc dùng video mẫu."
            : "Không phát được video. Hãy thử WebM hoặc MP4 khác.",
        );
    }
  }
  return (
    <section className="inv-source">
      <div className="inv-controls">
        <select
          disabled={active}
          value={source}
          aria-label="Nguồn hình"
          onChange={(e) => {
            const value = e.target.value as Source;
            choose(value);
            setHint(
              value === "CAMERA"
                ? "Chỉ bật webcam khi bạn bấm bắt đầu. Không sử dụng micro."
                : value === "FILE"
                  ? instructions
                  : value === "EXTRA"
                    ? "Quét bù hai vị trí A03 và A06."
                    : "Lượt đầu dài 16 giây. Hệ thống tự chọn ảnh từ video.",
            );
          }}
        >
          {Object.entries(options).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
        {active ? (
          <button
            onClick={() => stop("Đã dừng quét. Kết quả đã gửi vẫn được giữ.")}
          >
            <Square size={16} /> Dừng
          </button>
        ) : (
          <button
            className="inv-primary"
            disabled={source === "FILE" && !file}
            onClick={start}
          >
            {source === "CAMERA" ? (
              <CameraIcon size={17} />
            ) : (
              <Play size={16} />
            )}{" "}
            Bắt đầu quét
          </button>
        )}
      </div>
      {source === "FILE" && (
        <input
          aria-label="Chọn video chứa thẻ mẫu"
          type="file"
          disabled={active}
          accept="video/*"
          onChange={(e) => setFile(e.target.files?.[0])}
        />
      )}
      <div className="inv-view">
        <video
          ref={video}
          muted
          playsInline
          onEnded={() =>
            stop("Đã hết video. Kiểm tra sơ đồ và quét bù nếu cần.")
          }
          onError={() => {
            if (active && video.current?.getAttribute("src"))
              stop("Tệp không đọc được. Chọn một video khác.");
          }}
        />
        {!active && (
          <div className="inv-slate">
            {source === "CAMERA" ? (
              <CameraIcon size={34} />
            ) : (
              <Film size={32} />
            )}
            <strong>{options[source]}</strong>
            <span>
              {source === "CAMERA" || source === "FILE"
                ? "Dùng thẻ mô phỏng của Về Nhà"
                : "Khu A · " + (source === "DEMO" ? "16 giây" : "5 giây")}
            </span>
          </div>
        )}
      </div>
      <p role="status">{hint}</p>
      {count > 0 && <p>Chờ gửi {count} lượt. Đừng đóng trang.</p>}
      {warning && <p role="alert">{warning}</p>}
      <details>
        <summary>Cách dùng webcam và thẻ mẫu</summary>
        <p>
          Mở thẻ trên điện thoại hoặc in trên giấy. Để thẻ thẳng, QR bên trái và
          mã chữ bên phải. Đưa từng thẻ gần camera rồi rút ra trước khi đổi thẻ.
          Video tự chọn cũng cần có các thẻ này.
        </p>
        <div className="inv-links">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <a
              target="_blank"
              rel="noreferrer"
              key={i}
              href={"/the-kiem-ke/A0" + i + ".png"}
            >
              A0{i}
            </a>
          ))}
        </div>
        <p>
          Chỉ dùng thẻ giả lập. Máy chủ lưu vùng chữ cạnh QR để kiểm tra. Video
          ở lại trên máy.
        </p>
      </details>
    </section>
  );
}
