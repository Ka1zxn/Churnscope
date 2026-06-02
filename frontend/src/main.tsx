import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Download, RefreshCcw } from "lucide-react";
import { request, api, type Data, type Metrics, type Info } from "./api";
import { Shell, current } from "./Shell";
import { Overview, Models } from "./Analytics";
import { Individual, Batch, Simulation, Monitoring } from "./Workflows";
import "./style.css";

function App() {
  const [page, setPage] = useState(current);
  const [state, set] = useState<{
    analytics?: Data;
    metrics?: Metrics;
    info?: Info;
    error?: string;
  }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const change = () => setPage(current());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      request<Data>("analytics"),
      request<Metrics>("metrics"),
      request<Info>("model-info"),
    ]).then(([a, m, i]) => {
      if (!alive) return;
      const failure = [a, m, i].find((x) => x.status === "rejected");
      set({
        analytics: a.status === "fulfilled" ? a.value : undefined,
        metrics: m.status === "fulfilled" ? m.value : undefined,
        info: i.status === "fulfilled" ? i.value : undefined,
        error: failure?.reason?.message,
      });
    });
    return () => {
      alive = false;
    };
  }, [attempt]);
  const { analytics, metrics, info, error } = state || {};
  const screens = [
    analytics && <Overview data={analytics} metrics={metrics} />,
    info && metrics && <Individual info={info} threshold={metrics.threshold} />,
    info && <Batch />,
    metrics && <Simulation threshold={metrics.threshold} />,
    info && <Monitoring />,
    info && metrics && <Models m={metrics} info={info} />,
  ];
  return (
    <Shell index={page} info={info} loading={!state}>
      {!state ? (
        <section role="status" className="loading">
          Loading workspace…
        </section>
      ) : (
        <>
          {error && (
            <section className="notice">
              <h2>Some data is unavailable</h2>
              <p role="alert">{error}</p>
              <div className="actions">
                <button
                  onClick={() => {
                    set(undefined);
                    retry(attempt + 1);
                  }}
                >
                  <RefreshCcw />
                  Retry
                </button>
                <a
                  href={api + "/template"}
                  className="button secondary"
                  download
                >
                  <Download />
                  CSV template
                </a>
              </div>
              {!screens[page] && (
                <p>
                  Prepare a CSV with the template while the model is offline.
                  Omit names, customer IDs and churn labels. The template needs
                  a running API.
                </p>
              )}
            </section>
          )}
          {screens[page]}
        </>
      )}
    </Shell>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
