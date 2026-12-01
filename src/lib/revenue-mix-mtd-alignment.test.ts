import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { newId } from "@/lib/ids";
import { calculateHomeKPIs } from "@/lib/home-kpis";
import {
  buildRevenueMixPeriod,
  hasFullDailyItemCoverage,
  loadDsrSalesSplitsForRange,
  loadMtdRevenueMixAlignment,
  loadRangeItemLinesForMix,
  revenueMixMatchesDsrCards,
} from "@/lib/revenue-mix";
import { saveItemLines } from "@/lib/sales-item-store";
import { saveExtract } from "@/lib/sales-store";
import { validateExtract } from "@/lib/sales-validate";
import { sql } from "@/lib/db";

describe("revenue mix MTD aligns with DSR KPI cards", () => {
  it("prefers daily item lines when every DSR day in the window has item lines", async () => {
    const stage = "revenue-mix-mtd-daily";
    const day = (businessDate: string, treatmentSales: number, retailSales: number) => {
      const result = validateExtract({
        businessDate,
        currency: "USD",
        rows: [{ location: "Vadoo", netSales: treatmentSales + retailSales, treatments: 1, budget: null, treatmentSales, retailSales }],
      });
      if (!result.ok) throw new Error(result.error);
      return result.extract;
    };

    await saveExtract(stage, day("2026-11-29", 1000, 50), "import");
    await saveExtract(stage, day("2026-11-30", 2000, 99), "import");
    await saveItemLines(stage, {
      businessDate: "2026-11-29",
      currency: "USD",
      issues: [],
      items: [
        { location: "Vadoo", category: "treatment", name: "Balinese Massage 60", quantity: 1, netSales: 1000 },
        { location: "Vadoo", category: "retail", name: "elemis cleansing balm", quantity: 1, netSales: 50 },
      ],
    });
    await saveItemLines(stage, {
      businessDate: "2026-11-30",
      currency: "USD",
      issues: [],
      items: [
        { location: "Vadoo", category: "treatment", name: "Balinese Massage 60", quantity: 1, netSales: 2000 },
        { location: "Vadoo", category: "retail", name: "elemis cleansing balm", quantity: 1, netSales: 99 },
      ],
    });

    // Statistic full-month range disagrees with the summed daily DSR imports (the Nov 2026 production gap pattern).
    await sql(
      `insert into sales_period_items
         (id, stage, period_from, period_to, location, kind, item_code, item_name, supplier, qty, nett)
       values ($1, $2, $3::date, $4::date, $5, $6, '', $7, '', 1, $8)
       on conflict (stage, period_from, period_to, location, kind, item_code, item_name)
       do update set nett = excluded.nett`,
      [newId(), stage, "2026-11-01", "2026-11-30", "Vadoo", "treatment", "Period massage", 2999],
    );
    await sql(
      `insert into sales_period_items
         (id, stage, period_from, period_to, location, kind, item_code, item_name, supplier, qty, nett)
       values ($1, $2, $3::date, $4::date, $5, $6, '', $7, '', 1, $8)
       on conflict (stage, period_from, period_to, location, kind, item_code, item_name)
       do update set nett = excluded.nett`,
      [newId(), stage, "2026-11-01", "2026-11-30", "Vadoo", "retail", "Period balm", 150],
    );

    const lines = await loadRangeItemLinesForMix(stage, "2026-11-01", "2026-11-30");
    const period = buildRevenueMixPeriod(lines);
    assert.equal(period.treatmentTotal, 3000);
    assert.equal(period.retailTotal, 149);

    const kpis = await calculateHomeKPIs(stage, "2026-12-01");
    assert.ok(kpis);
    assert.equal(kpis.mtdRevenue, 3149);
    assert.equal(kpis.mtdRetailSales, 149);

    const splits = await loadDsrSalesSplitsForRange(stage, "2026-11-01", "2026-11-30");
    assert.equal(splits.treatment, 3000);
    assert.equal(splits.retail, 149);

    const alignment = await loadMtdRevenueMixAlignment(stage, "2026-12-01");
    assert.ok(alignment);
    assert.equal(revenueMixMatchesDsrCards(alignment), true);
  });

  it("still uses the Statistic range when item lines do not cover every DSR day", async () => {
    const stage = "revenue-mix-mtd-hybrid";
    const day = (businessDate: string, treatmentSales: number) => {
      const result = validateExtract({
        businessDate,
        currency: "USD",
        rows: [{ location: "Vadoo", netSales: treatmentSales, treatments: 1, budget: null, treatmentSales, retailSales: 0 }],
      });
      if (!result.ok) throw new Error(result.error);
      return result.extract;
    };
    await saveExtract(stage, day("2026-11-24", 50), "import");
    await saveExtract(stage, day("2026-11-25", 100), "import");
    await saveItemLines(stage, {
      businessDate: "2026-11-25",
      currency: "USD",
      issues: [],
      items: [{ location: "Vadoo", category: "treatment", name: "Balinese Massage 60", quantity: 1, netSales: 100 }],
    });
    await sql(
      `insert into sales_period_items
         (id, stage, period_from, period_to, location, kind, item_code, item_name, supplier, qty, nett)
       values ($1, $2, $3::date, $4::date, $5, $6, '', $7, '', 1, $8)
       on conflict (stage, period_from, period_to, location, kind, item_code, item_name)
       do update set nett = excluded.nett`,
      [newId(), stage, "2026-11-01", "2026-11-24", "Vadoo", "treatment", "Range massage", 5000],
    );

    assert.equal(hasFullDailyItemCoverage(["2026-11-24", "2026-11-25"], new Set(["2026-11-25"])), false);

    const lines = await loadRangeItemLinesForMix(stage, "2026-11-01", "2026-11-25");
    const period = buildRevenueMixPeriod(lines);
    assert.equal(period.treatmentTotal, 5100);
  });
});