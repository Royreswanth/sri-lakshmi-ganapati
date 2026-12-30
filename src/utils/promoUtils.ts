import { Language } from "../types";
import { OWNER_WHATSAPP_NUMBER, SubscriptionAccessEvaluation } from "./licenseUtils";
import { normalizePhoneNumber } from "./whatsapp";

export const PROMO_SEEN_KEY = "slg_promo_seen";

export function parsePromoQueryFlags(search: string): {
  forcePromo: boolean;
  autostart: boolean;
} {
  try {
    const params = new URLSearchParams(search || "");
    return {
      forcePromo: params.get("promo") === "1",
      autostart: params.get("autostart") === "1",
    };
  } catch {
    return { forcePromo: false, autostart: false };
  }
}

export function shouldShowPublicPromo(params: {
  access: SubscriptionAccessEvaluation;
  hasExistingRealData: boolean;
  demoActive: boolean;
  demoUsed: boolean;
  promoDismissed: boolean;
  isNativeApk: boolean;
  search?: string;
}): boolean {
  const {
    access,
    hasExistingRealData,
    demoActive,
    demoUsed,
    promoDismissed,
    isNativeApk,
    search = "",
  } = params;

  const { forcePromo, autostart } = parsePromoQueryFlags(search);
  if (forcePromo) return true;
  if (autostart) return false;
  if (isNativeApk) return false;
  if (access.allowed) return false;
  if (hasExistingRealData) return false;
  if (demoActive || demoUsed) return false;
  if (promoDismissed) return false;

  return true;
}

export interface LeadInquiryInput {
  name: string;
  phone: string;
  area: string;
}

export interface LeadInquiryValidationResult {
  valid: boolean;
  normalizedPhone: string;
  error?: string;
}

export function validateLeadInquiry(
  input: LeadInquiryInput,
  lang: Language = "en"
): LeadInquiryValidationResult {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return {
      valid: false,
      normalizedPhone: "",
      error:
        lang === "te"
          ? "దయచేసి మీ పేరు లేదా ఫైనాన్స్ పేరు నమోదు చేయండి."
          : "Please enter your name or finance business name.",
    };
  }

  const normalized = normalizePhoneNumber(input.phone);
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    return {
      valid: false,
      normalizedPhone: normalized,
      error:
        lang === "te"
          ? "దయచేసి సరైన 10-అంకెల WhatsApp మొబైల్ నంబర్ నమోదు చేయండి."
          : "Please enter a valid 10-digit Indian mobile number.",
    };
  }

  return {
    valid: true,
    normalizedPhone: normalized,
  };
}

export function buildLeadInquiryWhatsAppUrl(params: {
  name: string;
  phone: string;
  area: string;
  planLabel?: string;
  lang?: Language;
}): string {
  const cleanName = params.name.trim();
  const cleanPhone = normalizePhoneNumber(params.phone);
  const cleanArea = params.area.trim() || "Andhra Pradesh";
  const planLine = params.planLabel ? `\nInterested In: ${params.planLabel}` : "";

  const message =
    params.lang === "te"
      ? `నమస్కారం! నేను LineBook Pro డెమో మరియు ప్లాన్స్ గురించి తెలుసుకోవాలి.\nపేరు: ${cleanName}\nమొబైల్: ${cleanPhone}\nప్రాంతం: ${cleanArea}${planLine}`
      : `Namaste! I want a LineBook Pro demo & activation details.\nName: ${cleanName}\nPhone: ${cleanPhone}\nArea/Town: ${cleanArea}${planLine}`;

  return `https://wa.me/${OWNER_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
