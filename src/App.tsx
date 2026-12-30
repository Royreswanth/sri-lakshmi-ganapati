import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Sparkles, ArrowRight } from "lucide-react";
import { PinScreen } from "./components/PinScreen";
import { HeaderNav } from "./components/HeaderNav";
import { BottomTabBar, TabType } from "./components/BottomTabBar";
import { HomeTab } from "./components/HomeTab";
import { CollectTab } from "./components/CollectTab";
import { BorrowersTab } from "./components/BorrowersTab";
import type { SettingsSection } from "./components/SettingsTab";
import { usePageBack } from "./hooks/usePageBack";

const ReportsTab = lazy(() =>
  import("./components/ReportsTab").then((m) => ({ default: m.ReportsTab }))
);
const CalendarTab = lazy(() =>
  import("./components/CalendarTab").then((m) => ({ default: m.CalendarTab }))
);
const CalculatorTab = lazy(() =>
  import("./components/CalculatorTab").then((m) => ({ default: m.CalculatorTab }))
);
const CashbookTab = lazy(() =>
  import("./components/CashbookTab").then((m) => ({ default: m.CashbookTab }))
);
const ExpensesTab = lazy(() =>
  import("./components/ExpensesTab").then((m) => ({ default: m.ExpensesTab }))
);
const SettingsTab = lazy(() =>
  import("./components/SettingsTab").then((m) => ({ default: m.SettingsTab }))
);

import {
  Borrower,
  Village,
  CollectionRecord,
  ExpenseItem,
  NewLoanLogItem,
  PersonalUseItem,
  CashOpeningMap,
  BusinessProfile,
  Language,
  ThemeMode,
} from "./types";
import {
  DB,
  STORAGE_KEYS,
  DEFAULT_PROFILE,
  isUntouchedDemoData,
  clearAllAppData,
} from "./utils/storage";
import { getTodayStr } from "./utils/dateUtils";
import {
  PaidOrFreePlanId,
  applyActivationToProfile,
  applyCloudLicenseToProfile,
  applyDeviceGrantToProfile,
  determineLegacyProfileAction,
  evaluateSubscriptionAccess,
  getOrCreateDeviceId,
  isOwnerAdminEmail,
} from "./utils/licenseUtils";
import {
  DEMO_ACTIVE_KEY,
  DEMO_PREVIEW_DURATION_SECONDS,
  DEMO_STARTED_AT_KEY,
  DEMO_USED_KEY,
  formatDemoCountdown,
  getRemainingDemoSeconds,
  shouldOfferDemoPreview,
} from "./utils/demoPreviewUtils";
import {
  InMemorySampleRepository,
  createInMemorySampleRepository,
} from "./utils/sampleRepository";
import {
  GoogleVaultUser,
  checkAndAutoBackup,
  checkMyCloudLicense,
  checkMyDeviceGrant,
  getCurrentGoogleUser,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
} from "./services/firebaseBackup";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { SubscriptionPaywall } from "./components/SubscriptionPaywall";
import { LaunchSkeleton } from "./components/LaunchSkeleton";
import { PROMO_SEEN_KEY, shouldShowPublicPromo } from "./utils/promoUtils";
import { isNativeAndroidApk } from "./utils/platformUtils";
import { getBrowserLedgerRepository } from "./utils/ledgerRepository";

const PublicPromoPage = lazy(() =>
  import("./components/PublicPromoPage").then((m) => ({ default: m.PublicPromoPage }))
);

