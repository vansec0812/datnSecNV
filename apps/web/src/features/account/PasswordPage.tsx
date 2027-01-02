import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { post, type User } from "../../api";

export function PasswordPage({ user }: { user: User }) {
  const cache = useQueryClient(),
    go = useNavigate(),
    [mismatch, setMismatch] = useState(false);
  const change = useMutation({
    mutationFn: (data: FormData) =>
      post("/toi/mat-khau", {
        current: data.get("current"),
        next: data.get("next"),
      }),
  });
  return (
    <>
      <h1>Tài khoản</h1>
      <section className="panel">
        <h2>{user.name}</h2>
        <p className="hint">Tên đăng nhập {user.username}</p>
        {change.isSuccess ? (
          <>
            <p role="status">
              Đã đổi mật khẩu. Mọi phiên đang mở đã hết hiệu lực.
            </p>
            <button
              onClick={() => {
                cache.clear();
                go("/");
                void cache.invalidateQueries({ queryKey: ["me"] });
                window.location.reload();
              }}
            >
              Đăng nhập lại
            </button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const same = data.get("next") === data.get("again");
              setMismatch(!same);
              if (same) change.mutate(data);
            }}
          >
            <label>
              Mật khẩu hiện tại
              <input
                name="current"
                type="password"
                required
                maxLength={200}
                autoComplete="current-password"
              />
            </label>
            <label>
              Mật khẩu mới, từ 12 ký tự
              <input
                name="next"
                type="password"
                required
                minLength={12}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <label>
              Nhập lại mật khẩu mới
              <input
                name="again"
                type="password"
                required
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <button disabled={change.isPending}>Đổi mật khẩu</button>
            {mismatch && (
              <p role="alert">Hai lần nhập mật khẩu mới khác nhau.</p>
            )}
            {change.error && <p role="alert">{change.error.message}</p>}
          </form>
        )}
      </section>
    </>
  );
}
