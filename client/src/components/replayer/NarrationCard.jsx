import { memo } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Printer,
  ScanEye,
  FileX,
} from "lucide-react";
function NarrationCard({ step, total }) {
  const Icon =
    {
      push: ArrowDownToLine,
      enqueue: ArrowDownToLine,
      pop: ArrowUpFromLine,
      dequeue: ArrowUpFromLine,
      print: Printer,
      delete: FileX,
    }[step.event] || ScanEye;
  return (
    <div
      aria-live="polite"
      className={"narrate " + (step.keyMoment ? "critical" : "")}
    >
      <Icon />
      <div>
        <small>
          Step {step.step} / {total} · {step.event}
          {step.keyMoment ? " · Key moment" : ""}
        </small>
        <div>{step.note}</div>
      </div>
    </div>
  );
}

export default memo(NarrationCard);
