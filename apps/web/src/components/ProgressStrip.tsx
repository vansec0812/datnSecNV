import { Check } from "lucide-react";
import { labels } from "../api";
export function ProgressStrip({ status }: { status: string }) {
  const stages = ["SUBMITTED", "RECEIVED", "REVIEW", "ANSWERED", "CLOSED"];
  const active = stages.indexOf(status === "WAITING" ? "REVIEW" : status);
  return (
    <ol className="stage-strip" aria-label="Các bước xử lý">
      {stages.map((s, i) => (
        <li
          key={s}
          data-on={i <= active}
          aria-current={i === active ? "step" : undefined}
        >
          <i>{i < active ? <Check size={13} /> : i + 1}</i>
          {i === active && status === "WAITING" ? "Chờ bổ sung" : labels[s]}
        </li>
      ))}
    </ol>
  );
}
