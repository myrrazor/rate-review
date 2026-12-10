import { useRef, useState } from "react";

export function CopySummary({ text }: { text: string }) {
  const [state, setState] = useState<"ready" | "copied" | "manual">("ready");
  const field = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("manual");
      requestAnimationFrame(() => {
        field.current?.focus();
        field.current?.select();
      });
    }
  }
  return (
    <div className="copy">
      <button className="button" onClick={copy}>
        Copy summary
      </button>
      {state === "copied" && <span role="status">Copied</span>}
      {state === "manual" && (
        <label>
          Copy this text
          <textarea ref={field} readOnly value={text} />
        </label>
      )}
    </div>
  );
}
