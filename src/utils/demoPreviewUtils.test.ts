import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_PREVIEW_DURATION_SECONDS,
  createDemoPreviewSeed,
  formatDemoCountdown,
  getRemainingDemoSeconds,
  shouldOfferDemoPreview,
} from "./demoPreviewUtils";

test("shouldOfferDemoPreview only activates once for unsubscribed fresh installs without real data", () => {
  assert.equal(
    shouldOfferDemoPreview({
      access: { allowed: false, reason: "unsubscribed", plan: "unsubscribed", planLabel: "Not Subscribed" },
      hasExistingRealData: false,
      demoUsed: false,
    }),
    true
  );

  // Blocked once demo is already used
  assert.equal(
    shouldOfferDemoPreview({
      access: { allowed: false, reason: "unsubscribed", plan: "unsubscribed", planLabel: "Not Subscribed" },
      hasExistingRealData: false,
      demoUsed: true,
    }),
    false
  );

  // Blocked if already subscribed or expired or has real pre-existing data
  assert.equal(
    shouldOfferDemoPreview({
      access: { allowed: true, reason: "active", plan: "yearly", planLabel: "12 Months Plan" },
      hasExistingRealData: false,
      demoUsed: false,
    }),
    false
  );
  assert.equal(
    shouldOfferDemoPreview({
      access: { allowed: false, reason: "expired", plan: "half_yearly", planLabel: "Expired" },
      hasExistingRealData: false,
      demoUsed: false,
    }),
    false
  );
  assert.equal(
    shouldOfferDemoPreview({
      access: { allowed: false, reason: "unsubscribed", plan: "unsubscribed", planLabel: "Not Subscribed" },
      hasExistingRealData: true,
      demoUsed: false,
    }),
    false
  );
});

test("getRemainingDemoSeconds & formatDemoCountdown calculate 2-minute countdown accurately", () => {
  const start = 1_700_000_000_000;
  assert.equal(getRemainingDemoSeconds(start, start), DEMO_PREVIEW_DURATION_SECONDS);
  assert.equal(getRemainingDemoSeconds(start, start + 45_000), 75);
  assert.equal(formatDemoCountdown(75), "01:15");
  assert.equal(getRemainingDemoSeconds(start, start + 120_000), 0);
  assert.equal(getRemainingDemoSeconds(start, start + 500_000), 0);
  assert.equal(formatDemoCountdown(0), "00:00");
});

test("createDemoPreviewSeed returns clean sample villages, borrowers, collections, and expenses", () => {
  const seed = createDemoPreviewSeed("2026-11-26");
  assert.equal(seed.villages.length, 2);
  assert.equal(seed.borrowers["demo_v1"].length, 2);
  assert.equal(seed.borrowers["demo_v2"].length, 1);
  assert.ok(Object.keys(seed.collections).length >= 1);
  assert.equal(seed.expenses.length, 1);
  assert.equal(seed.villages[0].day, "Thursday");
});
