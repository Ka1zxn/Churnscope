# Model card and experiment record

**Use** Local study of ranking and threshold selection. The model predicts the recorded churn label in IBM’s snapshot. No time horizon beyond the data definition has been validated.

## Training protocol

1. Split by stratified sampling with seed 42 into 4,225 training, 1,409 validation and 1,409 test records. Customer keys are unique and excluded. No resampling. Full-data charts are descriptive. All fitted statistics use training partitions.
2. Inside each of three folds, fill zero-tenure blank totals with zero, one-hot encode categories, and standardize numeric columns for logistic regression. Tree models retain numeric scales. Validation accepts only known scoring categories. The encoder ignores unseen levels during drift checks.
3. Compare the prior, two regularization settings, balanced weighting, a 100-tree forest and 100 boosted trees at depths 2 and 4. Repeat non-baselines with service count, first-year and fixed-term flags, average accrued spend per month (zero at signup), and a phone/internet bundle flag. These summarize nonlinear exposure and product interactions. The depth-two variant moved from 0.6762 to 0.6735 mean CV AP. No clear gain.
4. Rank by average precision (AP), which summarizes the precision-recall tradeoff as recall increases. Within 0.005 AP favor logistic regression, then unweighted, then original fields. The selected depth-two booster exceeded the alternatives on original fields. Fold SD was 0.0069. The small differences are not evidence of statistical superiority.
5. Keep the training-only fit. Maximize F1 on validation with a 0.01 grid from 0.05 to 0.95. The first maximum occurred at 0.39, yielding 0.641 validation F1. At 0.50 validation recall was 0.489, rising to 0.682 at 0.39. F1 is a demonstration objective. Outreach economics can imply a different policy.
6. Score the held-out set after selection. Every candidate row in the comparison table uses validation metrics at 0.5. Only the winner has final test results. [Threshold sweep](../reports/metrics/thresholds.csv) · [Run metrics](../reports/metrics/metrics.json) · [Curve coordinates](../reports/metrics/curves.json)

## Test performance

| Accuracy | Balanced accuracy | Precision | Recall | F1 | ROC-AUC | AP | Brier |
|---:|---:|---:|---:|---:|---:|---:|---:|
| .7913 | .7555 | .5935 | .6791 | .6334 | .8444 | .6623 | .1361 |

The 95% percentile bootstrap interval for ROC-AUC is 0.824–0.868 from 300 resamples of test rows. It conditions on this trained pipeline. The interval excludes uncertainty from refitting and population change. The chosen fit took 0.597 seconds and the validation batch 25.3 ms on this CPU run, compared with 0.039 s and 12.3 ms for logistic C=1. Single measurements exclude HTTP overhead.

![Validation threshold and test discrimination and calibration](../reports/figures/evaluation.png)

Brier score is mean squared probability error. Lower is better. Inspect empirical rates in ten equal-frequency bins before treating scores as expected risk. Class-balanced logistic regression increased recall but produced validation Brier 0.167 versus 0.137 for the selected model. No post-hoc calibrator was fitted. Evaluate recalibration on separate future data.

## Error analysis

| Contract | Test rows | Actual churn | Correct flags | False alarms | Missed |
|---|---:|---:|---:|---:|---:|
| Monthly | 773 | 329 | 253 | 174 | 76 |
| One year | 300 | 36 | 1 | 0 | 35 |
| Two year | 336 | 9 | 0 | 0 | 9 |

There were 861 true negatives. Monthly accounts absorb all 174 false alarms. Fixed-term plans account for 44 of 120 misses. Only nine positives appear in the two-year group. Investigate expiry timing and review the cost of missed renewals using a new validation period. Never tune segment thresholds against this test set. See the JSON errors section for gender, senior and internet groups.

## Interpretation and operations

Training retained the original fields. Permuting tenure reduced validation AP by 0.122 on average over four shuffles. Contract and InternetService followed. Correlated features share signal. Independent shuffling can produce implausible combinations. Native XGBoost TreeSHAP yields signed transformed-feature contributions plus a base margin. Apply the logistic sigmoid to their sum to recover probability. Negative contributions can come from absent indicators. These describe model behavior.

The simulator sorts validation scores descending above the threshold. With uniform contact and incentive costs, the budget funds at most floor(budget / combined cost) customers, or all qualifying customers at zero cost. Expected avoided loss is the sum of selected risks times assumed success times lifetime value. Net subtracts both costs for everyone selected. The tool can show negative net value. It does not optimize treatment response or establish realized savings.

Drift compares the current batch with training rows. KS is the largest absolute empirical CDF gap. Total variation is half the sum of absolute category frequency changes. Either distance, a missing-rate change at least as large as the tolerance, or a new category triggers review. Training predictions are in-sample. Small batches can trigger warnings by chance. The simulated batch adds 40 to monthly charges and changes contracts on a seeded sample. No recurring monitor runs.