interface ToastState {
  msg: string;
  type: "success" | "error" | "info";
}

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<TabType>("home");

  // Core Data Stores (backed by existing slg_* keys for 100% zero data loss)
  const [data, setData] = useState<{
    villages: Village[];
    borrowers: Record<string, Borrower[]>;
  }>(() => DB.get(STORAGE_KEYS.DATA, { villages: [], borrowers: {} }));

  const [collections, setCollections] = useState<Record<string, CollectionRecord>>(
    () => DB.get(STORAGE_KEYS.COLS, {})
  );

  const [expenses, setExpenses] = useState<ExpenseItem[]>(() =>
    DB.get(STORAGE_KEYS.EXP, [])
  );

  const [pin, setPin] = useState<string>(() => DB.get(STORAGE_KEYS.PIN, "1234"));

  const [newLoansLog, setNewLoansLog] = useState<NewLoanLogItem[]>(() =>
    DB.get(STORAGE_KEYS.NEW_LOANS, [])
  );

  const [personalLog, setPersonalLog] = useState<PersonalUseItem[]>(() =>
    DB.get(STORAGE_KEYS.PERSONAL, [])
  );

  const [openingBalances, setOpeningBalances] = useState<CashOpeningMap>(() =>
    DB.get(STORAGE_KEYS.CASH_OPENING, {})
  );

  const [profile, setProfile] = useState<BusinessProfile>(() =>
    DB.get(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE)
  );

  const [lang, setLang] = useState<Language>(() =>
    DB.get(STORAGE_KEYS.LANG, "te")
  );

  const [theme, setTheme] = useState<ThemeMode>(() =>
    DB.get(STORAGE_KEYS.THEME, "light")
  );

  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [googleUser, setGoogleUser] = useState<GoogleVaultUser | null>(() =>
    getCurrentGoogleUser()
  );
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [checkingCloudLicense, setCheckingCloudLicense] = useState(false);
  const [checkingDeviceGrant, setCheckingDeviceGrant] = useState(false);
  const [demoActive, setDemoActive] = useState(false);
  const [demoSecondsLeft, setDemoSecondsLeft] = useState(
    DEMO_PREVIEW_DURATION_SECONDS
  );
  const [promoDismissed, setPromoDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PROMO_SEEN_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [forcePromo, setForcePromo] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get("promo") === "1";
    } catch {
      return false;
    }
  });
  const [paywallCloudError, setPaywallCloudError] = useState<{
    message: string;
    unauthorizedDomain?: string;
  } | null>(null);
  const [settingsSectionReq, setSettingsSectionReq] = useState<{
    section: SettingsSection;
    nonce: number;
  } | null>(null);
  const [reportsViewReq, setReportsViewReq] = useState<{
    view: "summary" | "recordBook" | "weeks" | "villages";
    nonce: number;
  } | null>(null);
  const [hasBackup, setHasBackup] = useState<boolean>(() => {
    try {
      return Boolean(
        localStorage.getItem("slg_last_cloud_backup") ||
          localStorage.getItem("slg_local_backup_at") ||
          getCurrentGoogleUser()
      );
    } catch {
      return false;
    }
  });

  // Isolated in-memory repository for 2-Min Free Demo (never writes to live localStorage)
  const sampleRepoRef = useRef<InMemorySampleRepository | null>(null);

  // Toast notification
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUnlockApp = () => {
    setUnlocked(true);
  };

  const settingsSubBackRef = useRef<(() => boolean) | null>(null);

  const handleUniversalBack = () => {
    if (tab === "settings" && settingsSubBackRef.current?.()) {
      return;
    }
    setTab("home");
  };

  usePageBack({
    canGoBack: tab !== "home",
    onBack: handleUniversalBack,
    enabled: unlocked,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const navigateToTab = (
    targetTab: TabType,
    settingsSection?: SettingsSection,
    reportsView?: "summary" | "recordBook" | "weeks" | "villages"
  ) => {
    setTab(targetTab);
    if (targetTab === "settings") {
      setSettingsSectionReq({
        section: settingsSection || "main",
        nonce: Date.now(),
      });
    }
    if (targetTab === "reports") {
      setReportsViewReq({
        view: reportsView || "summary",
        nonce: Date.now(),
      });
    }
  };

  const showToast = (
    msg: string,
    type: "success" | "error" | "info" = "success"
  ) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ msg, type });
    toastTimerRef.current = setTimeout(
      () => setToast(null),
      type === "error" ? 4000 : 2800
    );
  };

  // 3-Minute Auto-lock on inactivity
  useEffect(() => {
    if (!unlocked) return;
    let timer: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setUnlocked(false);
      }, 180000); // 3 minutes
    };

    const events = ["touchstart", "mousemove", "keydown", "click"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [unlocked]);

  // Subscribe to Firebase Google Auth state
  useEffect(() => {
    const unsubscribe = subscribeAuthState((user) => {
      setGoogleUser(user);
      if (user) {
        setHasBackup(true);
      }
    });
    return unsubscribe;
  }, []);

  const clearDemoProgress = (markUsed = true) => {
    // Discard isolated in-memory sample repo WITHOUT ever wiping real localStorage keys
    sampleRepoRef.current = null;
    try {
      localStorage.removeItem(DEMO_ACTIVE_KEY);
      localStorage.removeItem(DEMO_STARTED_AT_KEY);
      if (markUsed) {
        localStorage.setItem(DEMO_USED_KEY, "true");
      }
    } catch {}
    // Restore live data from real storage cleanly
    setData(DB.get(STORAGE_KEYS.DATA, { villages: [], borrowers: {} }));
    setCollections(DB.get(STORAGE_KEYS.COLS, {}));
    setExpenses(DB.get(STORAGE_KEYS.EXP, []));
    setNewLoansLog(DB.get(STORAGE_KEYS.NEW_LOANS, []));
    setPersonalLog(DB.get(STORAGE_KEYS.PERSONAL, []));
    setOpeningBalances(DB.get(STORAGE_KEYS.CASH_OPENING, {}));
    setHasBackup(Boolean(googleUser));
    setDemoActive(false);
    setTab("home");
  };

  // Check Firestore /device_grants/{deviceId} so lenders can unlock in 1 tap without typing a key or Google Sign-In
  const handleCheckDeviceGrant = async (silent = false) => {
    if (
      !silent &&
      typeof navigator !== "undefined" &&
      navigator.onLine === false
    ) {
      showToast(
        lang === "te"
          ? "ఇంటర్నెట్ లేదు — ఆన్‌లైన్‌లో ఉన్నప్పుడు నొక్కండి లేదా Activation Key వాడండి"
          : "Offline — connect to internet for 1-Tap Unlock or use an Activation Key",
        "info"
      );
      return;
    }
    setCheckingDeviceGrant(true);
    try {
      const grant = await checkMyDeviceGrant(deviceId);
      if (grant) {
        let wasDemo = demoActive;
        try {
          if (localStorage.getItem(DEMO_ACTIVE_KEY) === "true") {
            wasDemo = true;
          }
        } catch {}

        if (grant.status === "active") {
          if (wasDemo) {
            clearDemoProgress(true);
          } else {
            try {
              localStorage.setItem(DEMO_USED_KEY, "true");
            } catch {}
          }
        }

        setProfile((prev) => {
          const next = applyDeviceGrantToProfile(prev, grant);
          DB.set(STORAGE_KEYS.PROFILE, next);
          return next;
        });

        if (!silent) {
          showToast(
            grant.status === "revoked"
              ? lang === "te"
                ? "లైసెన్స్ నిలిపివేయబడింది"
                : "License suspended by admin"
              : lang === "te"
              ? "డివైస్ అనుమతి ధృవీకరించబడింది! యాప్ అన్‌లాక్ అయింది ✓"
              : "Device approved! App unlocked ✓",
            grant.status === "revoked" ? "error" : "success"
          );
        }
      } else if (!silent) {
        showToast(
          lang === "te"
            ? "ఇంకా అడ్మిన్ అనుమతి రాలేదు. పేమెంట్ తర్వాత WhatsApp లో మీ Device ID పంపండి."
            : "Not approved yet. Send your Device ID on WhatsApp after payment.",
          "info"
        );
      }
    } catch (err) {
      console.warn("Device grant check failed:", err);
      if (!silent) {
        showToast(
          lang === "te"
            ? "అనుమతి తనిఖీ విఫలమైంది (ఇంటర్నెట్ తనిఖీ చేయండి)"
            : "Could not check approval. Please check internet.",
          "error"
        );
      }
    } finally {
      setCheckingDeviceGrant(false);
    }
  };

  // Check Firestore /licenses whenever a verified non-admin Google user signs in
  const handleCheckCloudLicense = async (silent = false) => {
    if (!googleUser?.emailVerified) return;
    if (isOwnerAdminEmail(googleUser.email, googleUser.emailVerified)) return;
    setCheckingCloudLicense(true);
    try {
      const cloudLic = await checkMyCloudLicense(deviceId);
      if (cloudLic) {
        let wasDemo = demoActive;
        try {
          if (localStorage.getItem(DEMO_ACTIVE_KEY) === "true") {
            wasDemo = true;
          }
        } catch {}

        if (cloudLic.status === "active") {
          if (wasDemo) {
            clearDemoProgress(true);
          } else {
            try {
              localStorage.setItem(DEMO_USED_KEY, "true");
            } catch {}
          }
        }

        setProfile((prev) => {
          const next = applyCloudLicenseToProfile(prev, cloudLic, deviceId);
          DB.set(STORAGE_KEYS.PROFILE, next);
          return next;
        });
        if (!silent) {
          showToast(
            cloudLic.status === "revoked"
              ? lang === "te"
                ? "లైసెన్స్ నిలిపివేయబడింది"
                : "License suspended by admin"
              : lang === "te"
              ? "క్లౌడ్ సబ్‌స్క్రిప్షన్ ధృవీకరించబడింది ✓"
              : "Cloud subscription verified ✓",
            cloudLic.status === "revoked" ? "error" : "success"
          );
        }
      } else if (!silent) {
        showToast(
          lang === "te"
            ? "ఈ Google ఖాతాకు యాక్టివ్ సబ్‌స్క్రిప్షన్ లేదు"
            : "No active cloud license found for this email yet",
          "info"
        );
      }
    } catch (err) {
      console.warn("Cloud license check failed:", err);
      if (!silent) {
        showToast(
          lang === "te" ? "క్లౌడ్ లైసెన్స్ తనిఖీ విఫలమైంది" : "Could not check cloud license",
          "error"
        );
      }
    } finally {
      setCheckingCloudLicense(false);
    }
  };

  useEffect(() => {
    if (googleUser?.emailVerified) {
      if (isOwnerAdminEmail(googleUser.email, googleUser.emailVerified)) {
        try {
          if (demoActive || localStorage.getItem(DEMO_ACTIVE_KEY) === "true") {
            clearDemoProgress(true);
          }
        } catch {}
      } else {
        void handleCheckCloudLicense(true);
      }
    }
  }, [googleUser?.uid, googleUser?.emailVerified]);

  const handlePaywallGoogleSignIn = async () => {
    setGoogleSigningIn(true);
    setPaywallCloudError(null);
    try {
      const res = await signInWithGoogle();
      if (res.success && res.user) {
        setGoogleUser(res.user);
        setPaywallCloudError(null);
        showToast(res.message, "success");
      } else {
        setPaywallCloudError({
          message: res.message,
          unauthorizedDomain: res.unauthorizedDomain,
        });
        showToast(res.message, "error");
      }
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handlePaywallGoogleSignOut = async () => {
    await signOutGoogle();
    setGoogleUser(null);
    setPaywallCloudError(null);
    showToast(lang === "te" ? "లాగ్‌అవుట్ అయింది" : "Signed out", "info");
  };

  const handleActivateKeySuccess = (params: {
    plan: PaidOrFreePlanId;
    expiresAt: string;
    licenseKey: string;
  }) => {
    let wasDemo = demoActive;
    try {
      if (localStorage.getItem(DEMO_ACTIVE_KEY) === "true") {
        wasDemo = true;
      }
    } catch {}
    if (wasDemo) {
      clearDemoProgress(true);
    } else {
      try {
        localStorage.setItem(DEMO_USED_KEY, "true");
      } catch {}
    }

    const nextProfile = applyActivationToProfile(profile, {
      plan: params.plan,
      expiresAt: params.expiresAt,
      licenseKey: params.licenseKey,
      deviceId,
      activatedBy: "activation_key",
    });
    handleUpdateProfile(nextProfile);
    showToast(
      lang === "te"
        ? `యాక్టివేట్ అయింది! (${params.expiresAt} వరకు) ✓`
        : `Subscription Activated until ${params.expiresAt} ✓`,
      "success"
    );
  };

  // Trigger / resume one-time 2-Minute Demo Preview on first unlock + auto-check Device Grant approval
  useEffect(() => {
    if (!unlocked) return;

    const accessNow = evaluateSubscriptionAccess({
      profile,
      userEmail: googleUser?.email,
      emailVerified: googleUser?.emailVerified,
    });

    if (
      accessNow.reason !== "owner_admin" &&
      accessNow.reason !== "lifetime_free" &&
      (typeof navigator === "undefined" || navigator.onLine !== false)
    ) {
      void handleCheckDeviceGrant(true);
    }

    if (accessNow.allowed) {
      let wasDemo = demoActive;
      try {
        if (localStorage.getItem(DEMO_ACTIVE_KEY) === "true") {
          wasDemo = true;
        }
      } catch {}
      if (wasDemo) {
        clearDemoProgress(true);
      }
      return;
    }

    let isActiveFlag = false;
    let startedAtMs = 0;
    let demoUsed = false;
    try {
      isActiveFlag = localStorage.getItem(DEMO_ACTIVE_KEY) === "true";
      startedAtMs = Number(localStorage.getItem(DEMO_STARTED_AT_KEY) || "0");
      demoUsed = localStorage.getItem(DEMO_USED_KEY) === "true";
    } catch {}

    if (isActiveFlag) {
      const remaining = getRemainingDemoSeconds(startedAtMs, Date.now());
      if (remaining > 0) {
        if (!sampleRepoRef.current) {
          const repo = createInMemorySampleRepository(getTodayStr(), startedAtMs);
          sampleRepoRef.current = repo;
          const snap = repo.getSnapshot();
          setData({ villages: snap.villages, borrowers: snap.borrowers });
          setCollections(snap.collections);
          setExpenses(snap.expenses);
          setNewLoansLog(snap.newLoansLog);
          setPersonalLog(snap.personalLog);
          setOpeningBalances(snap.openingBalances);
        }
        setDemoActive(true);
        setDemoSecondsLeft(remaining);
      } else {
        clearDemoProgress(true);
        showToast(
          lang === "te"
            ? "2 నిమిషాల డెమో సమయం ముగిసింది — కొనసాగించడానికి ప్లాన్ ఎంచుకోండి"
            : "2-minute free preview ended — choose a plan to continue",
          "info"
        );
      }
      return;
    }

    const hasExistingRealData =
      Object.values(data.borrowers || {}).flat().length > 0 ||
      Object.keys(collections || {}).length > 0 ||
      (expenses || []).length > 0 ||
      (newLoansLog || []).length > 0 ||
      (personalLog || []).length > 0;

    if (
      shouldOfferDemoPreview({
        access: accessNow,
        hasExistingRealData,
        demoUsed,
      })
    ) {
      const startedAt = Date.now();
      const repo = createInMemorySampleRepository(getTodayStr(), startedAt);
      sampleRepoRef.current = repo;
      const snap = repo.getSnapshot();
      setData({ villages: snap.villages, borrowers: snap.borrowers });
      setCollections(snap.collections);
      setExpenses(snap.expenses);
      setNewLoansLog(snap.newLoansLog);
      setPersonalLog(snap.personalLog);
      setOpeningBalances(snap.openingBalances);

      try {
        localStorage.setItem(DEMO_ACTIVE_KEY, "true");
        localStorage.setItem(DEMO_STARTED_AT_KEY, String(startedAt));
      } catch {}

      setDemoActive(true);
      setDemoSecondsLeft(DEMO_PREVIEW_DURATION_SECONDS);
      showToast(
        lang === "te"
          ? "2 నిమిషాల ఉచిత డెమో ప్రారంభమైంది — అన్ని ఫీచర్లు చూడండి!"
          : "2-Minute Free Demo started — explore all features!",
        "info"
      );
    }
  }, [unlocked]);

  // Countdown tick while 2-Minute Demo Preview is running
  useEffect(() => {
    if (!unlocked || !demoActive) return;

    const tick = () => {
      let startedAtMs = 0;
      try {
        startedAtMs = Number(localStorage.getItem(DEMO_STARTED_AT_KEY) || "0");
      } catch {}
      const remaining = getRemainingDemoSeconds(startedAtMs, Date.now());
      setDemoSecondsLeft(remaining);
      if (remaining <= 0) {
        clearDemoProgress(true);
        showToast(
          lang === "te"
            ? "2 నిమిషాల డెమో సమయం ముగిసింది — కొనసాగించడానికి ప్లాన్ ఎంచుకోండి"
            : "2-Minute demo ended — choose a plan to continue",
          "info"
        );
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [unlocked, demoActive, lang]);

  // Auto-backup to Firebase Cloud on app unlock / session start (only when genuinely subscribed, never during demo)
  useEffect(() => {
    if (unlocked && !demoActive) {
      const accessNow = evaluateSubscriptionAccess({
        profile,
        userEmail: googleUser?.email,
        emailVerified: googleUser?.emailVerified,
      });
      if (accessNow.allowed) {
        checkAndAutoBackup();
      }
    }
  }, [unlocked, demoActive, profile.subscriptionStatus, googleUser?.uid]);

  const getRepoNs = () => ({
    businessId: "default_biz",
    userId: googleUser?.uid || "local_owner",
    deviceId,
  });

  const mirrorToIndexedDb = (
    writes: Record<string, unknown>,
    action: string,
    reason?: string
  ) => {
    if (demoActive) return;
    void getBrowserLedgerRepository()
      .commitLedgerMutation({
        ns: getRepoNs(),
        writes,
        action,
        reason,
      })
      .catch((err) => {
        console.warn("IndexedDB mirror commit warning:", err);
      });
  };

  // Update Handlers: route demo mutations strictly to in-memory repository (zero live writes during sample mode)
  const handleUpdateData = (newData: {
    villages: Village[];
    borrowers: Record<string, Borrower[]>;
  }) => {
    setData(newData);
    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.setData(newData);
      return;
    }
    DB.set(STORAGE_KEYS.DATA, newData);
    mirrorToIndexedDb({ [STORAGE_KEYS.DATA]: newData }, "update_data", "Villages/Borrowers updated");
  };

  const handleSaveCollection = (
    col: CollectionRecord,
    updatedBorrowers: Record<string, Borrower[]>
  ) => {
    const colKey = `${col.villageId}_${col.date}`;
    const newCols = { ...collections, [colKey]: col };
    setCollections(newCols);

    const newData = { ...data, borrowers: updatedBorrowers };
    setData(newData);

    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.saveCollection(col, updatedBorrowers);
      return;
    }

    DB.set(STORAGE_KEYS.COLS, newCols);
    DB.set(STORAGE_KEYS.DATA, newData);
    mirrorToIndexedDb(
      { [STORAGE_KEYS.COLS]: newCols, [STORAGE_KEYS.DATA]: newData },
      "save_collection",
      `Collection saved for ${col.villageName} (${col.date})`
    );

    // Auto-backup to Firebase Cloud in background (never during demo preview)
    checkAndAutoBackup(true);
  };

  const handleUpdatePin = (newPin: string) => {
    setPin(newPin);
    if (demoActive) return;
    DB.set(STORAGE_KEYS.PIN, newPin);
  };

  const handleUpdateProfile = (newProfile: BusinessProfile) => {
    setProfile(newProfile);
    if (demoActive) return;
    DB.set(STORAGE_KEYS.PROFILE, newProfile);
  };

  const handleToggleLang = () => {
    const nextLang = lang === "en" ? "te" : "en";
    setLang(nextLang);
    DB.set(STORAGE_KEYS.LANG, nextLang);
    showToast(nextLang === "te" ? "భాష: తెలుగు" : "Language: English", "info");
  };

  const handleToggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    DB.set(STORAGE_KEYS.THEME, nextTheme);
  };

  const handleRecordPersonalUse = (amt: number, note: string) => {
    const item: PersonalUseItem = {
      id: `p${Date.now()}`,
      amt,
      note,
      date: getTodayStr(),
    };
    const updated = [item, ...personalLog];
    setPersonalLog(updated);
    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.addPersonalUse(item);
      showToast(lang === "te" ? "నమూనా డెమోలో నమోదైంది" : "Recorded in sample demo", "info");
      return;
    }
    DB.set(STORAGE_KEYS.PERSONAL, updated);
    mirrorToIndexedDb({ [STORAGE_KEYS.PERSONAL]: updated }, "record_personal_use", note || "Personal use");
    showToast(lang === "te" ? "సొంత ఖర్చు నమోదైంది ✓" : "Personal use recorded ✓", "success");
  };

  const handleAddNewLoanLog = (item: NewLoanLogItem) => {
    const updated = [item, ...newLoansLog];
    setNewLoansLog(updated);
    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.addNewLoanLog(item);
      return;
    }
    DB.set(STORAGE_KEYS.NEW_LOANS, updated);
    mirrorToIndexedDb({ [STORAGE_KEYS.NEW_LOANS]: updated }, "add_new_loan_log", item.borrowerName);

    // Auto-backup to Firebase Cloud in background (never during demo preview)
    checkAndAutoBackup(true);
  };

  const handleAddExpense = (expense: ExpenseItem) => {
    const updated = [expense, ...expenses];
    setExpenses(updated);
    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.addExpense(expense);
      showToast(lang === "te" ? "నమూనా డెమోలో ఖర్చు నమోదైంది" : "Expense recorded in sample demo", "info");
      return;
    }
    DB.set(STORAGE_KEYS.EXP, updated);
    mirrorToIndexedDb({ [STORAGE_KEYS.EXP]: updated }, "add_expense", expense.desc);
    showToast(lang === "te" ? "లైన్ ఖర్చు నమోదైంది ✓" : "Line expense saved ✓", "success");
  };

  const handleDeleteExpense = (id: number) => {
    const updated = expenses.filter((e) => e.id !== id);
    setExpenses(updated);
    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.deleteExpense(id);
      showToast(lang === "te" ? "ఖర్చు తొలగించబడింది" : "Expense deleted", "info");
      return;
    }
    DB.set(STORAGE_KEYS.EXP, updated);
    mirrorToIndexedDb({ [STORAGE_KEYS.EXP]: updated }, "delete_expense", `Expense #${id}`);
    showToast(lang === "te" ? "ఖర్చు తొలగించబడింది" : "Expense deleted", "info");
  };

  const handleUpdateOpeningBalance = (dateStr: string, amount: number) => {
    const next = { ...openingBalances, [dateStr]: amount };
    setOpeningBalances(next);
    if (demoActive && sampleRepoRef.current) {
      sampleRepoRef.current.setOpeningBalance(dateStr, amount);
      showToast(lang === "te" ? "నమూనా డెమోలో సేవ్ అయింది" : "Updated in sample demo", "info");
      return;
    }
    DB.set(STORAGE_KEYS.CASH_OPENING, next);
    mirrorToIndexedDb({ [STORAGE_KEYS.CASH_OPENING]: next }, "update_opening_balance", dateStr);
    showToast(
      lang === "te" ? "ప్రారంభ నగదు సేవ్ అయింది ✓" : "Opening bag cash updated ✓",
      "success"
    );
  };

  // Auto-clean strictly untouched preview seed data AND grandfather pre-SaaS existing real ledgers (Dad's live app)
  useEffect(() => {
    let wasDemo = false;
    if (isUntouchedDemoData(data, collections, expenses, newLoansLog, personalLog)) {
      wasDemo = true;
      const emptyLedger = { villages: [], borrowers: {} };
      setData(emptyLedger);
      DB.set(STORAGE_KEYS.DATA, emptyLedger);
    }

    const hasExistingRealData =
      !wasDemo &&
      (Object.values(data.borrowers || {}).flat().length > 0 ||
        Object.keys(collections || {}).length > 0 ||
        (expenses || []).length > 0);

    let rawProfileJson: string | null = null;
    try {
      rawProfileJson = localStorage.getItem(STORAGE_KEYS.PROFILE);
    } catch {
      rawProfileJson = null;
    }

    const legacyAction = determineLegacyProfileAction({
      rawProfileJson,
      hasExistingRealData,
      wasDemoSeed: wasDemo,
    });

    if (legacyAction === "grandfather_lifetime_free") {
      // Grandfather pre-existing live lender data (e.g., Dad's phone) as Lifetime Free Family Pass
      const grandfathered = applyActivationToProfile(profile, {
        plan: "lifetime_free",
        expiresAt: "2099-12-31",
        licenseKey: "LEGACY-FAMILY-FREE",
        deviceId,
        activatedBy: "legacy_family",
      });
      setProfile(grandfathered);
      DB.set(STORAGE_KEYS.PROFILE, grandfathered);
    } else if (legacyAction === "lock_unsubscribed") {
      // Explicitly lock new / empty installs until subscribed or activated
      const lockedProfile: BusinessProfile = {
        ...profile,
        subscriptionPlan: "unsubscribed",
        subscriptionStatus: "unsubscribed",
        subscriptionExpiresAt: "",
        deviceId,
      };
      setProfile(lockedProfile);
      DB.set(STORAGE_KEYS.PROFILE, lockedProfile);
    }
  }, []);

  // Reset all test / ledger data cleanly (called from Settings -> Start Fresh)
  const handleClearAllData = (options: { includeProfileAndPin?: boolean } = {}) => {
    clearAllAppData(options);
    setData({ villages: [], borrowers: {} });
    setCollections({});
    setExpenses([]);
    setNewLoansLog([]);
    setPersonalLog([]);
    setOpeningBalances({});
    setHasBackup(Boolean(googleUser));
    if (options.includeProfileAndPin) {
      setProfile(DEFAULT_PROFILE);
      setPin("1234");
    }
    showToast(
      lang === "te"
        ? "అన్ని పరీక్షా డేటా తొలగించబడింది — కొత్తగా ప్రారంభించడానికి సిద్ధం ✓"
        : "All test data cleared! Ready for a clean start ✓",
      "success"
    );
  };

  // Sync Theme with document root element
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const subscriptionAccess = evaluateSubscriptionAccess({
    profile,
    userEmail: googleUser?.email,
    emailVerified: googleUser?.emailVerified,
  });

  const hasExistingRealData =
    !isUntouchedDemoData(data, collections, expenses, newLoansLog, personalLog) &&
    (Object.values(data.borrowers || {}).flat().length > 0 ||
      Object.keys(collections || {}).length > 0 ||
      expenses.length > 0 ||
      newLoansLog.length > 0 ||
      personalLog.length > 0);

  let demoUsedFlag = false;
  try {
    demoUsedFlag = localStorage.getItem(DEMO_USED_KEY) === "true";
  } catch {
    demoUsedFlag = false;
  }

  const showPublicPromo =
    forcePromo ||
    (!unlocked &&
      shouldShowPublicPromo({
        access: subscriptionAccess,
        hasExistingRealData,
        demoActive,
        demoUsed: demoUsedFlag,
        promoDismissed,
        isNativeApk: isNativeAndroidApk(),
        search: typeof window !== "undefined" ? window.location.search : "",
      }));

  const dismissPromo = () => {
    setPromoDismissed(true);
    setForcePromo(false);
    try {
      localStorage.setItem(PROMO_SEEN_KEY, "true");
    } catch {}
  };

  // 0. Public Promo Landing Page (only for fresh unsubscribed web visitors or ?promo=1)
  if (showPublicPromo) {
    return (
      <Suspense
        fallback={
          <LaunchSkeleton
            businessName={profile.businessName}
            emblem={profile.emblem || "linebook"}
            brandColor={profile.brandColor || "#D97706"}
            lang={lang}
            theme={theme}
          />
        }
      >
        <PublicPromoPage
          lang={lang}
          onToggleLang={handleToggleLang}
          onStartDemo={() => {
            dismissPromo();
            handleUnlockApp();
          }}
          onOpenPinLogin={() => {
            dismissPromo();
          }}
        />
      </Suspense>
    );
  }

  // 1. PIN Lock Screen
  if (!unlocked) {
    return (
      <PinScreen
        storedPin={pin}
        onUnlock={handleUnlockApp}
        businessName={profile.businessName}
        tagline={profile.tagline}
        emblem={profile.emblem || "linebook"}
        brandColor={profile.brandColor || "#D97706"}
        lang={lang}
        onToggleLang={handleToggleLang}
        onOpenPromo={
          !subscriptionAccess.allowed && !hasExistingRealData
            ? () => setForcePromo(true)
            : undefined
        }
      />
    );
  }

  // 2. Hard SaaS Subscription Gate — NO operational function works after the one-time 2-Min Demo ends until subscribed
  if (!subscriptionAccess.allowed && !demoActive) {
    return (
      <>
        {toast && (
          <div className="fixed bottom-6 left-3 right-3 z-50 flex justify-center pointer-events-none print:hidden">
            <div
              role="status"
              aria-live="polite"
              className={`max-w-md w-fit px-4 py-2.5 rounded-2xl font-bold text-xs shadow-xl text-white text-center whitespace-normal break-words leading-snug ${
                toast.type === "success"
                  ? "bg-emerald-600 shadow-emerald-900/30"
                  : toast.type === "error"
                  ? "bg-rose-600 shadow-rose-900/30"
                  : "bg-[#1E3A8A] shadow-blue-900/30"
              }`}
            >
              <span>{toast.msg}</span>
            </div>
          </div>
        )}
        <SubscriptionPaywall
          profile={profile}
          deviceId={deviceId}
          access={subscriptionAccess}
          lang={lang}
          theme={theme}
          googleUser={googleUser}
          googleSigningIn={googleSigningIn}
          checkingCloudLicense={checkingCloudLicense}
          checkingDeviceGrant={checkingDeviceGrant}
          cloudAuthError={paywallCloudError}
          onToggleLang={handleToggleLang}
          onToggleTheme={handleToggleTheme}
          onLock={() => setUnlocked(false)}
          onActivateKeySuccess={handleActivateKeySuccess}
          onGoogleSignIn={handlePaywallGoogleSignIn}
          onGoogleSignOut={handlePaywallGoogleSignOut}
          onCheckCloudLicense={() => handleCheckCloudLicense(false)}
          onCheckDeviceGrant={() => handleCheckDeviceGrant(false)}
          showToast={showToast}
        />
      </>
    );
  }

  // 3. Unlocked & Subscribed App Shell (Soft Neumorphic Luxury Fintech Layout)
  return (
    <div
      className={`min-h-screen font-sans flex flex-col justify-between selection:bg-amber-400 selection:text-slate-950 transition-colors ${
        theme === "dark" ? "dark bg-[#0B0F19] text-slate-100" : "bg-[#EDF1F7] text-slate-900"
      }`}
    >
      {/* Keyboard Skip Link (Phase 5) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[120] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#1E3A8A] focus:text-white focus:font-bold focus:text-xs focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-amber-400 print:hidden"
      >
        {lang === "te" ? "ప్రధాన కంటెంట్‌కు వెళ్ళండి" : "Skip to main content"}
      </a>

      {/* Toast Alert */}
      {toast && (
        <div className="fixed bottom-20 left-3 right-3 z-50 flex justify-center pointer-events-none animate-in fade-in slide-in-from-bottom-4 duration-200 print:hidden">
          <div
            role="status"
            aria-live="polite"
            className={`max-w-md w-fit px-4 py-2.5 rounded-2xl font-bold text-xs shadow-xl text-white text-center whitespace-normal break-words leading-snug ${
              toast.type === "success"
                ? "bg-emerald-600 shadow-emerald-900/30"
                : toast.type === "error"
                ? "bg-rose-600 shadow-rose-900/30"
                : "bg-[#1E3A8A] shadow-blue-900/30"
            }`}
          >
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      {/* Offline Village Mode Status Bar */}
      <div className="print:hidden">
        <OfflineIndicator lang={lang} />
      </div>

      {/* Main Top Header with Universal Back Button when outside Home */}
      <HeaderNav
        title={
          tab === "home"
            ? profile.businessName
            : tab === "collect"
            ? lang === "te"
              ? "లైన్ వసూలు (Line Collection)"
              : "Line Collection"
            : tab === "borrowers"
            ? lang === "te"
              ? "ఖాతాదారులు (Borrowers)"
              : "Borrowers"
            : tab === "reports"
            ? lang === "te"
              ? "లైన్ నివేదికలు"
              : "Line Reports"
            : tab === "calendar"
            ? lang === "te"
              ? "క్యాలెండర్"
              : "Calendar"
            : tab === "calc"
            ? lang === "te"
              ? "క్యాలిక్యులేటర్"
              : "Calculator"
            : tab === "cashbook"
            ? lang === "te"
              ? "రోజువారీ క్యాష్‌బుక్"
              : "Daily Cashbook"
            : tab === "expenses"
            ? lang === "te"
              ? "లైన్ ఖర్చులు"
              : "Line Expenses"
            : lang === "te"
            ? "సెట్టింగ్స్"
            : "Settings"
        }
        onBack={tab !== "home" ? handleUniversalBack : undefined}
        showFullBranding={tab === "home"}
        businessName={profile.businessName}
        tagline={profile.tagline}
        emblem={profile.emblem || "linebook"}
        brandColor={profile.brandColor || "#D97706"}
        lang={lang}
        theme={theme}
        onToggleLang={handleToggleLang}
        onToggleTheme={handleToggleTheme}
        onLock={() => setUnlocked(false)}
      />

      {/* 2-Minute Free Demo Countdown Banner with Skip & Subscribe */}
      {demoActive && (
        <div
          role="region"
          aria-label="Free Demo Preview Timer"
          className="print:hidden w-full max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto px-3 pt-2.5"
        >
          <div className="rounded-2xl bg-gradient-to-r from-[#0B1728] via-[#13294B] to-[#0B1728] text-white border border-amber-400/50 px-3.5 py-2.5 shadow-md flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider shrink-0">
                <Sparkles className="w-3 h-3" />
                <span>{lang === "te" ? "2 ని. డెమో" : "2-MIN DEMO"}</span>
              </span>
              <span
                data-testid="demo-countdown"
                className="font-mono font-black text-xs sm:text-sm text-amber-300 tabular-nums shrink-0"
              >
                {formatDemoCountdown(demoSecondsLeft)}
              </span>
              <span className="text-[11px] text-slate-200 truncate hidden sm:inline">
                {lang === "te"
                  ? "నమూనా డేటా — ముగిసాక ఆటోమేటిక్‌గా క్లియర్ అవుతుంది"
                  : "Sample preview — demo progress clears automatically"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                clearDemoProgress(true);
                showToast(
                  lang === "te"
                    ? "డెమో డేటా క్లియర్ అయింది — మీ ప్లాన్ ఎంచుకోండి"
                    : "Demo cleared — choose a subscription plan",
                  "info"
                );
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] flex items-center gap-1 shrink-0 cursor-pointer shadow-sm transition-all"
            >
              <span>{lang === "te" ? "స్కిప్ & ప్లాన్స్" : "Skip & Subscribe"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Tab Screen Router with smooth page-to-page transition & lazy chunk loading */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto outline-none"
      >
        <div key={tab} className="page-enter">
        <Suspense
          fallback={
            <LaunchSkeleton
              businessName={profile.businessName}
              emblem={profile.emblem || "linebook"}
              brandColor={profile.brandColor || "#D97706"}
              lang={lang}
              theme={theme}
            />
          }
        >
        {tab === "home" && (
          <HomeTab
            data={data}
            collections={collections}
            expenses={expenses}
            newLoansLog={newLoansLog}
            personalLog={personalLog}
            profile={profile}
            hasBackup={hasBackup}
            lang={lang}
            theme={theme}
            onNavigateTab={navigateToTab}
            onRecordPersonalUse={handleRecordPersonalUse}
            onUpdateProfile={handleUpdateProfile}
          />
        )}

        {tab === "collect" && (
          <CollectTab
            data={data}
            onUpdateData={handleUpdateData}
            collections={collections}
            onSaveCollection={handleSaveCollection}
            onAddNewLoanLog={handleAddNewLoanLog}
            profile={profile}
            lang={lang}
            showToast={showToast}
          />
        )}

        {tab === "borrowers" && (
          <BorrowersTab
            data={data}
            profile={profile}
            lang={lang}
            onUpdateData={handleUpdateData}
            onAddNewLoanLog={handleAddNewLoanLog}
            onNavigateCollect={() => setTab("collect")}
            showToast={showToast}
          />
        )}

        {tab === "reports" && (
          <ReportsTab
            data={data}
            collections={collections}
            expenses={expenses}
            personalLog={personalLog}
            newLoansLog={newLoansLog}
            openingBalances={openingBalances}
            profile={profile}
            requestedView={reportsViewReq}
            onUpdateProfile={handleUpdateProfile}
            lang={lang}
            onNavigateTab={setTab}
            showToast={showToast}
          />
        )}

        {tab === "calendar" && (
          <CalendarTab
            data={data}
            collections={collections}
            expenses={expenses}
            newLoansLog={newLoansLog}
            personalLog={personalLog}
            profile={profile}
            lang={lang}
            onNavigateTab={setTab}
          />
        )}

        {tab === "calc" && <CalculatorTab lang={lang} />}

        {tab === "cashbook" && (
          <CashbookTab
            collections={collections}
            expenses={expenses}
            newLoansLog={newLoansLog}
            personalLog={personalLog}
            openingBalances={openingBalances}
            onUpdateOpeningBalance={handleUpdateOpeningBalance}
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            lang={lang}
            showToast={showToast}
          />
        )}

        {tab === "expenses" && (
          <ExpensesTab
            expenses={expenses}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            lang={lang}
          />
        )}

        {tab === "settings" && (
          <SettingsTab
            pin={pin}
            onUpdatePin={handleUpdatePin}
            data={data}
            onUpdateData={handleUpdateData}
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            deviceId={deviceId}
            requestedSection={settingsSectionReq}
            onRegisterSubBack={(fn) => {
              settingsSubBackRef.current = fn;
            }}
            onBackupRecorded={() => setHasBackup(true)}
            lang={lang}
            theme={theme}
            onToggleLang={handleToggleLang}
            onToggleTheme={handleToggleTheme}
            onLock={() => setUnlocked(false)}
            onClearAllData={handleClearAllData}
            collectionsCount={Object.keys(collections).length}
            expensesCount={expenses.length}
            showToast={showToast}
          />
        )}
        </Suspense>
        </div>
      </main>

      {/* Soft Neumorphic Floating Bottom Tab Bar */}
      <BottomTabBar
        currentTab={tab}
        onSelectTab={setTab}
        lang={lang}
        theme={theme}
      />
    </div>
  );
}
