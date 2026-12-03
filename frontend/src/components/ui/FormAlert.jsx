import { CircleAlert } from "lucide-react";
import Reveal from "./Reveal";

export default function FormAlert({ message, className = "pb-5" }) {
  return (
    <Reveal text={message}>
      {({ text, open }) => (
        <div className={className}>
          <div
            role={open ? "alert" : undefined}
            className="flex items-start gap-2.5 rounded-md border border-danger/50 bg-danger/10 px-3.5 py-3 text-sm leading-5 text-ink"
          >
            <CircleAlert size={18} className="mt-px shrink-0 text-danger" aria-hidden="true" />
            <p>{text}</p>
          </div>
        </div>
      )}
    </Reveal>
  );
}
