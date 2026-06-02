export type Customer = Record<string, string | number | null>;
export type Group = {
  label: string;
  customers: number;
  churned: number;
  rate: number;
};
export type Data = {
  customers: number;
  churned: number;
  monthly: number;
  numeric: Record<string, { mean: number; max: number; min: number }>;
  segments: Record<string, Group[]>;
  missing: Record<string, number>;
  duplicate_ids: number;
};
export type Info = {
  model: string;
  version: string;
  features: string[];
  categories: Record<string, string[]>;
  sample: Customer;
  data_sha256: string;
  dependencies: Record<string, string>;
  config: { seed: number; folds: number };
};
type Scores = {
  ap: number;
  roc_auc: number;
  precision: number;
  recall: number;
  accuracy: number;
  balanced_accuracy: number;
  brier: number;
  f1: number;
  matrix: number[][];
};
export type Metrics = {
  threshold: number;
  comparison: (Scores & {
    model: string;
    cv_ap: number;
    fit_seconds: number;
    batch_ms: number;
  })[];
  importance: { field: string; drop: number }[];
  test: Scores;
  sizes: number[];
  errors: Record<
    string,
    {
      label: string;
      size: number;
      actual: number;
      fp: number;
      fn: number;
      tp: number;
    }[]
  >;
  auc_interval: number[];
};
export type Prediction = {
  record: number;
  risk: number;
  flagged: boolean;
  segment: string;
};
export type Explanation = Prediction & {
  summary: string;
  unit: string;
  factors: { name: string; value: number }[];
};
export type Scenario = {
  threshold: number;
  selected: number;
  cost: number;
  avoided: number;
  net: number;
};
export type Shift = {
  field: string;
  method: string;
  distance: number;
  missing_current: number;
  missing_reference: number;
  unseen: string[];
  warning: boolean;
};
export const api = import.meta.env.VITE_API_URL || "/api/v1";
export async function request<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(api + "/" + path, {
    signal: AbortSignal.timeout(20000),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok)
    throw new Error(
      (await res.json().catch(() => null))?.error?.message ||
        "Check the local API on port 8001 and retry.",
    );
  return res.json();
}
export async function readCSV(file: File) {
  if (!/\.csv$/i.test(file.name) || file.size > 490000 || !file.size)
    throw Error("Choose a nonempty CSV under 490 KB.");
  return new TextDecoder("utf-8", { fatal: true }).decode(
    await file.arrayBuffer(),
  );
}
