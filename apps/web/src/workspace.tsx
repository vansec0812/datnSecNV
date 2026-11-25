import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Plus, Search, FolderOpen, ArrowRight } from "lucide-react";
import { api, date, labels, type User, type CaseRow } from "./api";

export function Dashboard({ user }: { user: User }) {
  const list = useQuery({
    queryKey: ["cases", user.username],
    queryFn: () => api<CaseRow[]>("/ho-so"),
  });
  const [term, setTerm] = useState("");
  const rows = (list.data ?? []).filter((r) =>
    (r.title + " " + r.code + " " + r.location)
      .toLocaleLowerCase("vi")
      .includes(term.trim().toLocaleLowerCase("vi")),
  );
  return (
    <>
      <p className="eyebrow dark">
        <span />
        {user.name}
      </p>
      <div className="section-head">
        <h1>{user.role === "OFFICER" ? "Bàn tiếp nhận" : "Hồ sơ của tôi"}</h1>
        {user.role === "REPORTER" && (
          <Link className="button" to="/gui-tin">
            <Plus size={18} /> Gửi thông tin
          </Link>
        )}
        {user.role === "FAMILY" && (
          <Link className="button" to="/theo-doi">
            Xin quyền theo dõi
          </Link>
        )}
      </div>
      <div className="panel">
        <label className="lookup">
          <Search size={18} />
          <input
            aria-label="Tìm hồ sơ"
            placeholder="Tìm theo mã, tiêu đề hoặc địa danh"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
        {list.isError ? (
          <p role="alert">{list.error.message}</p>
        ) : list.isPending ? (
          <p>Đang tải hồ sơ…</p>
        ) : rows.length ? (
          rows.map((r) => (
            <Link className="case-row" key={r.id} to={"/ho-so/" + r.id}>
              <div>
                <small>
                  {r.code} · {date(r.created_at)}
                </small>
                <h3>{r.title}</h3>
                <span>{r.location}</span>
              </div>
              <span className="pill">{labels[r.status]}</span>
              <ArrowRight size={18} />
            </Link>
          ))
        ) : (
          <div className="empty">
            <FolderOpen />
            <h3>{term ? "Không tìm thấy hồ sơ" : "Chưa có hồ sơ"}</h3>
            <p>
              {term
                ? "Hãy thử một từ khóa khác."
                : user.role === "FAMILY"
                  ? "Các hồ sơ đã được cấp quyền sẽ xuất hiện tại đây."
                  : user.role === "REPORTER"
                    ? "Chọn Gửi thông tin để ghi nhận đầu mối đầu tiên."
                    : "Khi người dân gửi tin, hồ sơ sẽ xuất hiện ở đây."}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
const schema = z.object({
  title: z.string().trim().min(1).max(140),
  location: z.string().trim().min(1).max(250),
  source: z.string().trim().min(1).max(400),
  story: z.string().trim().min(1).max(6000),
});
type Input = z.infer<typeof schema>;
export function NewCase() {
  const { register, handleSubmit } = useForm<Input>();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const go = useNavigate(),
    cache = useQueryClient();
  const submit = useMutation({
    mutationFn: async (values: Input) => {
      const parsed = schema.safeParse(values);
      if (!parsed.success)
        throw new Error("Vui lòng điền đủ các trường và kiểm tra độ dài.");
      return api<{ id: string }>("/ho-so", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify(parsed.data),
      });
    },
    onSuccess: async (data) => {
      await cache.invalidateQueries({ queryKey: ["cases"] });
      go("/ho-so/" + data.id);
    },
  });
  return (
    <>
      <Link to="/">← Danh sách hồ sơ</Link>
      <h1>Gửi thông tin</h1>
      <form
        className="panel form"
        onSubmit={handleSubmit((v) => submit.mutate(v))}
        onChange={() => setKey(crypto.randomUUID())}
      >
        <label>
          Tiêu đề
          <input
            required
            maxLength={140}
            {...register("title")}
            placeholder="Ví dụ: Lời kể về nơi an táng đồng đội"
          />
        </label>
        <label>
          Địa danh
          <input
            required
            maxLength={250}
            {...register("location")}
            placeholder="Ghi địa danh nhớ được hoặc Chưa rõ"
          />
        </label>
        <label>
          Nguồn thông tin
          <input
            required
            maxLength={400}
            {...register("source")}
            placeholder="Ví dụ: Nhật ký hoặc lời kể trực tiếp"
          />
        </label>
        <label>
          Nội dung lời kể
          <textarea required rows={5} maxLength={6000} {...register("story")} />
        </label>
        <p className="hint">
          Sau khi nhận mã hồ sơ, bạn có thể đính kèm ảnh hoặc tài liệu.
        </p>
        {submit.error && <p role="alert">{submit.error.message}</p>}
        <button disabled={submit.isPending}>
          Gửi hồ sơ <ArrowRight size={16} />
        </button>
      </form>
    </>
  );
}
