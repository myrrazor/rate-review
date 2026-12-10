import { useEffect, useRef, useState } from "react";
import { type Dataset, limits } from "./analysis.ts";
import { checkSourceCounts } from "./checkSourceCounts.ts";
export function SourceCheck({ data }: { data: Dataset }) {
  const [message, setMessage] = useState(""),
    request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  async function choose(file: File | undefined) {
    if (!file) return;
    const id = ++request.current;
    setMessage("Checking counts…");
    try {
      if (file.size > limits.bytes)
        throw new Error("Choose a CSV of 1 MiB or less.");
      const rows = checkSourceCounts(data, await file.text());
      if (id === request.current)
        setMessage("All " + rows + " grouped rows match " + file.name + ".");
    } catch (error) {
      if (id === request.current)
        setMessage("Counts could not be verified. " + (error as Error).message);
    }
  }
  return (
    <div className="source-check">
      <label className="file-label">
        Check the counts against a source CSV
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => void choose(e.target.files?.[0])}
        />
      </label>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
