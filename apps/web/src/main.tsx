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
import { Lotus } from "./components/Lotus";
import { LogOut } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { api, ApiError, type User } from "./api";
import { Welcome } from "./welcome";
import { NewCase } from "./workspace";
import { DeskShell, collaborator } from "./components/DeskShell";
import { QueuePage } from "./features/queue/QueuePage";
import { SupportPage } from "./features/support/SupportPage";

import { CaseDetail } from "./detail";
import { Tracking } from "./tracking";
import "@fontsource/spectral/400.css";
import "@fontsource/spectral/400-italic.css";
import "@fontsource/spectral/700.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "./style.css";
import "./desk.css";
import "./home.css";
import { Official } from "./components/Official";
import { Preservation } from "./features/iot/Preservation";
import { InboxBell, InboxPage } from "./features/inbox/Inbox";
import { AdminPage } from "./features/admin/AdminPage";
import { AgentPage } from "./features/agent/AgentPage";
import { PasswordPage } from "./features/account/PasswordPage";

const Inventory = lazy(() => import("./features/inventory/Inventory"));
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
      {user && (
        <header className="mast app-head">
          <div className="container bar">
            <Link to="/" className="brand">
              <Lotus />
              Về Nhà
            </Link>
            <span className="mast-title">Không gian mô phỏng</span>
            <nav>
              <InboxBell user={user} />
              <button onClick={logout} aria-label="Đăng xuất">
                <span>{user.name}</span>
                <LogOut size={17} />
              </button>
            </nav>
          </div>
        </header>
      )}
      {notice && <p role="alert">{notice}</p>}
      {me.isPending ? (
        <main className="container">
          <p>Đang tải…</p>
        </main>
      ) : !user ? (
        <>
          {" "}
          {!(me.error instanceof ApiError && me.error.status === 401) && (
            <div role="alert">
              Chưa kết nối được máy chủ hồ sơ. Bạn vẫn có thể xem kênh tiếp
              nhận. <button onClick={() => me.refetch()}>Thử lại</button>
            </div>
          )}
          <Welcome
            onLogin={async () => {
              client.clear();
              if (window.location.pathname !== "/kiem-ke") go("/");
              await me.refetch();
            }}
          />
        </>
      ) : (
        <DeskShell user={user}>
          <Routes>
            <Route
              path="/"
              element={
                user.role === "ADMIN" ? (
                  <Navigate replace to="/quan-tri" />
                ) : collaborator(user) ? (
                  <Navigate replace to="/cong-viec" />
                ) : (
                  <QueuePage user={user} />
                )
              }
            />
            <Route
              path="/gui-tin"
              element={
                user.role === "REPORTER" ? <NewCase /> : <Navigate to="/" />
              }
            />
            <Route path="/tai-khoan" element={<PasswordPage user={user} />} />
            <Route
              path="/tro-ly"
              element={
                user.role === "OFFICER" ? (
                  <AgentPage />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/hop-viec" element={<InboxPage user={user} />} />
            <Route
              path="/quan-tri"
              element={
                user.role === "ADMIN" ? (
                  <AdminPage user={user} />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/ho-so/:id" element={<CaseDetail user={user} />} />
            <Route
              path="/theo-doi"
              element={
                user.role === "OFFICER" || user.role === "FAMILY" ? (
                  <Tracking user={user} />
                ) : (
                  <Navigate to="/" />
                )
              }
            />
            <Route
              path="/cong-viec"
              element={
                user.role !== "REPORTER" && user.role !== "ADMIN" ? (
                  <SupportPage user={user} />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/thong-bao"
              element={
                <>
                  <h1>Hướng dẫn và thông báo</h1>
                  <Official />
                </>
              }
            />
            <Route
              path="/bao-quan"
              element={
                user.role === "OFFICER" ? (
                  <Preservation user={user} />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/kiem-ke"
              element={
                user.role === "OFFICER" || user.role === "VOLUNTEER" ? (
                  <Suspense fallback={<p>Đang mở sổ kiểm kê…</p>}>
                    <Inventory user={user} />
                  </Suspense>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </DeskShell>
      )}
      <footer>
        <div className="container bar">
          <span>Về Nhà · Đồ án tốt nghiệp</span>
          <span>Không phải cổng dịch vụ công</span>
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
