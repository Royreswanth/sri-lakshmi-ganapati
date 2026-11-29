import {
  Borrower,
  CashOpeningMap,
  CollectionRecord,
  DayOfWeek,
  ExpenseItem,
  NewLoanLogItem,
  Village,
} from "../types";
import { SubscriptionAccessEvaluation } from "./licenseUtils";

export const DEMO_PREVIEW_DURATION_SECONDS = 120;
export const DEMO_STARTED_AT_KEY = "slg_demo_started_at";
export const DEMO_ACTIVE_KEY = "slg_demo_active";
export const DEMO_USED_KEY = "slg_demo_preview_used";

const ALL_DAYS: DayOfWeek[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function shiftDate(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split("-").map((v) => parseInt(v, 10));
  if (!y || !m || !d) return baseDateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getDayOfWeekFromDateStr(dateStr: string): DayOfWeek {
  const [y, m, d] = dateStr.split("-").map((v) => parseInt(v, 10));
  if (!y || !m || !d) return "Monday";
  const dt = new Date(Date.UTC(y, m - 1, d));
  return ALL_DAYS[dt.getUTCDay()] || "Monday";
}

export function shouldOfferDemoPreview(params: {
  access: SubscriptionAccessEvaluation;
  hasExistingRealData: boolean;
  demoUsed: boolean;
}): boolean {
  const { access, hasExistingRealData, demoUsed } = params;
  if (access.allowed) return false;
  if (access.reason !== "unsubscribed") return false;
  if (hasExistingRealData) return false;
  if (demoUsed) return false;
  return true;
}

export function getRemainingDemoSeconds(
  startedAtMs: number,
  nowMs: number = Date.now(),
  durationSeconds: number = DEMO_PREVIEW_DURATION_SECONDS
): number {
  if (!Number.isFinite(startedAtMs) || startedAtMs <= 0) return 0;
  const elapsedSeconds = Math.floor(Math.max(0, nowMs - startedAtMs) / 1000);
  return Math.max(0, durationSeconds - elapsedSeconds);
}

export function formatDemoCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface DemoPreviewSeed {
  villages: Village[];
  borrowers: Record<string, Borrower[]>;
  collections: Record<string, CollectionRecord>;
  expenses: ExpenseItem[];
  newLoansLog: NewLoanLogItem[];
  cashOpening: CashOpeningMap;
}

export function createDemoPreviewSeed(todayStr: string): DemoPreviewSeed {
  const todayDay = getDayOfWeekFromDateStr(todayStr);
  const tomorrowDay = getDayOfWeekFromDateStr(shiftDate(todayStr, 1));
  const sevenDaysAgo = shiftDate(todayStr, -7);
  const fourteenDaysAgo = shiftDate(todayStr, -14);

  const villages: Village[] = [
    { id: "demo_v1", name: "Polamuru (Sample)", day: todayDay, routeOrder: 1 },
    { id: "demo_v2", name: "Attili (Sample)", day: tomorrowDay, routeOrder: 2 },
  ];

  const borrowers: Record<string, Borrower[]> = {
    demo_v1: [
      {
        id: "demo_b1",
        seqNo: "1",
        name: "వెంకటేశ్వరరావు (Demo)",
        phone: "9848011223",
        careOf: "S/o సుబ్బారావు",
        loanAmt: 10000,
        durationWeeks: 12,
        repaymentFreq: "weekly",
        interestPct: 20,
        weeklyDue: 1000,
        totalReturn: 12000,
        weeksPaid: 2,
        startDate: fourteenDaysAgo,
        isOngoing: true,
        loanCycle: 1,
        hasWhatsApp: true,
        history: [
          {
            date: fourteenDaysAgo,
            status: "paid",
            amtPaid: 1000,
            payMethod: "cash",
          },
          {
            date: sevenDaysAgo,
            status: "paid",
            amtPaid: 1000,
            payMethod: "phonepe",
          },
        ],
      },
      {
        id: "demo_b2",
        seqNo: "2",
        name: "నాగమణి (Demo)",
        phone: "9848044556",
        careOf: "W/o రాజు",
        loanAmt: 5000,
        durationWeeks: 12,
        repaymentFreq: "weekly",
        interestPct: 20,
        weeklyDue: 500,
        totalReturn: 6000,
        weeksPaid: 1,
        startDate: sevenDaysAgo,
        isOngoing: true,
        loanCycle: 1,
        hasWhatsApp: true,
        history: [
          {
            date: sevenDaysAgo,
            status: "short",
            amtPaid: 300,
            payMethod: "cash",
            note: "₹200 short",
          },
        ],
      },
    ],
    demo_v2: [
      {
        id: "demo_b3",
        seqNo: "1",
        name: "శ్రీనివాస్ (Demo)",
        phone: "9848077889",
        careOf: "Kirana Shop",
        loanAmt: 15000,
        durationWeeks: 12,
        repaymentFreq: "weekly",
        interestPct: 20,
        weeklyDue: 1500,
        totalReturn: 18000,
        weeksPaid: 1,
        startDate: sevenDaysAgo,
        isOngoing: true,
        loanCycle: 1,
        hasWhatsApp: false,
        history: [
          {
            date: sevenDaysAgo,
            status: "paid",
            amtPaid: 1500,
            payMethod: "cash",
          },
        ],
      },
    ],
  };

  const collections: Record<string, CollectionRecord> = {
    [`demo_v1_${sevenDaysAgo}`]: {
      villageId: "demo_v1",
      villageName: "Polamuru (Sample)",
      date: sevenDaysAgo,
      entries: [
        { borrowerId: "demo_b1", status: "paid", amtPaid: 1000, payMethod: "phonepe" },
        { borrowerId: "demo_b2", status: "short", amtPaid: 300, payMethod: "cash" },
      ],
      totalExpected: 1500,
      totalCollected: 1300,
      newLoans: 0,
      personalUse: 0,
      savedAt: new Date().toISOString(),
    },
  };

  const expenses: ExpenseItem[] = [
    {
      id: 990001,
      desc: "Petrol & Tea (Demo)",
      amt: 150,
      cat: "fuel",
      date: todayStr,
    },
  ];

  const newLoansLog: NewLoanLogItem[] = [
    {
      id: "demo_nl1",
      borrowerName: "నాగమణి (Demo)",
      seqNo: "2",
      villageName: "Polamuru (Sample)",
      villageId: "demo_v1",
      loanAmt: 5000,
      date: todayStr,
    },
  ];

  const cashOpening: CashOpeningMap = {
    [todayStr]: 10000,
  };

  return {
    villages,
    borrowers,
    collections,
    expenses,
    newLoansLog,
    cashOpening,
  };
}
