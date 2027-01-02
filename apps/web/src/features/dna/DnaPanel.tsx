import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, date, post, type User } from "../../api";
import { NewShipment } from "../iot/Shipments";
interface Referral {
  id: string;
  destination: string;
  recipient?: string;
  state?: string;
  progress?: string;
  last_action?: string;
  version: number;
  remains_ref?: string;
  relative_ref?: string;
  entered_by?: string;
  notice_text?: string;
  due_at?: string | null;
  due_days?: number;
  due_basis?: string;
  result_sent_at?: string | null;
}
const states: Record<string, string> = {
  DRAFT: "Đang lập phiếu",
  SENT: "Đã chuyển",
  PROCESSING: "Đang xử lý chuyên môn",
  WAITING: "Chờ bổ sung",
  INCONCLUSIVE: "Chưa đủ căn cứ",
  MATCHED: "Đã có thông báo đối khớp",
  VERIFIED: "Đã xác minh, chờ quyết định",
  ROUTING: "Chờ Sở Nội vụ nơi quản lý mộ đối chiếu",
  RECORDED: "Đã ghi nhận giấy báo tin mộ",
  REVISION: "Cần rà soát văn bản theo yêu cầu của người duyệt",
  VERIFYING: "Chờ xác minh",
  PENDING_APPROVAL: "Chờ duyệt độc lập",
  APPROVED: "Đã duyệt quyết định",
  NOTIFIED: "Đã thông báo",
  COMPLETE: "Đã xác nhận nhận tin",
  RETURNED: "Đã trả lại",
};
const names: Record<string, string> = {
  SEND: "Gửi phiếu chuyển",
  ACCEPT: "Xác nhận đơn vị đã nhận",
  RETURN: "Trả lại do chuyển nhầm",
  NEED_INFO: "Yêu cầu bổ sung",
  RESUME: "Tiếp tục xử lý",
  REMAINS: "Ghi căn cứ nguồn hài cốt",
  RELATIVE: "Ghi căn cứ nguồn thân nhân",
  RESULT_SENT: "Ghi đã gửi kết quả hài cốt để đối khớp",
  MATCH: "Ghi thông báo đối khớp của đơn vị thuộc Bộ Công an",
  GRAVE_SAME: "Đã đối chiếu · cùng nơi quản lý mộ và hồ sơ gốc",
  GRAVE_FORWARD: "Đã đối chiếu và chuyển tới Sở Nội vụ quản lý hồ sơ gốc",
  VERIFY: "Xác minh hồ sơ và đại diện với Công an cấp tỉnh",
  REVISE: "Trả văn bản để kiểm tra lại",
  NOTICE: "Ghi giấy báo tin mộ của Sở Nội vụ nơi quản lý mộ",
  CONCLUSION: "Ghi văn bản kết luận huyết thống",
  DECISION: "Ghi quyết định xác định danh tính",
  APPROVE: "Duyệt quyết định",
  NOTIFY: "Gửi nội dung đã duyệt",
  ACK: "Xác nhận đã nhận thông báo",
  CORRECT: "Ghi văn bản đính chính",
  INCONCLUSIVE: "Ghi nhận chưa đủ căn cứ",
};
function options(r: Referral, user: User): string[] {
  if (user.role === "FAMILY") return r.last_action === "NOTIFY" ? ["ACK"] : [];
  switch (r.state) {
    case "DRAFT":
      return ["SEND"];
    case "SENT":
      return ["ACCEPT", "RETURN"];
    case "PROCESSING":
      return [
        ...(!r.remains_ref ? ["REMAINS"] : []),
        ...(!r.relative_ref ? ["RELATIVE"] : []),
        ...(r.remains_ref && !r.result_sent_at ? ["RESULT_SENT"] : []),
        ...(r.remains_ref && r.relative_ref ? ["MATCH"] : []),
        "NEED_INFO",
        "INCONCLUSIVE",
      ];
    case "WAITING":
    case "INCONCLUSIVE":
      return ["RESUME"];
    case "MATCHED":
      return ["CONCLUSION", "INCONCLUSIVE"];
    case "ROUTING":
      return ["GRAVE_SAME", "GRAVE_FORWARD", "INCONCLUSIVE"];
    case "VERIFYING":
      return ["VERIFY", "INCONCLUSIVE"];
    case "VERIFIED":
      return ["DECISION"];
    case "PENDING_APPROVAL":
      return r.entered_by !== user.username ? ["APPROVE", "REVISE"] : [];
    case "APPROVED":
      return ["NOTICE", "CORRECT"];
    case "RECORDED":
      return ["NOTIFY", "CORRECT"];
    case "REVISION":
    case "NOTIFIED":
    case "COMPLETE":
      return ["CORRECT"];
    default:
      return [];
  }
}
function ReferralCard({
  r,
  user,
  base,
}: {
  r: Referral;
  user: User;
  base: string;
}) {
  const [open, setOpen] = useState(false),
    cache = useQueryClient();
  const events = useQuery({
    queryKey: ["dna", user.username, r.id, "events"],
    queryFn: () =>
      api<
        {
          occurred_at: string;
          note: string;
          document_ref?: string;
          issuer?: string;
          issued_on?: string;
          action?: string;
        }[]
      >(base + "/" + r.id + "/su-kien"),
    enabled: open,
  });
  const save = useMutation({
    mutationFn: (data: FormData) =>
      post(base + "/" + r.id + "/su-kien", {
        ...Object.fromEntries(data),
        version: r.version,
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["dna"] }),
  });
  const choices = options(r, user);
  const [selection, select] = useState("");
  const current = choices.includes(selection) ? selection : choices[0];
  const document = current === "DECISION" || current === "CORRECT";
  const simple = current === "NOTIFY" || current === "ACK";
  return (
    <article className="referral">
      <strong>{r.destination}</strong>
      <p>
        {r.state ? states[r.state] : r.progress}
        {r.recipient ? " · " + r.recipient : ""}
      </p>
      {r.due_at && (
        <p className="due" data-late={Date.parse(r.due_at) < Date.now()}>
          {Date.parse(r.due_at) < Date.now() ? "Quá hạn từ " : "Hạn xử lý "}
          {date(r.due_at)} · {r.due_days} ngày làm việc, đã trừ ngày lễ ·{" "}
          {r.due_basis}
        </p>
      )}
      <button
        className="link"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "Thu gọn lượt chuyển" : "Xem và xử lý lượt chuyển"}
      </button>
      {open && (
        <>
          <ol className="timeline">
            {events.data?.map((e, i) => (
              <li key={i}>
                <small>
                  {date(e.occurred_at)}{" "}
                  {e.document_ref && "· " + e.document_ref}{" "}
                  {e.issuer && " · " + e.issuer + " · " + e.issued_on}
                </small>
                <p>
                  {e.action && <strong>{names[e.action]} · </strong>}
                  {e.note}
                </p>
              </li>
            ))}
          </ol>
          {events.error && <p role="alert">{events.error.message}</p>}
          {user.role === "OFFICER" &&
            ["DRAFT", "SENT"].includes(r.state ?? "") && (
              <NewShipment referralId={r.id} />
            )}
          {r.state === "ROUTING" && (
            <p className="hint">
              Sở Nội vụ nơi quản lý mộ kiểm tra trong 5 ngày làm việc kể từ khi
              nhận thông báo kết quả giám định. Nếu khác nơi quản lý hồ sơ gốc,
              ghi cả căn cứ thông báo cho Sở Nội vụ đó.
            </p>
          )}
          {r.state === "APPROVED" && (
            <p className="hint">
              Ghi căn cứ giấy báo tin mộ mô phỏng và việc cập nhật hồ sơ tại nơi
              quản lý mộ. Bản demo không phát hành văn bản nhà nước.
            </p>
          )}
          {r.notice_text && (
            <p className="pre">
              <strong>Nội dung dành cho đại diện</strong>
              <br />
              {r.notice_text}
            </p>
          )}
          {!!choices.length && (
            <form
              key={r.version}
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(new FormData(e.currentTarget));
              }}
            >
              <label>
                Mốc nghiệp vụ
                <select
                  name="action"
                  value={current}
                  onChange={(e) => select(e.target.value)}
                >
                  {choices.map((k) => (
                    <option value={k} key={k}>
                      {names[k]}
                    </option>
                  ))}
                </select>
              </label>
              {!simple && (
                <div key={current}>
                  <label>
                    {document ? "Số văn bản" : "Số văn bản hoặc căn cứ và ngày"}
                    <input name="reference" required maxLength={240} />
                  </label>
                  {document && (
                    <>
                      <label>
                        Sở Nội vụ nơi quản lý hồ sơ gốc
                        <input
                          name="issuer"
                          placeholder="Tên đơn vị mô phỏng"
                          maxLength={180}
                          required
                        />
                      </label>
                      <label>
                        Ngày ban hành
                        <input type="date" name="issuedOn" required />
                      </label>
                    </>
                  )}
                  <label>
                    {document
                      ? "Nội dung đề nghị gửi đại diện"
                      : "Ghi chú nội bộ"}
                    <textarea name="note" required maxLength={2000} />
                  </label>
                </div>
              )}
              {document && (
                <small>
                  Chỉ nhập quyết định giả lập. Cán bộ khác phải duyệt nguyên văn
                  trước khi gửi.
                </small>
              )}
              <p>
                <button disabled={save.isPending}>
                  {simple ? names[current] : "Ghi nhận mốc"}
                </button>
              </p>
            </form>
          )}
          {r.state === "PENDING_APPROVAL" && r.entered_by === user.username && (
            <p>Chờ một cán bộ khác kiểm tra và duyệt văn bản.</p>
          )}
          {save.error && <p role="alert">{save.error.message}</p>}
        </>
      )}
    </article>
  );
}
export function DnaPanel({
  caseId,
  user,
  status,
}: {
  caseId: string;
  user: User;
  status: string;
}) {
  const base = "/ho-so/" + caseId + "/luot-adn",
    cache = useQueryClient(),
    officer = user.role === "OFFICER";
  const list = useQuery({
    queryKey: ["dna", user.username, caseId],
    queryFn: () => api<Referral[]>(base),
  });
  const recipients = useQuery({
    queryKey: ["representatives", caseId],
    queryFn: () => api<string[]>(base + "/dai-dien"),
    enabled: officer,
  });
  const create = useMutation({
    mutationFn: (data: FormData) => post(base, Object.fromEntries(data)),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["dna"] }),
  });
  return (
    <section className="panel">
      <h2>Theo dõi giám định ADN</h2>
      <p className="hint">
        Chỉ mô phỏng luồng văn bản. Không nhập dữ liệu di truyền.{" "}
        <a href="https://chinhphu.vn/?docid=218305&pageid=27160">
          Quyết định 51/QĐ-BCĐQG
        </a>
      </p>
      {list.isPending ? (
        <p>Đang tải…</p>
      ) : list.error ? (
        <p role="alert">{list.error.message}</p>
      ) : !list.data.length ? (
        <p>Chưa có lượt chuyển được hiển thị.</p>
      ) : (
        list.data.map((r) => (
          <ReferralCard key={r.id} r={r} user={user} base={base} />
        ))
      )}
      {officer && (
        <details>
          <summary>Lập lượt chuyển giám định</summary>
          {status !== "REVIEW" ? (
            <p>Hồ sơ cần ở trạng thái Đang rà soát.</p>
          ) : recipients.isError ? (
            <p role="alert">{recipients.error.message}</p>
          ) : recipients.data?.length ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                create.mutate(new FormData(f), { onSuccess: () => f.reset() });
              }}
            >
              <label>
                Đơn vị nhận
                <input name="destination" required maxLength={180} />
              </label>
              <label>
                Đại diện nhận thông báo
                <select name="recipient">
                  {recipients.data.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <button disabled={create.isPending}>Lập phiếu</button>
            </form>
          ) : (
            <p>Cấp quyền theo dõi cho đại diện gia đình trước khi lập phiếu.</p>
          )}
          {create.error && <p role="alert">{create.error.message}</p>}
        </details>
      )}
    </section>
  );
}
