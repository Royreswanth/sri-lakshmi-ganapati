import test from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsAnchoredIso,
  applyCollectionEntriesIdempotently,
  buildExactInstallmentPlan,
  buildLedgerDiscrepancyReport,
  buildLoanSchedulePreview,
  calculateDailyCashbook,
  calculateLoanBreakdown,
  calculateRemainingBalance,
  reconcileAgentCashCount,
  rupeesToPaise,
  paiseToRupees,
  settleBorrowerEarly,
} from "./financeUtils.ts";
import { getIndiaTodayStr, isValidIsoDate } from "./dateUtils.ts";
import { escapeCsvCell } from "./exportUtils.ts";
import type { Borrower } from "../types.ts";

test("Phase 2 fixture: ₹50,000 + 12% flat over 6 = ₹56,000 total (5 x ₹9,334 + ₹9,330 final)", () => {
  const plan = buildExactInstallmentPlan({
    principal: 50000,
    flatInterestPct: 12,
    periods: 6,
  });
  assert.equal(plan.totalRepayable, 56000);
  assert.equal(plan.regularInstallment, 9334);
  assert.equal(plan.regularCount, 5);
  assert.equal(plan.finalInstallment, 9330);
  assert.deepEqual(plan.installments, [9334, 9334, 9334, 9334, 9334, 9330]);
  assert.equal(plan.installments.reduce((s, n) => s + n, 0), 56000);
  assert.equal(paiseToRupees(rupeesToPaise(123.45)), 123.45);
});

test("Phase 2 fixture: ₹10,000 with ₹12,000 agreed total; ₹300 partial then ₹1,200 leaves ₹10,500 idempotently", () => {
  const b: Borrower = {
    id: "fx_b1",
    seqNo: "1",
    name: "Fictional Borrower",
    loanAmt: 10000,
    durationWeeks: 12,
    interestPct: 20,
    weeklyDue: 1000,
    totalReturn: 12000,
    weeksPaid: 0,
    startDate: "2026-10-05",
    history: [],
  };

  const afterDay1 = applyCollectionEntriesIdempotently(
    [b],
    { fx_b1: { borrowerId: "fx_b1", status: "short", amtPaid: 300, payMethod: "cash" } },
    "2026-10-12"
  );
  const afterDay2 = applyCollectionEntriesIdempotently(
    afterDay1,
    { fx_b1: { borrowerId: "fx_b1", status: "extra", amtPaid: 1200, payMethod: "cash", extraAmt: 200 } },
    "2026-10-19"
  );
  assert.equal(calculateRemainingBalance(afterDay2[0]), 10500);

  // Reopen and save again on the same date -> identical balance
  const resaved = applyCollectionEntriesIdempotently(
    afterDay2,
    { fx_b1: { borrowerId: "fx_b1", status: "extra", amtPaid: 1200, payMethod: "cash", extraAmt: 200 } },
    "2026-10-19"
  );
  assert.equal(calculateRemainingBalance(resaved[0]), 10500);

  // Correct ₹300 to ₹500 on 2026-10-12 -> remaining ₹10,300
  const corrected = applyCollectionEntriesIdempotently(
    resaved,
    { fx_b1: { borrowerId: "fx_b1", status: "short", amtPaid: 500, payMethod: "cash" } },
    "2026-10-12"
  );
  assert.equal(calculateRemainingBalance(corrected[0]), 10300);
});

test("Phase 2 fixture: ₹2,000 remaining settled for ₹1,800 records explicit ₹200 waiver and zero remaining", () => {
  const b: Borrower = {
    id: "fx_settle",
    seqNo: "2",
    name: "Settlement Sample",
    loanAmt: 10000,
    durationWeeks: 12,
    interestPct: 20,
    weeklyDue: 1000,
    totalReturn: 12000,
    weeksPaid: 10,
    isOngoing: true,
    startDate: "2026-07-01",
    history: [],
  };
  assert.equal(calculateRemainingBalance(b), 2000);
  const settled = settleBorrowerEarly(b, 1800, 200, "2026-11-01", "Approved waiver", "cash");
  assert.equal(calculateRemainingBalance(settled), 0);
  assert.equal(settled.settlementDiscount, 200);
  assert.equal(settled.history[0].amtPaid, 1800);
  assert.equal(settled.history[0].discountAmt, 200);
});

