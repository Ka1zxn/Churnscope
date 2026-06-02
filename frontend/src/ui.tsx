import { useState, type ReactNode } from "react";
import { AlertCircle, Download } from "lucide-react";
export const pct = (n: number) => (100 * n).toFixed(1) + "%";
export const num = (n: number) => n.toLocaleString("en-US");
export const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
export const label = (k: string) =>
  k
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (s) => s.toUpperCase());
export function useJob<T>() {
  const [value, set] = useState<T>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  function clear() {
    set(undefined);
    warn("");
  }
  async function run(work: () => Promise<T>) {
    clear();
    wait(true);
    try {
      set(await work());
    } catch (e) {
      warn(e instanceof Error ? e.message : "Request failed");
    } finally {
      wait(false);
    }
  }
  return {
    value,
    busy,
    run,
    clear,
    feedback: error ? (
      <p role="alert">
        <AlertCircle size={17} />
        {error}
      </p>
    ) : busy ? (
      <p role="status">Processing…</p>
    ) : null,
  };
}
export function Stats({ items }: { items: [string, ReactNode, ReactNode?][] }) {
  return (
    <div className="stats">
      {items.map(([name, value, detail]) => (
        <section key={name}>
          <div className="flex items-center justify-between">
            {name}
            {detail}
          </div>
          <strong>{value}</strong>
        </section>
      ))}
    </div>
  );
}
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j} data-column={head[j]}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function DownloadCSV({ rows }: { rows: object[] }) {
  return (
    <a
      className="button secondary"
      download="predictions.csv"
      href={
        "data:text/csv;charset=utf-8," +
        encodeURIComponent(
          [
            Object.keys(rows[0]).join(","),
            ...rows.map((r) => Object.values(r).join(",")),
          ].join("\n"),
        )
      }
    >
      <Download />
      Download predictions
    </a>
  );
}
