import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLeadInquiryWhatsAppUrl,
  parsePromoQueryFlags,
  shouldShowPublicPromo,
  validateLeadInquiry,
} from "./promoUtils";

const UNSUBSCRIBED_ACCESS = {
  allowed: false,
  reason: "unsubscribed" as const,
  plan: "unsubscribed" as const,
  planLabel: "No Active Plan",
};

const ACTIVE_ACCESS = {
  allowed: true,
  reason: "active" as const,
  plan: "half_yearly" as const,
  planLabel: "6 Months Plan",
  expiresAt: "2027-06-01",
  daysRemaining: 180,
};

test("shouldShowPublicPromo shows promo only for fresh unsubscribed web visitors unless forced", () => {
  assert.equal(
    shouldShowPublicPromo({
      access: UNSUBSCRIBED_ACCESS,
      hasExistingRealData: false,
      demoActive: false,
      demoUsed: false,
      promoDismissed: false,
      isNativeApk: false,
      search: "",
    }),
    true
  );

  // Skip on ?autostart=1
  assert.equal(
    shouldShowPublicPromo({
      access: UNSUBSCRIBED_ACCESS,
      hasExistingRealData: false,
      demoActive: false,
      demoUsed: false,
      promoDismissed: false,
      isNativeApk: false,
      search: "?autostart=1",
    }),
    false
  );

  // Never interrupt existing real data or subscribed users
  assert.equal(
    shouldShowPublicPromo({
      access: UNSUBSCRIBED_ACCESS,
      hasExistingRealData: true,
      demoActive: false,
      demoUsed: false,
      promoDismissed: false,
      isNativeApk: false,
    }),
    false
  );
  assert.equal(
    shouldShowPublicPromo({
      access: ACTIVE_ACCESS,
      hasExistingRealData: false,
      demoActive: false,
      demoUsed: false,
      promoDismissed: false,
      isNativeApk: false,
    }),
    false
  );

  // Explicit ?promo=1 always opens promo preview
  assert.equal(
    shouldShowPublicPromo({
      access: ACTIVE_ACCESS,
      hasExistingRealData: true,
      demoActive: false,
      demoUsed: true,
      promoDismissed: true,
      isNativeApk: false,
      search: "?promo=1",
    }),
    true
  );
});

test("parsePromoQueryFlags parses query parameters safely", () => {
  assert.deepEqual(parsePromoQueryFlags("?promo=1"), {
    forcePromo: true,
    autostart: false,
  });
  assert.deepEqual(parsePromoQueryFlags("?autostart=1"), {
    forcePromo: false,
    autostart: true,
  });
});

test("validateLeadInquiry validates Indian 10-digit numbers and builds pre-filled WhatsApp URL", () => {
  const badName = validateLeadInquiry({ name: " ", phone: "9848011223", area: "Tanuku" });
  assert.equal(badName.valid, false);

  const badPhone = validateLeadInquiry({ name: "Ramesh Finance", phone: "12345", area: "Eluru" });
  assert.equal(badPhone.valid, false);

  const ok = validateLeadInquiry({
    name: "Sri Sai Finance",
    phone: "+91 98480-11223",
    area: "Bhimavaram",
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedPhone, "9848011223");

  const url = buildLeadInquiryWhatsAppUrl({
    name: "Sri Sai Finance",
    phone: "+91 98480-11223",
    area: "Bhimavaram",
    planLabel: "12 Months Plan (₹2,599)",
    lang: "en",
  });
  assert.ok(url.startsWith("https://wa.me/919573328444?text="));
  assert.ok(url.includes(encodeURIComponent("Bhimavaram")));
});
