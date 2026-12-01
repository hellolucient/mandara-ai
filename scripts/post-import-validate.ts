/**
 * Workspace-equivalent checks after DSR / Statistic imports (run on the box or in CI with DATABASE_URL).
 *
 * Usage: DATABASE_URL=... npx tsx scripts/post-import-validate.ts [as-of YYYY-MM-DD] [--stage production]
 *
 * Check C — Home month-to-date revenue mix treatment and retail match the KPI cards (daily DSR splits).
 */
import { loadMtdRevenueMixAlignment, revenueMixMatchesDsrCards } from "../src/lib/revenue-mix";
import { calculateHomeKPIs } from "../src/lib/home-kpis";

const args = process.argv.slice(2);
const stageIdx = args.indexOf("--stage");
const stage = stageIdx >= 0 ? args[stageIdx + 1] ?? "production" : "production";
const asOf = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? new Date().toISOString().slice(0, 10);

let failed = 0;

async function checkHomeKpisPresent() {
  const kpis = await calculateHomeKPIs(stage, asOf);
  if (!kpis) {
    console.error("A: No sales_days data — import DSR totals first.");
    failed += 1;
    return;
  }
  console.log(`A: Latest DSR ${kpis.latestDate} · MTD net ${kpis.mtdRevenue.toFixed(2)} ${kpis.currency}`);
}

async function checkRevenueMixMtdMatchesCards() {
  const alignment = await loadMtdRevenueMixAlignment(stage, asOf);
  if (!alignment) {
    console.error("C: Cannot load revenue mix alignment (no KPIs).");
    failed += 1;
    return;
  }
  const ok = revenueMixMatchesDsrCards(alignment);
  if (!ok) {
    console.error(
      [
        "C: Revenue mix MTD does not match KPI cards (daily DSR splits).",
        `   Window ${alignment.from}..${alignment.to}`,
        `   Cards  — treatment ${alignment.dsrTreatment.toFixed(2)}, retail ${alignment.dsrRetail.toFixed(2)}, total ${alignment.dsrTotal.toFixed(2)}`,
        `   Mix    — treatment ${alignment.mixTreatment.toFixed(2)}, retail ${alignment.mixRetail.toFixed(2)}, total ${alignment.mixTotal.toFixed(2)}`,
      ].join("\n"),
    );
    failed += 1;
    return;
  }
  console.log(
    `C: Revenue mix MTD matches KPI cards (${alignment.from}..${alignment.to}) · treatment ${alignment.mixTreatment.toFixed(2)} · retail ${alignment.mixRetail.toFixed(2)}`,
  );
}

await checkHomeKpisPresent();
await checkRevenueMixMtdMatchesCards();

if (failed > 0) {
  process.exit(1);
}