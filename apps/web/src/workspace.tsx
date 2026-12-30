import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { api } from "./api";

// CSP chặn eval, nên tắt phần sinh mã của Zod.
z.config({ jitless: true });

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
      <p className="hint">
        Bản thử nghiệm chỉ nhận thông tin giả lập. Không đưa dữ liệu cá nhân,
        tài liệu mật hoặc thông tin ADN vào hồ sơ.{" "}
        <Link to="/thong-bao">Xem nơi gửi tin chính thức</Link>.
      </p>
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
