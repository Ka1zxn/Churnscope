import { EmptyState } from "./loopo/EmptyState";
import { PillMeter } from "./loopo/Meters";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, FileUp } from "lucide-react";
import {
  api,
  request,
  readCSV,
  type Customer,
  type Info,
  type Explanation,
  type Prediction,
  type Scenario,
  type Shift,
} from "./api";
import { label, pct, money, Table, Stats, useJob, DownloadCSV } from "./ui";
export function Individual({
  info,
  threshold,
}: {
  info: Info;
  threshold: number;
}) {
  const [values, set] = useState<Customer>(info.sample);
  const job = useJob<Explanation>();
  const result = job.value;
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (result && window.matchMedia("(max-width: 800px)").matches)
      panel.current?.scrollIntoView({ block: "start" });
  }, [result]);
  const profile = [
    "tenure",
    "MonthlyCharges",
    "TotalCharges",
    "Contract",
    "PaperlessBilling",
    "PaymentMethod",
  ];
  const household = ["gender", "SeniorCitizen", "Partner", "Dependents"];
  const groups = [
    { title: "Account and billing", fields: profile },
    { title: "Household", fields: household },
    {
      title: "Subscribed services",
      fields: info.features.filter(
        (k) => ![...profile, ...household].includes(k),
      ),
    },
  ];
  function update(key: string, value: string) {
    job.clear();
    const next = {
      ...values,
      [key]: info.categories[key] ? value : value === "" ? null : Number(value),
    };
    if (key === "InternetService" || key === "PhoneService") {
      const none =
        key === "InternetService" ? "No internet service" : "No phone service";
      for (const [k, choices] of Object.entries(info.categories))
        if (choices.includes(none))
          next[k] =
            value === "No" ? none : values[k] === none ? "No" : values[k];
    }
    set(next);
  }
  return (
    <div className="panels single">
      <section>
        <div className="line">
          <h2>Customer profile</h2>
          <button
            disabled={job.busy}
            className="link"
            onClick={() => {
              job.clear();
              set(info.sample);
            }}
          >
            Load example
          </button>
        </div>
        <p>Editable sample inputs. Use whole months for tenure.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            job.run(() => request("explain", values));
          }}
        >
          {groups.map((group) => (
            <fieldset key={group.title} disabled={job.busy} className="fields">
              <legend>{group.title}</legend>
              {group.fields.map((k) => {
                const options = info.categories[k]?.filter((v) => {
                  if (info.categories[k].includes("No internet service"))
                    return (
                      (values.InternetService === "No") ===
                      (v === "No internet service")
                    );
                  if (k === "MultipleLines")
                    return (
                      (values.PhoneService === "No") ===
                      (v === "No phone service")
                    );
                  return true;
                });
                return (
                  <label key={k}>
                    {label(k)}
                    {options ? (
                      <select
                        value={String(values[k])}
                        onChange={(e) => update(k, e.target.value)}
                      >
                        {options.map((v) => (
                          <option value={v} key={v}>
                            {k === "SeniorCitizen"
                              ? v === "1"
                                ? "Yes"
                                : "No"
                              : v}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required={k !== "TotalCharges" || values.tenure !== 0}
                        type="number"
                        min="0"
                        step={k === "tenure" ? 1 : 0.01}
                        value={values[k] ?? ""}
                        onChange={(e) => update(k, e.target.value)}
                      />
                    )}
                  </label>
                );
              })}
            </fieldset>
          ))}
          <button disabled={job.busy}>
            Predict risk <ArrowRight />
          </button>
          {job.feedback}
        </form>
      </section>
      <section ref={panel} className="result" aria-live="polite">
        <h2>Churn risk</h2>
        {!result ? (
          <EmptyState
            title="Ready to score"
            description="Run a prediction to see churn risk and the strongest contributors for this profile."
          />
        ) : (
          <>
            <div className="line">
              <strong>{pct(result.risk)}</strong>
              <span className="badge" data-tone={result.segment}>
                {result.segment} risk
              </span>
            </div>
            <PillMeter
              label="Estimated risk"
              pills={52}
              value={result.risk * 100}
            />
            <p>
              Flagged at {pct(threshold)} or higher. Predictions are estimates.
            </p>
            <h3>Top SHAP contributions</h3>
            <p>
              Positive values raise predicted {result.unit}. Negative values
              lower it.
            </p>
            {result.factors.slice(0, 7).map((f) => (
              <div className="factor" key={f.name} data-up={f.value > 0}>
                {label(f.name)}
                <b>
                  {f.value > 0 ? "+" : ""}
                  {f.value.toFixed(3)}
                </b>
              </div>
            ))}
            <p>{result.summary.replaceAll("_", " ")}</p>
            <DownloadCSV
              rows={[
                {
                  risk: result.risk,
                  segment: result.segment,
                  flagged: result.flagged,
                },
              ]}
            />
          </>
        )}
      </section>
    </div>
  );
}
export function Batch() {
  const job = useJob<Prediction[]>();
  const [file, set] = useState<File>();
  const rows = job.value;
  const [band, pick] = useState("All");
  const shown = rows?.filter((r) => band === "All" || r.segment === band) ?? [];
  const [drag, over] = useState(false);
  function selectFile(file?: File) {
    set(file);
    pick("All");
    job.clear();
  }
  return (
    <>
      <section>
        <h2>Upload customer records</h2>
        <p>
          CSV only · up to 1,000 rows and 490 KB · keep the 19 template headers.
          Omit names and customer IDs.
        </p>
        <label
          className={"upload" + (drag ? " over" : "")}
          onDragOver={(e) => {
            e.preventDefault();
            over(true);
          }}
          onDragLeave={() => over(false)}
          onDrop={(e) => {
            e.preventDefault();
            over(false);
            if (!job.busy) selectFile(e.dataTransfer.files[0]);
          }}
        >
          <FileUp />
          <b>{file?.name || "Drop a CSV here or browse files"}</b>
          <span>
            {file
              ? Math.ceil(file.size / 1000) + " KB · Select another file"
              : "Use the CSV template for a three-record example."}
          </span>
          <input
            aria-label="Customer CSV"
            disabled={job.busy}
            type="file"
            accept=".csv"
            onChange={(e) => selectFile(e.target.files?.[0])}
          />
        </label>
        <div className="controls">
          <button
            disabled={!file || job.busy}
            onClick={() =>
              file &&
              job.run(async () =>
                request("predict-batch", { csv_text: await readCSV(file) }),
              )
            }
          >
            Score batch
          </button>
          <a className="button secondary" href={api + "/template"} download>
            <Download />
            CSV template
          </a>
        </div>
        {job.feedback}
      </section>
      {rows && (
        <section>
          <div className="line">
            <h2>
              {rows.length} predictions · {rows.filter((r) => r.flagged).length}{" "}
              flagged
            </h2>
            <div className="actions">
              <select
                aria-label="Risk segment"
                value={band}
                onChange={(e) => pick(e.target.value)}
              >
                {["All", "High", "Medium", "Low"].map((k) => (
                  <option key={k} value={k}>
                    {k === "All" ? "All segments" : k + " risk"}
                  </option>
                ))}
              </select>
              <DownloadCSV rows={rows} />
            </div>
          </div>
          <Table
            head={["Input row", "Risk", "Segment", "Flagged"]}
            rows={shown.map((r) => [
              r.record,
              pct(r.risk),
              <span className="badge" data-tone={r.segment}>
                {r.segment}
              </span>,
              r.flagged ? "Yes" : "No",
            ])}
          />
          {!shown.length && (
            <EmptyState
              title="No matching customers"
              description="Choose another risk segment to see records."
            />
          )}
          <p>Download includes all scored rows.</p>
        </section>
      )}
    </>
  );
}
export function Simulation({ threshold }: { threshold: number }) {
  const job = useJob<Scenario[]>();
  const fields: Record<string, number> = {
    lifetime_value: 600,
    contact_cost: 5,
    incentive: 30,
    success: 0.25,
    budget: 5000,
    threshold,
  };
  const row = job.value?.[0];
  return (
    <>
      <section>
        <h2>Hypothetical retention plan</h2>
        <p>
          Rank validation customers by risk. Fund both costs for each selected
          customer. Success is the assumed fraction of otherwise lost customers
          saved by outreach. Use USD and fractions from 0 to 1.
        </p>
        <form
          onChange={job.clear}
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(
              Array.from(new FormData(e.currentTarget), ([k, v]) => [
                k,
                Number(v),
              ]),
            );
            job.run(() => request("business-simulation", body));
          }}
        >
          <fieldset className="fields budget" disabled={job.busy}>
            {Object.entries(fields).map(([k, v]) => (
              <label key={k}>
                {label(k)}
                <input
                  type="number"
                  name={k}
                  required
                  min="0"
                  max={["threshold", "success"].includes(k) ? 1 : undefined}
                  step=".01"
                  defaultValue={v}
                />
              </label>
            ))}
          </fieldset>
          <button disabled={job.busy}>Compare thresholds</button>
          {job.feedback}
        </form>
      </section>
      {row && job.value && (
        <>
          <Stats
            items={[
              ["Selected", row.selected],
              ["Intervention cost", money(row.cost)],
              ["Avoided losses", money(row.avoided)],
              ["Expected net", money(row.net)],
            ]}
          />
          <section>
            <h2>Scenario comparison</h2>
            <p>
              First row uses your threshold. These estimates assume accurate
              risks and uniform treatment response. Actual savings are unknown.
            </p>
            <Table
              head={["Threshold", "Selected", "Cost", "Avoided", "Net"]}
              rows={job.value.map((r) => [
                pct(r.threshold),
                r.selected,
                money(r.cost),
                money(r.avoided),
                money(r.net),
              ])}
            />
          </section>
        </>
      )}
    </>
  );
}
export function Monitoring() {
  const job = useJob<Shift[]>();
  const [file, set] = useState<File>();
  const [tolerance, change] = useState(0.15);
  return (
    <>
      <section>
        <h2>Compare with training data</h2>
        <p>
          Run the simulation with no file to add $40 to monthly charges and
          switch sampled records to month-to-month. Alternatively, choose a
          template CSV. This is a local diagnostic.
        </p>
        <form
          className="controls"
          onChange={job.clear}
          onSubmit={(e) => {
            e.preventDefault();
            job.run(async () =>
              request("drift-report", {
                tolerance,
                csv_text: file ? await readCSV(file) : null,
              }),
            );
          }}
        >
          <label>
            Warning threshold
            <input
              type="number"
              required
              disabled={job.busy}
              value={tolerance}
              min=".01"
              max="1"
              step=".01"
              onChange={(e) => change(+e.target.value)}
            />
          </label>
          <label>
            Optional CSV
            <input
              type="file"
              disabled={job.busy}
              accept=".csv"
              onChange={(e) => set(e.target.files?.[0])}
            />
          </label>
          <button disabled={job.busy}>
            {file ? "Compare CSV" : "Simulate drift"}
          </button>
        </form>
        {job.feedback}
      </section>
      {job.value && (
        <section>
          <h2>
            {file ? "Uploaded" : "Simulated"} data ·{" "}
            {job.value.filter((r) => r.warning).length} warnings
          </h2>
          <p>
            KS measures the largest cumulative difference. TV measures
            categorical distribution change. Warnings include new categories and
            changes in missing values.
          </p>
          <Table
            head={[
              "Field",
              "Method",
              "Distance",
              "Missing before",
              "Missing now",
              "Unseen",
              "Status",
            ]}
            rows={job.value.map((r) => [
              label(r.field),
              r.method,
              r.distance.toFixed(3),
              pct(r.missing_reference),
              pct(r.missing_current),
              r.unseen.join(", ") || "—",
              <span className="badge" data-tone={r.warning ? "Medium" : "Low"}>
                {r.warning ? "Review" : "Stable"}
              </span>,
            ])}
          />
        </section>
      )}
    </>
  );
}
