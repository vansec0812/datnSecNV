import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  FileText,
  FolderSearch,
  LockKeyhole,
  Send,
  Feather,
} from "lucide-react";
import { api } from "./api";
export function Welcome({ onLogin }: { onLogin: () => Promise<void> }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/login", {
        method: "POST",
        body: new URLSearchParams({
          username: String(values.get("username")).trim(),
          password: String(values.get("password")),
        }),
      });
      await onLogin();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">
              <span /> Kết nối thông tin liệt sĩ
            </p>
            <h1>
              Góp một manh mối,
              <br />
              <em>tìm về người thân.</em>
            </h1>
            <p className="lead">
              Gửi những lời kể, địa danh và tư liệu còn lưu giữ. Theo dõi từng
              bước tiếp nhận và phản hồi của cán bộ phụ trách.
            </p>
            <a className="button cream" href="#dang-nhap">
              Vào cổng hồ sơ <ArrowRight size={18} />
            </a>
          </div>
          <div className="archive" aria-label="Minh họa phiếu tiếp nhận mẫu">
            <div className="folder-tab">TƯ LIỆU</div>
            <div className="paper">
              <div className="paper-top">
                <Feather size={23} /> VỀ NHÀ
              </div>
              <div className="paper-rule" />
              <p className="smallcaps">Phiếu minh họa</p>
              <h2>Thông tin tìm kiếm</h2>
              <dl>
                <dt>Nguồn tư liệu</dt>
                <dd>Lời kể của đồng đội</dd>
                <dt>Trạng thái hồ sơ</dt>
                <dd>Đã tiếp nhận</dd>
              </dl>
              <div className="stamp">HỒ SƠ MẪU</div>
            </div>
          </div>
        </div>
      </section>
      <section id="dang-nhap" className="container entrance">
        <div>
          <p className="eyebrow dark">
            <span /> Cách sử dụng
          </p>
          <h2>Từ lời kể đến phản hồi</h2>
          <div className="steps">
            {[
              [
                Send,
                "Gửi thông tin",
                "Ghi lại nguồn, địa danh và lời kể của nhân chứng.",
              ],
              [
                FileText,
                "Tiếp nhận hồ sơ",
                "Cán bộ xem tư liệu và yêu cầu bổ sung khi cần.",
              ],
              [
                FolderSearch,
                "Theo dõi tiến độ",
                "Thân nhân được cấp quyền xem diễn biến hồ sơ.",
              ],
            ].map(([Icon, title, body]) => {
              const Symbol = Icon as typeof Send;
              return (
                <div className="step" key={String(title)}>
                  <i>
                    <Symbol size={19} />
                  </i>
                  <div>
                    <strong>{String(title)}</strong>
                    <p>{String(body)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <form className="panel login" onSubmit={submit}>
          <h2>
            <LockKeyhole size={22} /> Đăng nhập
          </h2>
          <label>
            Tên tài khoản
            <input name="username" autoComplete="username" required />
          </label>
          <label>
            Mật khẩu
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? "Đang đăng nhập…" : "Đăng nhập"} <ArrowRight size={16} />
          </button>
        </form>
      </section>
    </main>
  );
}
