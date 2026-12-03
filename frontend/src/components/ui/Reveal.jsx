import { useState } from "react";
import { cx } from "./cx";

export default function Reveal({ text, tone, className, children }) {
  const [kept, setKept] = useState({ text, tone });
  if (text && (text !== kept.text || tone !== kept.tone)) {
    setKept({ text, tone });
  }
  const open = Boolean(text);

  return (
    <div
      className={cx(
        "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className
      )}
    >
      <div key={open ? "open" : "closed"} className="overflow-hidden" aria-hidden={open ? undefined : true}>
        {kept.text ? children({ text: kept.text, tone: kept.tone, open }) : null}
      </div>
    </div>
  );
}
