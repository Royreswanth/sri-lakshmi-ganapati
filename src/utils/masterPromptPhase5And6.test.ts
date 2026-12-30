import test from "node:test";
import assert from "node:assert/strict";
import { buildWhatsAppReceiptText, generateReceiptId } from "./whatsapp.ts";
import type { Borrower } from "../types.ts";

test("Phase 6.4: generateReceiptId is deterministic for reprints and includes cycle", () => {
  const id1 = generateReceiptId({ borrowerId: "demo_b1", dateStr: "2026-12-29", loanCycle: 2 });
  const id2 = generateReceiptId({ borrowerId: "demo_b1", dateStr: "2026-12-29", loanCycle: 2 });
  assert.equal(id1, id2);
  assert.match(id1, /^RCP-20261229-EMOB1-C2$/);
});

test("Phase 6.4: WhatsApp receipts use frequency-aware titles and include receipt ID, prior balance, next due, and support", () => {
  const dailyBorrower: Borrower = {
    id: "b_daily",
    seqNo: "4",
    name: "Lakshmi",
    loanAmt: 10000,
    durationWeeks: 100,
    repaymentFreq: "daily",
    interestPct: 20,
    weeklyDue: 120,
    totalReturn: 12000,
    weeksPaid: 5,
    startDate: "2026-12-01",
    history: [],
  };

  const en = buildWhatsAppReceiptText({
    borrower: dailyBorrower,
    amtPaid: 120,
    status: "paid",
    dateStr: "2026-12-29",
    villageName: "Anaparthi",
    businessName: "Sri Sai Finance",
    remainingBal: 11400,
    priorBalance: 11520,
    nextDueDate: "2026-12-30",
    supportPhone: "+91 95733 28444",
    lang: "en",
  });

  assert.match(en, /Daily Loan Receipt/);
  assert.match(en, /Receipt ID:\* RCP-20261229-/);
  assert.match(en, /Prior Balance:\* ₹11,520/);
  assert.match(en, /Next Due Date:\* 30 Dec 2026/);
  assert.match(en, /Support:\* \+91 95733 28444/);

  const te = buildWhatsAppReceiptText({
    borrower: { ...dailyBorrower, repaymentFreq: "monthly" },
    amtPaid: 120,
    status: "paid",
    dateStr: "2026-12-29",
    villageName: "Anaparthi",
    businessName: "Sri Sai Finance",
    remainingBal: 11400,
    lang: "te",
  });

  assert.match(te, /నెలవారీ వాయిదా చెల్లింపు రశీదు/);
  assert.match(te, /రశీదు నెం:\* RCP-20261229-/);
});
