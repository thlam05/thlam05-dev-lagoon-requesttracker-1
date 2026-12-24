// Merges the api and web coverage summaries into one percentage per metric, writes it to the
// run summary, and exits 1 when any merged metric is under the threshold.
import fs from "node:fs";

const THRESHOLD = 90;
const METRICS = ["lines", "branches", "functions", "statements"];
const parts = ["apps/api", "apps/web"].map((dir) => {
  const file = `${dir}/coverage/coverage-summary.json`;
  if (!fs.existsSync(file)) {
    console.error(`missing ${file}`);
    process.exit(1);
  }
  return { dir, total: JSON.parse(fs.readFileSync(file, "utf8")).total };
});

const merged = Object.fromEntries(
  METRICS.map((m) => {
    const covered = parts.reduce((n, p) => n + p.total[m].covered, 0);
    const total = parts.reduce((n, p) => n + p.total[m].total, 0);
    return [m, { covered, total, pct: total === 0 ? 100 : (covered / total) * 100 }];
  }),
);

fs.mkdirSync("coverage", { recursive: true });
fs.writeFileSync("coverage/coverage-merged.json", JSON.stringify({ merged, parts }, null, 2));

const rows = METRICS.map((m) => `| ${m} | ${merged[m].pct.toFixed(2)}% | ${merged[m].covered}/${merged[m].total} |`);
const md = ["### Coverage (api + web, merged)", "", "| Metric | Percent | Covered |", "|---|---|---|", ...rows, ""].join("\n");
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);

const failed = METRICS.filter((m) => merged[m].pct < THRESHOLD);
if (failed.length > 0) {
  console.error(`merged coverage under ${THRESHOLD}%: ${failed.join(", ")}`);
  process.exit(1);
}
