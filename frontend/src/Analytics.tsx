import { useState } from "react";
import {
  Users,
  UserMinus,
  Wallet,
  Clock3,
  ArrowUpRight,
  Info as InfoIcon,
} from "lucide-react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Stats, Table, num, pct, money, label } from "./ui";
import { PillMeter, HatchTrackList, series } from "./loopo/Meters";
import { RankedList } from "./loopo/RankedList";
import type { Data, Metrics, Info, Group } from "./api";

function Tenure({ data: d }: { data: Data }) {
  const [measure, change] = useState("rate");
  const rate = measure === "rate";
  const rows = d.segments.tenure.map((r) => ({
    ...r,
    score: rate ? +(100 * r.rate).toFixed(1) : r.churned,
  }));
  const overall = (100 * d.churned) / d.customers;
  return (
    <section className="trend">
      <div className="line">
        <h2>Churn by tenure</h2>
        <select
          aria-label="Chart measure"
          value={measure}
          onChange={(e) => change(e.target.value)}
        >
          <option value="rate">Churn rate</option>
          <option value="churned">Churn count</option>
        </select>
      </div>
      <div className="key">
        <span>
          <i />
          {rate ? "Churn rate" : "Churned customers"}
        </span>
        {rate && (
          <span>
            <i className="dash" />
            Overall · {pct(overall / 100)}
          </span>
        )}
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={rows}
            margin={{ top: 12, right: 19, bottom: 3, left: -13 }}
          >
            <defs>
              <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={series[0]} stopOpacity={0.23} />
                <stop offset="100%" stopColor={series[0]} stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--fu-grid)"
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              interval="preserveStartEnd"
              minTickGap={10}
              padding={{ left: 5, right: 4 }}
            />
            <YAxis
              unit={rate ? "%" : ""}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              tickCount={5}
            />
            {rate && (
              <ReferenceLine
                y={overall}
                stroke="var(--fu-muted)"
                strokeDasharray="5 4"
              />
            )}
            <Tooltip
              cursor={{ stroke: "var(--fu-axis)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as Group | undefined;
                return active && row ? (
                  <div className="tip">
                    <b>{row.label} months</b>
                    <p>
                      {num(row.churned)} of {num(row.customers)} churned
                    </p>
                    <b>{pct(row.rate)} churn rate</b>
                  </div>
                ) : null;
              }}
            />
            <Area
              name={rate ? "Churn rate" : "Churned customers"}
              dataKey="score"
              unit={rate ? "%" : ""}
              stroke={series[0]}
              strokeWidth={2.4}
              type="monotone"
              fill="url(#fade)"
              dot={{ r: 3, fill: "white", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="axis">Tenure in months</div>
    </section>
  );
}

function Mix({ data: d }: { data: Data }) {
  const [field, select] = useState("Contract");
  const [scope, set] = useState("All");
  const churn = scope === "Churned";
  const total = churn ? d.churned : d.customers;
  return (
    <section className="mix">
      <div className="line">
        <h2>Customer mix</h2>
        <select
          aria-label="Mix breakdown"
          value={field}
          onChange={(e) => select(e.target.value)}
        >
          {["Contract", "InternetService", "PaymentMethod"].map((k) => (
            <option key={k} value={k}>
              {label(k)}
            </option>
          ))}
        </select>
      </div>
      <div className="line">
        <strong>{num(total)}</strong>
        <div className="toggle" role="group" aria-label="Customer population">
          {["All", "Churned"].map((s) => (
            <button key={s} aria-pressed={scope === s} onClick={() => set(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <HatchTrackList
        className="tracks"
        rows={d.segments[field].map((g) => {
          const n = churn ? g.churned : g.customers;
          return {
            label: g.label,
            meta: num(n),
            value: +((100 * n) / total).toFixed(1),
          };
        })}
      />
    </section>
  );
}

export function Overview({
  data: d,
  metrics,
}: {
  data: Data;
  metrics?: Metrics;
}) {
  const [key, choose] = useState("InternetService");
  const retained = d.customers - d.churned;
  const stats = [
    {
      title: "Total customers",
      value: num(d.customers),
      Icon: Users,
      share: retained / d.customers,
      note: num(retained) + " retained · " + pct(retained / d.customers),
      description: "Retained share of all customers",
    },
    {
      title: "Churn rate",
      value: pct(d.churned / d.customers),
      Icon: UserMinus,
      share: d.churned / d.customers,
      note: num(d.churned) + " churned",
      description: "Churned share of all customers",
    },
    {
      title: "Avg. monthly charge",
      value: money(d.monthly),
      Icon: Wallet,
      share: d.monthly / d.numeric.MonthlyCharges.max,
      note: money(d.numeric.MonthlyCharges.max) + " maximum",
      description: "Mean charge relative to the highest charge",
    },
    {
      title: "Avg. tenure",
      value: d.numeric.tenure.mean.toFixed(1) + " mo",
      Icon: Clock3,
      share: d.numeric.tenure.mean / d.numeric.tenure.max,
      note: d.numeric.tenure.max + " months maximum",
      description: "Mean tenure relative to the longest tenure",
    },
  ];
  return (
    <>
      <div className="stats snapshot">
        {stats.map(({ title, value, Icon, share, note, description }, i) => (
          <section key={title}>
            <div className="stat-heading">
              <Icon />
              {title}
              <span className="hint" tabIndex={0} aria-label={description}>
                <InfoIcon />
                <span role="tooltip">{description}</span>
              </span>
            </div>
            <strong>{value}</strong>
            <PillMeter
              label={description}
              pills={48}
              value={+(share * 100).toFixed(1)}
              color={series[i]}
            />
            <p>{note}</p>
          </section>
        ))}
      </div>
      <div className="panels">
        <Tenure data={d} />
        <Mix data={d} />
      </div>
      <div className={metrics ? "lower" : undefined}>
        <section className="segments">
          <div className="line">
            <h2>Customer segments</h2>
            <select
              aria-label="Segment field"
              value={key}
              onChange={(e) => choose(e.target.value)}
            >
              {Object.keys(d.segments).map((k) => (
                <option key={k} value={k}>
                  {label(k)}
                </option>
              ))}
            </select>
          </div>
          <Table
            head={[
              label(key),
              "Customers",
              "Retained",
              "Churned",
              "Churn rate",
            ]}
            rows={d.segments[key].map((r) => [
              key === "InternetService" && r.label === "No"
                ? "No internet"
                : r.label,
              num(r.customers),
              num(r.customers - r.churned),
              num(r.churned),
              <div className="rate">
                <PillMeter
                  value={+(r.rate * 100).toFixed(1)}
                  pills={18}
                  label={r.label + " churn rate"}
                />
                {pct(r.rate)}
              </div>,
            ])}
          />
          <p>
            Observed rates by group. {d.missing.TotalCharges} blank totals at
            signup · {d.duplicate_ids} duplicate IDs.
          </p>
        </section>
        {metrics && (
          <section className="drivers">
            <div className="line">
              <h2>Top churn predictors</h2>
              <a href="#Model report" className="small-link">
                Model report
                <ArrowUpRight />
              </a>
            </div>
            <RankedList
              rows={metrics.importance
                .slice(0, 4)
                .map((f) => ({ label: label(f.field), value: f.drop }))}
            />
            <p>
              Validation impact when each feature is shuffled. Larger drops mean
              more predictive value.
            </p>
          </section>
        )}
      </div>
    </>
  );
}
export function Models({ m, info }: { m: Metrics; info: Info }) {
  const t = m.test;
  const [segment, select] = useState("Contract");
  const [sort, order] = useState("default");
  const candidates = [...m.comparison];
  if (sort === "ap") candidates.sort((a, b) => b.cv_ap - a.cv_ap);
  if (sort === "latency") candidates.sort((a, b) => a.batch_ms - b.batch_ms);
  const fixed = m.errors.Contract.filter((r) => r.label !== "Month-to-month");
  return (
    <>
      <Stats
        items={[
          "roc_auc",
          "ap",
          "precision",
          "recall",
          "accuracy",
          "balanced_accuracy",
          "f1",
          "brier",
        ].map((k, i) => [
          [
            "ROC-AUC",
            "Average precision",
            "Precision",
            "Recall",
            "Accuracy",
            "Balanced accuracy",
            "F1",
            "Brier score",
          ][i],
          Number(t[k as keyof typeof t]).toFixed(3),
        ])}
      />
      <section>
        <h2>{info.model} · held-out test</h2>
        <p>
          {m.sizes.join(" / ")} train, validation and test rows · threshold{" "}
          {m.threshold} · 95% bootstrap AUC interval{" "}
          {m.auc_interval.map((v) => v.toFixed(3)).join(" – ")}
        </p>
        <div className="line report-controls">
          <h3>Segment errors</h3>
          <select
            value={segment}
            aria-label="Error breakdown"
            onChange={(e) => select(e.target.value)}
          >
            {Object.keys(m.errors).map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </select>
        </div>
        <Table
          head={[
            label(segment),
            "Cases",
            "Churned",
            "Caught",
            "Missed",
            "False alarms",
          ]}
          rows={m.errors[segment].map((r) => [
            r.label,
            r.size,
            r.actual,
            r.tp,
            r.fn,
            r.fp,
          ])}
        />
        <p>
          The model caught {fixed.reduce((n, r) => n + r.tp, 0)} of{" "}
          {fixed.reduce((n, r) => n + r.actual, 0)} fixed-term departures. Small
          groups make rates unstable.
        </p>
      </section>
      <section>
        <div className="line">
          <h2>Model comparison</h2>
          <select
            aria-label="Sort candidates"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            <option value="default">Experiment order</option>
            <option value="ap">Highest CV AP</option>
            <option value="latency">Fastest batch</option>
          </select>
        </div>
        <p>
          {info.config.folds}-fold cross-validation for selection. Other scores
          and batch times use validation rows.
        </p>
        <Table
          head={[
            "Candidate",
            "CV AP",
            "ROC-AUC",
            "AP",
            "Brier",
            "Fit (s)",
            "Batch (ms)",
          ]}
          rows={candidates.map((r) => [
            r.model === info.model ? <b>{r.model} ✓</b> : r.model,
            ...[
              r.cv_ap,
              r.roc_auc,
              r.ap,
              r.brier,
              r.fit_seconds,
              r.batch_ms,
            ].map((x) => x.toFixed(4)),
          ])}
        />
      </section>
      <section>
        <h2>Global permutation importance</h2>
        <p>
          Mean validation AP decrease after shuffling one raw field. Related
          fields may share information.
        </p>
        <Table
          head={["Field", "AP decrease"]}
          rows={m.importance.map((x) => [label(x.field), x.drop.toFixed(5)])}
        />
      </section>
      <section>
        <h2>Model information</h2>
        <p>
          Version {info.version} · seed {info.config.seed}
        </p>
        <p className="break-all">Dataset SHA-256 {info.data_sha256}</p>
        <p>
          {Object.entries(info.dependencies)
            .map((x) => x.join(" "))
            .join(" · ")}
        </p>
      </section>
    </>
  );
}
