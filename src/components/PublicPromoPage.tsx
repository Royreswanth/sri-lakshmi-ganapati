import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  Download,
  Lock,
  MessageCircle,
  Smartphone,
} from "lucide-react";
import { Language } from "../types";
import {
  OWNER_WHATSAPP_DISPLAY,
  OWNER_WHATSAPP_NUMBER,
  SUBSCRIPTION_PLANS,
} from "../utils/licenseUtils";
import {
  buildLeadInquiryWhatsAppUrl,
  validateLeadInquiry,
} from "../utils/promoUtils";
import promoHeroImg from "../assets/images/promo_hero_lender_1797095705474.jpg";
import posterStatusImg from "../assets/images/poster_tenglish_status_1797095701649.jpg";
import posterOfferImg from "../assets/images/poster_godavari_offer_1797095703129.jpg";
import posterCashImg from "../assets/images/poster_cash_control_1797095703923.jpg";

interface PublicPromoPageProps {
  lang: Language;
  onToggleLang: () => void;
  onStartDemo: () => void;
  onOpenPinLogin: () => void;
  canReturnToApp?: boolean;
}

type PreviewTab = "collect" | "receipt" | "cashbook";

export const PublicPromoPage: React.FC<PublicPromoPageProps> = ({
  lang,
  onToggleLang,
  onStartDemo,
  onOpenPinLogin,
}) => {
  const isTe = lang === "te";
  const [previewTab, setPreviewTab] = useState<PreviewTab>("collect");
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});

  // Validated WhatsApp callback form state
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadArea, setLeadArea] = useState("");
  const [leadPlan, setLeadPlan] = useState("12 Months Plan (₹2,599)");
  const [formError, setFormError] = useState("");
  const [submittedWaUrl, setSubmittedWaUrl] = useState("");

  const plan6M = SUBSCRIPTION_PLANS.half_yearly;
  const plan12M = SUBSCRIPTION_PLANS.yearly;
  const planCustom = SUBSCRIPTION_PLANS.custom_app;

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const check = validateLeadInquiry(
      { name: leadName, phone: leadPhone, area: leadArea },
      lang
    );
    if (!check.valid) {
      setFormError(check.error || "Please check your details.");
      return;
    }

    const url = buildLeadInquiryWhatsAppUrl({
      name: leadName,
      phone: check.normalizedPhone,
      area: leadArea,
      planLabel: leadPlan,
      lang,
    });
    setSubmittedWaUrl(url);
    try {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
      }, 100);
    } catch {
      // Fallback anchor stays visible in confirmation panel
    }
  };

  const posters = [
    {
      id: "status",
      src: posterStatusImg,
      filename: "LineBook-Pro-WhatsApp-Status-Poster.jpg",
      title: isTe ? "WhatsApp స్టేటస్ పోస్టర్ (9:16)" : "WhatsApp Status & Reel Cover",
      caption: isTe
        ? "పేపర్ బుక్ వదిలేయండి · ఆఫ్‌లైన్ & తెలుగు రశీదు"
        : "Paper book vs digital ledger · 9:16 status format",
    },
    {
      id: "offer",
      src: posterOfferImg,
      filename: "LineBook-Pro-Godavari-Offer-Poster.jpg",
      title: isTe ? "రోజుకు ₹7 ఆఫర్ పోస్టర్ (3:4)" : "Godavari Tenglish Value Poster",
      caption: isTe
        ? "రోజువారీ, వారం & నెలవారీ లైన్ · ₹1,599 / ₹2,599"
        : "Daily, weekly & monthly line offer · 3:4 feed format",
    },
    {
      id: "cash",
      src: posterCashImg,
      filename: "LineBook-Pro-Cashbook-Poster.jpg",
      title: isTe ? "క్యాష్‌బుక్ & బ్యాకప్ పోస్టర్ (3:4)" : "Cash Control & Cloud Vault Poster",
      caption: isTe
        ? "చేతిలో నగదు · ఆటో హోమ్-టేకెన్ · Google బ్యాకప్"
        : "Line cash in hand, fuel expenses & backup · 3:4 format",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-amber-300 selection:text-slate-950">
      {/* 1. Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#F8FAFC]/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg sm:text-xl font-serif font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            LineBook Pro
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#features"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {isTe ? "ఫీచర్లు" : "Features"}
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {isTe ? "పనిచేసే విధానం" : "How It Works"}
            </a>
            <a
              href="#posters"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {isTe ? "పోస్టర్లు" : "Posters"}
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {isTe ? "ధరలు" : "Pricing"}
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onStartDemo}
              className="px-4 py-2 rounded-lg bg-[#0F295C] hover:bg-[#173B80] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isTe ? "2 ని. ఉచిత డెమో" : "Try Free Demo"}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 2. Hero Split Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-12 sm:pb-16">
          {/* Toolbar inside Hero (keeps Top Bar strictly 3-zone) */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-200">
            <p className="text-xs sm:text-sm font-medium text-slate-600">
              {isTe
                ? "ఆంధ్రప్రదేశ్ & తెలంగాణ లైన్ ఫైనాన్స్ వ్యాపారుల కోసం · 100% ఆఫ్‌లైన్"
                : "Built for Andhra Pradesh & Telangana Line Finance · 100% Offline Village Mode"}
            </p>

            <div className="flex items-center gap-3 shrink-0">
              <div
                role="group"
                aria-label="Language switch"
                className="inline-flex items-center p-1 bg-slate-200/75 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => isTe && onToggleLang()}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !isTe
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  English / Tenglish
                </button>
                <button
                  type="button"
                  onClick={() => !isTe && onToggleLang()}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isTe
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  తెలుగు
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenPinLogin}
                className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-950 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isTe ? "పాత యూజరా? PIN లాగిన్" : "Existing User? PIN Login"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1
                className="font-serif font-bold text-slate-950 tracking-tight leading-[1.12] [text-wrap:balance]"
                style={{ fontSize: "clamp(2.1rem, 4vw, 3.4rem)" }}
              >
                {isTe
                  ? "పేపర్ నోట్‌బుక్‌లకు గుడ్‌బై. మీ లైన్ లెక్కలన్నీ ఒకే ఫోన్‌లో."
                  : "No More Paper Notebooks. Run Every Village Line on Your Phone."}
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {isTe
                  ? "రోజువారీ, వారం, నెలవారీ వాయిదాలు, Paid / Short / Skip ఆటో లెక్కలు, క్షణాల్లో తెలుగు WhatsApp రశీదులు మరియు సిగ్నల్ లేని గ్రామాల్లోనూ 100% ఆఫ్‌లైన్ పనితీరు."
                  : "Record daily, weekly, and monthly collections in seconds, handle Short and Skip weeks automatically, send Telugu WhatsApp receipts in 1 tap, and work with zero signal in any village."}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-[#0F295C] hover:bg-[#173B80] text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    {isTe ? "2 నిమిషాల ఉచిత డెమో చూడండి" : "Start 2-Min Free Demo"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href={`https://wa.me/${OWNER_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    isTe
                      ? "నమస్కారం! నాకు LineBook Pro డెమో మరియు ధర వివరాలు కావాలి."
                      : "Namaste! I want LineBook Pro demo & pricing details."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700" />
                  <span>{OWNER_WHATSAPP_DISPLAY}</span>
                </a>
              </div>

              <p className="mt-4 text-xs text-slate-500">
                {isTe
                  ? "సైన్-అప్ అవసరం లేదు · నమూనా డేటాతో వెంటనే టెస్ట్ చేయండి"
                  : "No sign-up required · Opens immediately with sample village & borrower records"}
              </p>
            </div>

            <div className="lg:col-span-6">
              {!heroImgFailed ? (
                <div className="h-full min-h-[280px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 relative">
                  <img
                    src={promoHeroImg}
                    alt={
                      isTe
                        ? "పేపర్ ఖాతా పుస్తకం బదులు స్మార్ట్‌ఫోన్‌లో LineBook Pro ఉపయోగిస్తున్న ఫైనాన్స్ వ్యాపారి"
                        : "Finance business owner holding LineBook Pro mobile ledger beside a closed paper khata book"
                    }
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white">
                    <p className="text-sm font-semibold">
                      {isTe
                        ? "పేపర్ బుక్ పోతుందనే భయం లేదు — Google Cloud & ఫోన్ PIN రక్షణ"
                        : "Zero lost notebooks — protected by 4-digit PIN & Google Cloud Vault"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[280px] rounded-2xl border border-slate-200 bg-[#0F295C] text-white p-8 flex flex-col justify-between">
                  <Smartphone className="w-10 h-10 text-amber-400" />
                  <div>
                    <p className="font-serif text-2xl font-bold">LineBook Pro</p>
                    <p className="mt-2 text-sm text-slate-200">
                      Offline-first village collection ledger with instant Telugu WhatsApp receipts.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Full-width 4-Column KPI Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5">
              <div className="text-2xl font-bold text-slate-950 tabular-nums">100% Offline</div>
              <div className="mt-1 text-xs text-slate-600">
                {isTe ? "సిగ్నల్ లేని గ్రామాల్లోనూ పనిచేస్తుంది" : "Works with zero signal in remote villages"}
              </div>
            </div>
            <div className="p-5">
              <div className="text-2xl font-bold text-slate-950 tabular-nums">3 Line Cycles</div>
              <div className="mt-1 text-xs text-slate-600">
                {isTe ? "రోజువారీ · వారం · నెలవారీ లైన్లు" : "Daily, Weekly & Monthly schedules"}
              </div>
            </div>
            <div className="p-5">
              <div className="text-2xl font-bold text-slate-950 tabular-nums">1-Tap Receipt</div>
              <div className="mt-1 text-xs text-slate-600">
                {isTe ? "మీ WhatsApp నుండి తెలుగులో రశీదు" : "Sent directly in Telugu or English"}
              </div>
            </div>
            <div className="p-5">
              <div className="text-2xl font-bold text-[#B45309] tabular-nums">₹217 / mo</div>
              <div className="mt-1 text-xs text-slate-600">
                {isTe ? "వార్షిక ప్లాన్ ₹2,599 (రోజుకు ₹7 లోపు)" : "Annual plan ₹2,599 (under ₹7/day)"}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Capabilities Asymmetric Grid + Interactive Preview */}
        <section id="features" className="border-t border-slate-200 bg-white py-14 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
                {isTe
                  ? "లైన్ వ్యాపారంలోని ప్రతి అసౌకర్యానికి స్పష్టమైన పరిష్కారం"
                  : "Built around how Monday–Tuesday and daily line collections actually work"}
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600">
                {isTe
                  ? "కేవలం సాధారణ ఖాతా యాప్ కాదు — రోల్ నంబర్లు, షార్ట్/స్కిప్ బకాయిలు, ఇంట్లో తీసుకున్న నగదు అన్నీ ఆటోమేటిక్‌గా లెక్కిస్తుంది."
                  : "Not a generic shop khata app. Purpose-engineered for village Roll numbers, Short/Skip extensions, and daily bag cash reconciliation."}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 p-6 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                <p className="text-xs font-semibold text-slate-500">01. Field Collection Speed</p>
                <h3 className="mt-2 text-xl font-bold text-slate-950">
                  {isTe
                    ? "గ్రామానికి వెళ్ళినప్పుడు 5 నిమిషాల్లో వసూలు పూర్తి చేయండి"
                    : "Finish an entire village collection sheet in 5 minutes"}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {isTe
                    ? "గ్రామం & రోజు వారీగా (Mon–Sun) రోల్ నంబర్ ప్రకారం లిస్ట్ వస్తుంది. Paid, Short, Skip లేదా Extra నొక్కగానే మిగిలిన బాకీ మరియు వారాల సంఖ్య ఆటోమేటిక్‌గా అప్‌డేట్ అవుతాయి."
                    : "Borrowers stay organized by Village, Route Day (Mon–Sun), and Roll #. Mark Paid, Short (adds unpaid shortfall automatically), Skip (extends tenure by 1 cycle), or Extra with Cash/PhonePe tracking."}
                </p>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                <p className="text-xs font-semibold text-slate-500">02. Borrower Trust</p>
                <h3 className="mt-2 text-xl font-bold text-slate-950">
                  {isTe
                    ? "తెలుగు WhatsApp రశీదు & 2 రోజుల ముందస్తు రిమైండర్"
                    : "Instant Telugu WhatsApp receipts & 2-day advance notices"}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {isTe
                    ? "పేమెంట్ రికార్డ్ చేయగానే మీ నంబర్ నుండే తెలుగులో రశీదు వెళ్తుంది. కీప్యాడ్ ఫోన్ ఉన్నవారికి ఆటోమేటిక్‌గా స్కిప్ అవుతుంది."
                    : "Send clean payment confirmation receipts in Telugu or English. Basic keypad-phone borrowers can be flagged so WhatsApp prompts never interrupt your flow."}
                </p>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                <p className="text-xs font-semibold text-slate-500">03. Bag Cash & Profit</p>
                <h3 className="mt-2 text-xl font-bold text-slate-950">
                  {isTe
                    ? "చేతిలో ఉన్న నగదు & సొంత వాడకం లెక్క తప్పు లేకుండా"
                    : "Line Cash in Hand, Petrol Expenses & Auto Home-Taken"}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {isTe
                    ? "వసూలు చేసిన మొత్తం నుండి కొత్త అప్పులు మరియు పెట్రోల్/టిఫిన్ ఖర్చులు తీసివేసి, మీ దగ్గర ఎంత మిగిలిందో స్పష్టంగా చూపుతుంది."
                    : "Automatically reconciles opening bag cash + collections - new loans lent - fuel/food expenses so you know your exact cash in hand every evening."}
                </p>
              </div>

              <div className="lg:col-span-2 p-6 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                <p className="text-xs font-semibold text-slate-500">04. Zero Data Loss</p>
                <h3 className="mt-2 text-xl font-bold text-slate-950">
                  {isTe
                    ? "ఫోన్ పోయినా లేదా మారినా మీ లెక్కలు సురక్షితం"
                    : "4-Digit PIN + Fingerprint Lock + Google Cloud Vault Backup"}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {isTe
                    ? "రోజువారీ లెక్కలు మీ ఫోన్‌లో ఆఫ్‌లైన్‌లో సేవ్ అవుతూనే, ఇంటర్నెట్ ఉన్నప్పుడు Google Cloud లో బ్యాకప్ అవుతాయి. JSON ఫైల్ బ్యాకప్ & ప్రింటబుల్ పాస్‌బుక్ కూడా ఉన్నాయి."
                    : "Works offline first on your Android phone (PWA or APK), auto-syncs encrypted backups to your Google account when online, and prints A4 borrower passbooks anytime."}
                </p>
              </div>
            </div>

            {/* Interactive Preview Switcher */}
            <div
              id="workflow"
              className="mt-12 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Interactive Sample Preview</p>
                  <h3 className="mt-1 text-xl font-bold text-slate-950">
                    {isTe ? "యాప్ లోపల ఎలా ఉంటుందో ఇప్పుడే చూడండి" : "Inspect how a collection & receipt look inside the app"}
                  </h3>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("collect")}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      previewTab === "collect"
                        ? "bg-white text-slate-950 shadow-xs"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {isTe ? "వసూలు షీట్" : "Line Sheet"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab("receipt")}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      previewTab === "receipt"
                        ? "bg-white text-slate-950 shadow-xs"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {isTe ? "WhatsApp రశీదు" : "WhatsApp Receipt"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab("cashbook")}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      previewTab === "cashbook"
                        ? "bg-white text-slate-950 shadow-xs"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {isTe ? "రోజువారీ క్యాష్‌బుక్" : "Daily Cashbook"}
                  </button>
                </div>
              </div>

              {previewTab === "collect" && (
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Polamuru · Monday Line</span>
                      <span className="tabular-nums font-semibold text-slate-900">Wk 3 / 12</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-950">#1 వెంకటేశ్వరరావు</p>
                        <p className="text-xs text-slate-500">S/o సుబ్బారావు · Due ₹1,000</p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-bold text-emerald-700">Paid ₹1,000</p>
                        <p className="text-xs text-slate-500">Bal: ₹9,000</p>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-950">#2 నాగమణి</p>
                        <p className="text-xs text-slate-500">W/o రాజు · Due ₹500</p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-bold text-amber-700">Short ₹300</p>
                        <p className="text-xs text-slate-500">Unpaid ₹200 tracked</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-semibold text-slate-950">
                      {isTe
                        ? "ఒకే ట్యాప్‌లో షార్ట్ & స్కిప్ లెక్కలు"
                        : "Short & Skip math handled cleanly without calculator mistakes"}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {isTe
                        ? "వెంకటేశ్వరరావు ₹1,000 కట్టగానే బ్యాలెన్స్ ₹9,000 కి మారుతుంది. నాగమణి ₹500 బదులు ₹300 మాత్రమే కడితే, మిగిలిన ₹200 బాకీని గుర్తుంచుకుని గడువును ఆటోమేటిక్‌గా సర్దుబాటు చేస్తుంది."
                        : "Paying ₹1,000 drops the remaining balance accurately to ₹9,000. Partial payments record exact cash collected while keeping the remaining balance honest."}
                    </p>
                    <button
                      type="button"
                      onClick={onStartDemo}
                      className="text-sm font-semibold text-[#0F295C] hover:underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{isTe ? "లైవ్ డెమోలో మీరే ప్రయత్నించండి" : "Try marking a collection in the live 2-Min Demo"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {previewTab === "receipt" && (
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 font-sans text-xs sm:text-sm space-y-1.5 text-slate-800">
                    <p className="font-bold text-slate-950">LineBook Pro · వారం వాయిదా చెల్లింపు రశీదు</p>
                    <p className="text-slate-600">ఖాతాదారు: వెంకటేశ్వరరావు (#1)</p>
                    <p className="text-slate-600">గ్రామం: Polamuru · తేదీ: సోమవారం, 30-11-2026</p>
                    <p className="text-slate-600 tabular-nums">వాయిదా: Wk 3 / 12 · చెల్లించినది: ₹1,000 (నగదు)</p>
                    <p className="font-semibold text-slate-950 tabular-nums">మిగిలిన మొత్తం బాకీ: ₹9,000</p>
                    <p className="pt-1 text-emerald-700 font-medium">
                      ధన్యవాదాలు! మీ చెల్లింపు విజయవంతంగా నమోదైంది.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-semibold text-slate-950">
                      {isTe
                        ? "ఖాతాదారులకు స్పష్టమైన తెలుగు రశీదు"
                        : "Builds immediate trust with borrowers across AP & Telangana"}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {isTe
                        ? "ప్రతి వారం వసూలు చేసిన తర్వాత ఖాతాదారు అడిగే 'ఇంకా ఎంత కట్టాలి?' అనే ప్రశ్న ఉండదు. నేరుగా మీ WhatsApp నుండే పంపవచ్చు."
                        : "Sent straight from your own WhatsApp number—zero SMS charges, zero third-party branding, and clear remaining balance on every message."}
                    </p>
                  </div>
                </div>
              )}

              {previewTab === "cashbook" && (
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 text-sm tabular-nums">
                    <div className="flex justify-between text-slate-600">
                      <span>Opening Bag Cash</span>
                      <span className="font-semibold text-slate-900">₹10,000</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>+ Today Line Collected</span>
                      <span className="font-semibold">₹18,500</span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>- New Loans Given on Line</span>
                      <span className="font-semibold">₹10,000</span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>- Petrol & Tea Expenses</span>
                      <span className="font-semibold">₹350</span>
                    </div>
                    <div className="pt-2.5 border-t border-slate-200 flex justify-between font-bold text-slate-950">
                      <span>Closing Cash in Hand</span>
                      <span>₹18,150</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-semibold text-slate-950">
                      {isTe
                        ? "రోజు ముగింపులో ఖచ్చితమైన బ్యాగ్ క్యాష్ లెక్క"
                        : "Know exact bag cash & home-taken profit every evening"}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {isTe
                        ? "వసూలు చేసిన డబ్బు నుండి కొత్త అప్పులు, ఖర్చులు తీసివేసి చేతిలో ఎంత నగదు ఉండాలో చూపుతుంది."
                        : "Reconciles cash vs PhonePe UPI collections, petrol expenses, and new loans handed out in the field."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. Paper Notebook Comparison + Shareable Telugu/Tenglish Posters */}
        <section id="posters" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
                {isTe
                  ? "పేపర్ బుక్ vs LineBook Pro"
                  : "Why lenders are switching from paper books"}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {isTe
                  ? "పశ్చిమ & తూర్పు గోదావరి ప్రాంతాల్లో రోజువారీ మరియు వారం లైన్ల కోసం ప్రత్యేకంగా రూపొందించబడింది."
                  : "Designed directly alongside working weekly line lenders in the Godavari belt."}
              </p>

              <div className="mt-6 border border-slate-200 rounded-xl bg-white overflow-hidden">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Area</th>
                      <th className="py-3 px-4 font-semibold">Paper Book</th>
                      <th className="py-3 px-4 font-semibold text-[#0F295C]">LineBook Pro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-3 px-4 font-medium text-slate-900">Short / Skip</td>
                      <td className="py-3 px-4 text-slate-500">Manual erasing</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">Auto tracked</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-medium text-slate-900">Receipts</td>
                      <td className="py-3 px-4 text-slate-500">No proof</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">Telugu WhatsApp</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-medium text-slate-900">Lost Phone</td>
                      <td className="py-3 px-4 text-slate-500">Book lost forever</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">Google Backup</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-medium text-slate-900">Village Signal</td>
                      <td className="py-3 px-4 text-slate-500">Pen & paper</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">100% Offline</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex items-end justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-xl font-bold text-slate-950">
                    {isTe
                      ? "తెలుగు / టెంగ్లీష్ షేరబుల్ పోస్టర్లు"
                      : "Shareable Tenglish Marketing Posters"}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600">
                    {isTe
                      ? "మీ ఫైనాన్స్ గ్రూపుల్లో లేదా WhatsApp స్టేటస్‌లో షేర్ చేయడానికి సిద్ధంగా ఉన్న పోస్టర్లు."
                      : "Ready to download and forward in WhatsApp Status, Instagram, or lender groups."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {posters.map((poster) => (
                  <div
                    key={poster.id}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[3/4] bg-slate-100 overflow-hidden">
                      {!failedPosters[poster.id] ? (
                        <img
                          src={poster.src}
                          alt={poster.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedPosters((prev) => ({ ...prev, [poster.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-900 text-white">
                          <p className="font-bold text-sm">{poster.title}</p>
                          <p className="mt-1 text-xs text-slate-300">{poster.caption}</p>
                        </div>
                      )}
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-950">{poster.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{poster.caption}</p>
                      </div>
                      <a
                        href={poster.src}
                        download={poster.filename}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isTe ? "డౌన్‌లోడ్" : "Download"}</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Pricing + Validated WhatsApp Lead Capture */}
        <section id="pricing" className="border-t border-slate-200 bg-white py-14 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
                {isTe
                  ? "సులభమైన ధరలు — నెలవారీ దాచిన ఛార్జీలు లేవు"
                  : "Simple, honest pricing with 2-Min Free Demo first"}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                {isTe
                  ? "ముందు ఉచిత డెమో ప్రయత్నించండి. మీకు నచ్చితేనే PhonePe / UPI ద్వారా యాక్టివేట్ చేసుకోండి."
                  : "Try the full live app for 2 minutes before paying a single rupee. Activate instantly via WhatsApp."}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  item: plan6M,
                  featured: false,
                  points: isTe
                    ? ["అన్ని ఆఫ్‌లైన్ & WhatsApp ఫీచర్లు", "Google Cloud & JSON బ్యాకప్", "6 నెలల పూర్తి యాక్సెస్"]
                    : ["All offline & WhatsApp receipt tools", "Google Cloud & JSON backup", "Full 180-day access"],
                },
                {
                  item: plan12M,
                  featured: true,
                  points: isTe
                    ? ["రోజుకు ₹7 కంటే తక్కువ (₹599 ఆదా)", "ప్రింటబుల్ పాస్‌బుక్ & రిపోర్ట్స్", "ప్రాధాన్యత WhatsApp సపోర్ట్"]
                    : ["Under ₹7/day (save ₹599 vs 6M)", "Printable A4 passbooks & reports", "Priority WhatsApp onboarding"],
                },
                {
                  item: planCustom,
                  featured: false,
                  points: isTe
                    ? ["మీ సొంత లోగో & బిజినెస్ పేరు", "ప్రైవేట్ Android APK బిల్డ్", "మల్టీ-లైన్ / వర్కర్ సెటప్"]
                    : ["Your own business name & emblem", "Private branded Android APK", "Custom village & worker rules"],
                },
              ].map(({ item, featured, points }) => (
                <div
                  key={item.id}
                  className={`rounded-xl p-6 flex flex-col justify-between ${
                    featured
                      ? "border-2 border-[#0F295C] bg-[#F8FAFC]"
                      : "border border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-950">
                        {isTe ? item.nameTe : item.nameEn}
                      </h3>
                      {featured && (
                        <span className="text-xs font-bold text-[#B45309] whitespace-nowrap">
                          {isTe ? "అత్యధిక ఆదా" : "Best Value"}
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-slate-950 tabular-nums">
                        {item.priceLabel}
                      </span>
                      <span className="text-xs text-slate-500">
                        {isTe ? item.periodLabelTe : item.periodLabelEn}
                      </span>
                    </div>

                    <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                      {points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setLeadPlan(`${item.nameEn} (${item.priceLabel})`);
                      const el = document.getElementById("lead-form");
                      el?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`mt-6 w-full min-h-[44px] py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      featured
                        ? "bg-[#0F295C] hover:bg-[#173B80] text-white"
                        : "border border-slate-300 bg-white hover:bg-slate-50 text-slate-900"
                    }`}
                  >
                    {isTe ? `${item.priceLabel} ఎంచుకోండి` : `Select ${item.nameEn}`}
                  </button>
                </div>
              ))}
            </div>

            {/* Validated Lead Inquiry / Callback Form */}
            <div
              id="lead-form"
              className="mt-12 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              <div className="lg:col-span-5">
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-slate-950">
                  {isTe
                    ? "మీ ఫోన్‌లో సెటప్ సహాయం కావాలా?"
                    : "Want a Telugu Walkthrough or Activation Key?"}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {isTe
                    ? "మీ పేరు మరియు WhatsApp నంబర్ ఇవ్వండి. మీ ఏరియా లైన్ ప్రకారం తెలుగులో డెమో వీడియో మరియు యాక్టివేషన్ వివరాలు పంపుతాము."
                    : "Enter your name, WhatsApp number, and town/mandal. We send a 2-minute Tenglish video guide and help transfer your paper register."}
                </p>
                <div className="mt-4 pt-4 border-t border-slate-200 text-xs text-slate-600 space-y-1">
                  <p>
                    Direct WhatsApp: <strong className="text-slate-950">{OWNER_WHATSAPP_DISPLAY}</strong>
                  </p>
                  <p>Focus Region: West & East Godavari, Andhra Pradesh & Telangana</p>
                </div>
              </div>

              <form onSubmit={handleLeadSubmit} className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="promo-lead-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isTe ? "మీ పేరు / ఫైనాన్స్ పేరు *" : "Your Name / Finance Name *"}
                    </label>
                    <input
                      id="promo-lead-name"
                      type="text"
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      placeholder={isTe ? "ఉదా: శ్రీనివాస ఫైనాన్స్" : "e.g. Srinivasa Finance"}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-950 focus:outline-2 focus:outline-[#0F295C]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="promo-lead-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isTe ? "10-అంకెల WhatsApp నంబర్ *" : "10-Digit WhatsApp Number *"}
                    </label>
                    <input
                      id="promo-lead-phone"
                      type="tel"
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                      placeholder="98480 12345"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-950 tabular-nums focus:outline-2 focus:outline-[#0F295C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="promo-lead-area"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isTe ? "పట్టణం / గ్రామం / జిల్లా" : "Town / Mandal / District"}
                    </label>
                    <input
                      id="promo-lead-area"
                      type="text"
                      value={leadArea}
                      onChange={(e) => setLeadArea(e.target.value)}
                      placeholder={isTe ? "ఉదా: భీమవరం / తణుకు / రాజమండ్రి" : "e.g. Bhimavaram / Tanuku / Eluru"}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-950 focus:outline-2 focus:outline-[#0F295C]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="promo-lead-plan"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isTe ? "ప్లాన్" : "Interested Plan"}
                    </label>
                    <select
                      id="promo-lead-plan"
                      value={leadPlan}
                      onChange={(e) => setLeadPlan(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-950 focus:outline-2 focus:outline-[#0F295C]"
                    >
                      <option value="2-Min Free Demo First">2-Min Free Demo First</option>
                      <option value="6 Months Plan (₹1,599)">6 Months Plan (₹1,599)</option>
                      <option value="12 Months Plan (₹2,599)">12 Months Plan (₹2,599)</option>
                      <option value="Custom App Plan (₹4,999+)">Custom App Plan (₹4,999+)</option>
                    </select>
                  </div>
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-semibold text-rose-700">
                    {formError}
                  </p>
                )}

                {submittedWaUrl && (
                  <div
                    role="status"
                    className="p-3.5 rounded-lg border border-emerald-300 bg-emerald-50 text-xs sm:text-sm text-emerald-950 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      {isTe
                        ? "వివరాలు సిద్ధమయ్యాయి! WhatsApp తెరుచుకోకపోతే ఇక్కడ నొక్కండి:"
                        : "Inquiry ready! If WhatsApp did not open automatically, tap here:"}
                    </span>
                    <a
                      href={submittedWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline text-emerald-800 whitespace-nowrap"
                    >
                      Open WhatsApp Now
                    </a>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0F295C] hover:bg-[#173B80] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {isTe ? "WhatsApp లో వివరాలు పంపండి" : "Send Inquiry on WhatsApp"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onStartDemo}
                    className="min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isTe ? "లేదా 2 ని. డెమో తెరవండి" : "Or Launch 2-Min Demo"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-[#F8FAFC] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <span className="font-serif font-bold text-slate-900 text-sm">LineBook Pro</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>WhatsApp Support: {OWNER_WHATSAPP_DISPLAY}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onStartDemo}
              className="hover:text-slate-950 underline underline-offset-4 cursor-pointer"
            >
              {isTe ? "2 ని. ఉచిత డెమో" : "2-Min Free Demo"}
            </button>
            <button
              type="button"
              onClick={onOpenPinLogin}
              className="inline-flex items-center gap-1 hover:text-slate-950 underline underline-offset-4 cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>{isTe ? "PIN లాగిన్" : "PIN Login"}</span>
            </button>
            <span>
              {isTe
                ? "మీ డేటా మీ ఫోన్‌లో మాత్రమే సురక్షితం"
                : "Offline phone storage · Optional Google backup"}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
