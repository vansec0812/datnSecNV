import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  Navigate,
  useNavigate,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { Feather, LogOut } from "lucide-react";
import { useState } from "react";
import { api, ApiError, type User } from "./api";
import { Welcome } from "./welcome";
import { Dashboard, NewCase } from "./workspace";
import { CaseDetail } from "./detail";
import { Tracking } from "./tracking";
import "@fontsource/spectral/400.css";
import "@fontsource/spectral/400-italic.css";
import "@fontsource/spectral/700.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "./style.css";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 0 } },
});
function Portal() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<User>("/me") });
  const go = useNavigate();
  const [notice, setNotice] = useState("");
  const user = me.data;
  async function logout() {
    try {
      await api("/logout", { method: "POST" });
      client.clear();
      setNotice("");
      go("/");
      await me.refetch();
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  return (
    <>
      <header className="mast">
        <div className="container bar">
          <Link to="/" className="brand">
            <span className="mark">
              <Feather size={24} />
            </span>
            Về Nhà
          </Link>
          <span className="mast-title">Cổng thông tin liệt sĩ</span>
          {user && (
            <nav>
              <Link to="/">Hồ sơ</Link>
              {user.role !== "REPORTER" && (
                <Link to="/theo-doi">Quyền theo dõi</Link>
              )}
              <button onClick={logout} aria-label="Đăng xuất">
                <LogOut size={17} />
              </button>
            </nav>
          )}
        </div>
      </header>
      {notice && <p role="alert">{notice}</p>}
      {me.isPending ? (
        <main className="container">
          <p>Đang tải…</p>
        </main>
      ) : !user ? (
        me.error instanceof ApiError && me.error.status === 401 ? (
          <Welcome
            onLogin={async () => {
              client.clear();
              go("/");
              await me.refetch();
            }}
          />
        ) : (
          <main className="container">
            <p role="alert">Chưa kết nối được máy chủ.</p>
            <button onClick={() => me.refetch()}>Thử lại</button>
          </main>
        )
      ) : (
        <main className="container workspace">
          <Routes>
            <Route path="/" element={<Dashboard user={user} />} />
            <Route
              path="/gui-tin"
              element={
                user.role === "REPORTER" ? <NewCase /> : <Navigate to="/" />
              }
            />
            <Route path="/ho-so/:id" element={<CaseDetail user={user} />} />
            <Route
              path="/theo-doi"
              element={
                user.role !== "REPORTER" ? (
                  <Tracking user={user} />
                ) : (
                  <Navigate to="/" />
                )
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      )}
      <footer>
        <div className="container bar">
          <span>Về Nhà · Đồ án tốt nghiệp</span>
          <span>Môi trường mô phỏng</span>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <Portal />
    </BrowserRouter>
  </QueryClientProvider>,
);
