import type {
  Borrower,
  CashOpeningMap,
  CollectionRecord,
  ExpenseItem,
  NewLoanLogItem,
  PersonalUseItem,
  Village,
} from "../types.ts";
import { createDemoPreviewSeed } from "./demoPreviewUtils.ts";

export interface SampleLedgerSnapshot {
  villages: Village[];
  borrowers: Record<string, Borrower[]>;
  collections: Record<string, CollectionRecord>;
  expenses: ExpenseItem[];
  newLoansLog: NewLoanLogItem[];
  personalLog: PersonalUseItem[];
  openingBalances: CashOpeningMap;
}

/**
 * Isolated in-memory repository strictly for Sample / 2-Min Free Demo Mode.
 * NEVER reads, writes, or clears real `slg_*` localStorage keys or triggers cloud uploads.
 */
export class InMemorySampleRepository {
  private snapshot: SampleLedgerSnapshot;
  private startedAtMs: number;
  readonly isSampleOnly = true as const;

  constructor(todayStr: string, nowMs: number = Date.now()) {
    const seed = createDemoPreviewSeed(todayStr);
    this.startedAtMs = nowMs;
    this.snapshot = {
      villages: structuredClone(seed.villages),
      borrowers: structuredClone(seed.borrowers),
      collections: structuredClone(seed.collections),
      expenses: structuredClone(seed.expenses),
      newLoansLog: structuredClone(seed.newLoansLog),
      personalLog: [],
      openingBalances: structuredClone(seed.cashOpening),
    };
  }

  getStartedAtMs(): number {
    return this.startedAtMs;
  }

  getSnapshot(): SampleLedgerSnapshot {
    return this.snapshot;
  }

  setData(next: { villages: Village[]; borrowers: Record<string, Borrower[]> }): SampleLedgerSnapshot {
    this.snapshot = { ...this.snapshot, villages: next.villages, borrowers: next.borrowers };
    return this.snapshot;
  }

  saveCollection(
    col: CollectionRecord,
    updatedBorrowers: Record<string, Borrower[]>
  ): SampleLedgerSnapshot {
    const colKey = `${col.villageId}_${col.date}`;
    this.snapshot = {
      ...this.snapshot,
      collections: { ...this.snapshot.collections, [colKey]: col },
      borrowers: updatedBorrowers,
    };
    return this.snapshot;
  }

  addExpense(expense: ExpenseItem): SampleLedgerSnapshot {
    this.snapshot = {
      ...this.snapshot,
      expenses: [expense, ...this.snapshot.expenses],
    };
    return this.snapshot;
  }

  deleteExpense(id: number): SampleLedgerSnapshot {
    this.snapshot = {
      ...this.snapshot,
      expenses: this.snapshot.expenses.filter((e) => e.id !== id),
    };
    return this.snapshot;
  }

  addNewLoanLog(item: NewLoanLogItem): SampleLedgerSnapshot {
    this.snapshot = {
      ...this.snapshot,
      newLoansLog: [item, ...this.snapshot.newLoansLog],
    };
    return this.snapshot;
  }

  addPersonalUse(item: PersonalUseItem): SampleLedgerSnapshot {
    this.snapshot = {
      ...this.snapshot,
      personalLog: [item, ...this.snapshot.personalLog],
    };
    return this.snapshot;
  }

  setOpeningBalance(dateStr: string, amount: number): SampleLedgerSnapshot {
    this.snapshot = {
      ...this.snapshot,
      openingBalances: { ...this.snapshot.openingBalances, [dateStr]: amount },
    };
    return this.snapshot;
  }
}

export function createInMemorySampleRepository(
  todayStr: string,
  nowMs: number = Date.now()
): InMemorySampleRepository {
  return new InMemorySampleRepository(todayStr, nowMs);
}
