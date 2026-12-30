import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateSplitPayment,
  resolvePaymentSplit,
  buildReopenedCollectionRecord,
  calculateDailyCashbook,
} from "./financeUtils.ts";
import { buildWhatsAppReceiptText } from "./whatsapp.ts";
import {
  parseCsvText,
  autoMapImportHeaders,
  buildBorrowerImportPlan,
  applyBorrowerImportPlan,
  buildSampleImportCsv,
} from "./borrowerImport.ts";
import type { Borrower, CollectionRecord } from "../types.ts";

describe("Phase 6 — Split Payments, Closing Lock/Reopen & CSV Import Wizard", () => {
  it("validateSplitPayment enforces exact integer sum and non-zero parts", () => {
    assert.equal(validateSplitPayment(1000, 600, 400).ok, true);
    assert.equal(validateSplitPayment(1000, 500, 400).ok, false);
    assert.equal(validateSplitPayment(1000, 1000, 0).ok, false);
    assert.equal(validateSplitPayment(1000, -100, 1100).ok, false);
  });

  it("calculateDailyCashbook splits Cash + PhonePe payments accurately", () => {
    const col: CollectionRecord = {
      villageId: "v1",
      villageName: "Polamuru",
      date: "2026-03-02",
      entries: [
        { borrowerId: "b1", status: "paid", amtPaid: 1000, payMethod: "split", cashAmt: 600, digitalAmt: 400 },
        { borrowerId: "b2", status: "paid", amtPaid: 500, payMethod: "cash" },
        { borrowerId: "b3", status: "paid", amtPaid: 500, payMethod: "phonepe" },
      ],
      totalExpected: 2000,
      totalCollected: 2000,
      newLoans: 0,
      personalUse: 0,
      savedAt: "2026-03-02T10:00:00.000Z",
    };

    const summary = calculateDailyCashbook("2026-03-02", {
      collections: { v1_2026_03_02: col },
      expenses: [],
      newLoansLog: [],
      personalLog: [],
      openingBalances: { "2026-03-02": 1000 },
    });

    assert.equal(summary.cashCollected, 1100);
    assert.equal(summary.phonePeCollected, 900);
    assert.equal(summary.digitalCollected, 900);
    assert.equal(summary.totalCollected, 2000);
    assert.equal(summary.closingCashInBag, 2100);
  });

  it("resolvePaymentSplit reconciles legacy or partial split values safely", () => {
    assert.deepEqual(
      resolvePaymentSplit({ amtPaid: 1000, payMethod: "split", cashAmt: 300, digitalAmt: 700 }),
      { cashAmt: 300, digitalAmt: 700 }
    );
    assert.deepEqual(
      resolvePaymentSplit({ amtPaid: 1000, payMethod: "split", cashAmt: 300 }),
      { cashAmt: 300, digitalAmt: 700 }
    );
    assert.deepEqual(
      resolvePaymentSplit({ amtPaid: 1000, payMethod: "phonepe" }),
      { cashAmt: 0, digitalAmt: 1000 }
    );
  });

  it("formats split Cash + PhonePe cleanly in Telugu & English WhatsApp receipts", () => {
    const borrower: Borrower = {
      id: "b1",
      seqNo: "1",
      name: "లక్ష్మి",
      loanAmt: 10000,
      durationWeeks: 12,
      interestPct: 20,
      weeklyDue: 1000,
      totalReturn: 12000,
      weeksPaid: 3,
      startDate: "2026-01-05",
      history: [],
    };

    const te = buildWhatsAppReceiptText({
      borrower,
      amtPaid: 1000,
      status: "paid",
      dateStr: "2026-03-02",
      villageName: "పోలమూరు",
      businessName: "LineBook Pro",
      payMethod: "split",
      cashAmt: 600,
      digitalAmt: 400,
      remainingBal: 9000,
      lang: "te",
    });
    assert.ok(te.includes("నగదు ₹600 + PhonePe ₹400"));

    const en = buildWhatsAppReceiptText({
      borrower,
      amtPaid: 1000,
      status: "paid",
      dateStr: "2026-03-02",
      villageName: "Polamuru",
      businessName: "LineBook Pro",
      payMethod: "split",
      cashAmt: 600,
      digitalAmt: 400,
      remainingBal: 9000,
      lang: "en",
    });
    assert.ok(en.includes("Cash ₹600 + PhonePe ₹400"));
  });

  it("buildReopenedCollectionRecord unlocks sheet and preserves audit reason", () => {
    const locked: CollectionRecord = {
      villageId: "v1",
      villageName: "Polamuru",
      date: "2026-03-02",
      entries: [],
      totalExpected: 1000,
      totalCollected: 1000,
      newLoans: 0,
      personalUse: 0,
      savedAt: "2026-03-02T10:00:00.000Z",
      closedLocked: true,
      closedAt: "2026-03-02T11:00:00.000Z",
    };

    const reopened = buildReopenedCollectionRecord(locked, "Late PhonePe received", "2026-03-02T12:00:00.000Z");
    assert.equal(reopened.closedLocked, false);
    assert.equal(reopened.reopenReason, "Late PhonePe received");
    assert.equal(reopened.reopenedAt, "2026-03-02T12:00:00.000Z");
    assert.equal(reopened.closedAt, "2026-03-02T11:00:00.000Z");
  });

  it("parses UTF-8 BOM Telugu CSV, auto-maps headers, detects duplicates, and applies import", () => {
    const csv = buildSampleImportCsv("te");
    const parsed = parseCsvText(csv);
    assert.equal(parsed.headers.length, 10);
    assert.equal(parsed.rows.length, 2);

    const mapping = autoMapImportHeaders(parsed.headers);
    assert.equal(mapping.name, 1);
    assert.equal(mapping.villageName, 3);
    assert.equal(mapping.loanAmt, 4);
    assert.equal(mapping.weeklyDue, 7);

    const existingData = {
      villages: [{ id: "v1", name: "పోలమూరు", day: "Monday" as const }],
      borrowers: {
        v1: [
          {
            id: "b_existing",
            seqNo: "1",
            name: "లక్ష్మీ దేవి",
            phone: "9876543210",
            loanAmt: 10000,
            durationWeeks: 12,
            interestPct: 20,
            weeklyDue: 1000,
            totalReturn: 12000,
            weeksPaid: 2,
            startDate: "2026-01-01",
            history: [],
          },
        ],
      },
    };

    const plan = buildBorrowerImportPlan({
      rows: [
        ...parsed.rows,
        ["3", "", "99999", "పోలమూరు", "0", "0", "12", "0", "0", ""],
      ],
      mapping,
      existingData,
    });

    assert.equal(plan.duplicateRows.length, 1);
    assert.equal(plan.validRows.length, 1);
    assert.equal(plan.invalidRows.length, 1);

    const applied = applyBorrowerImportPlan({
      existingData,
      plan,
      defaultDay: "Monday",
      skipDuplicates: true,
    });

    assert.equal(applied.addedBorrowers, 1);
    assert.equal(applied.addedVillages, 0);
    assert.equal(applied.nextData.borrowers.v1.length, 2);
    assert.equal(applied.nextData.borrowers.v1[1].name, "రమేష్ బాబు");
  });
});