test("Phase 2 fixture: ₹5,000 opening + ₹8,000 cash + ₹2,000 PhonePe - ₹4,000 loan - ₹500 exp - ₹300 draw = ₹8,200 physical cash", () => {
  const summary = calculateDailyCashbook("2026-11-10", {
    openingBalances: { "2026-11-10": 5000 },
    collections: {
      "v1_2026-11-10": {
        villageId: "v1",
        villageName: "Polamuru",
        date: "2026-11-10",
        totalExpected: 10000,
        totalCollected: 10000,
        newLoans: 0,
        personalUse: 0,
        savedAt: "2026-11-10T10:00:00Z",
        entries: [
          { borrowerId: "b1", status: "paid", amtPaid: 8000, payMethod: "cash" },
          { borrowerId: "b2", status: "paid", amtPaid: 2000, payMethod: "phonepe" },
        ],
      },
    },
    newLoansLog: [
      { id: "nl1", borrowerName: "Test", seqNo: "1", villageName: "Polamuru", villageId: "v1", loanAmt: 4000, date: "2026-11-10" },
    ],
    expenses: [{ id: 1, desc: "Fuel", amt: 500, cat: "fuel", date: "2026-11-10" }],
    personalLog: [{ id: "p1", amt: 300, note: "Draw", date: "2026-11-10" }],
  });

  assert.equal(summary.closingCashInBag, 8200);
  assert.equal(summary.digitalCollected, 2000);
});

test("Phase 2 fixture: ₹3,500 expected vs ₹3,400 counted preserves ₹100 shortage explicitly", () => {
  const res = reconcileAgentCashCount({ expectedCash: 3500, countedCash: 3400, note: "Check notes" });
  assert.equal(res.status, "shortage");
  assert.equal(res.shortage, 100);
  assert.equal(res.difference, -100);
});

test("Phase 2 date anchor: Jan 31 -> Feb 28 (or Feb 29 leap year) -> Mar 31", () => {
  assert.equal(addMonthsAnchoredIso("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonthsAnchoredIso("2026-01-31", 2), "2026-03-31");
  assert.equal(addMonthsAnchoredIso("2024-01-31", 1), "2024-02-29");
  assert.equal(addMonthsAnchoredIso("2024-01-31", 2), "2024-03-31");

  const schedule = buildLoanSchedulePreview("2026-01-31", 3, "monthly", 1000, 3000);
  assert.deepEqual(
    schedule.map((r) => r.dueDate),
    ["2026-02-28", "2026-03-31", "2026-04-30"]
  );

  assert.equal(isValidIsoDate("2026-02-29"), false);
  assert.equal(isValidIsoDate("2024-02-29"), true);
  assert.match(getIndiaTodayStr(new Date("2026-10-17T20:00:00Z")), /^2026-10-18$/);
});

test("Phase 2 labels simpleAnnualizedRoiPct honestly alongside deprecated alias", () => {
  const breakdown = calculateLoanBreakdown({
    principal: 10000,
    rateValue: 20,
    rateMode: "flat_pct",
    periods: 12,
    freq: "weekly",
    deductUpfront: false,
  });
  assert.equal(breakdown.simpleAnnualizedRoiPct, breakdown.annualizedAprPct);
  assert.ok(breakdown.simpleAnnualizedRoiPct > 0);
});

test("Phase 3 capacity gate flags 501 villages or 5,001 expenses before single-doc upload", () => {
  const villages = Array.from({ length: 501 }, (_, i) => ({
    id: `v${i}`,
    name: `Village ${i}`,
    day: "Monday" as const,
  }));
  const expenses = Array.from({ length: 5001 }, (_, i) => ({
    id: i + 1,
    desc: "Fuel",
    amt: 100,
    cat: "fuel" as const,
    date: "2026-10-10",
  }));
  const report = buildLedgerDiscrepancyReport({
    villages,
    borrowers: {},
    collections: {},
    expenses,
  });
  assert.equal(report.exceedsSingleDocCapacity, true);
  assert.ok(report.issues.some((i) => i.code === "EXCEEDS_SINGLE_DOC_CAPACITY"));
});

test("Phase 6.6 CSV formula injection neutralizes dangerous text prefixes without altering numbers or Telugu", () => {
  assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(escapeCsvCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell("-100+200"), "'-100+200");
  assert.equal(escapeCsvCell("@evil"), "'@evil");
  assert.equal(escapeCsvCell(-250), "-250");
  assert.equal(escapeCsvCell(12500), "12500");
  assert.equal(escapeCsvCell("రాముడు"), "రాముడు");
});
