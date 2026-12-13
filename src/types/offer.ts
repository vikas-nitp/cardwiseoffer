/**
 * Canonical frontend offer model.
 * All UI components consume OfferViewModel — never raw JSON or backend shapes.
 */

export type PaymentMethod = "CREDIT" | "DEBIT" | "NO_CARD";
export type DiscountType = "FLAT" | "PERCENT" | "CASHBACK";
export type SourceType = "demo_excel" | "api";

export interface DiscountTier {
  minAmount: number;
  maxAmount?: number | null;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount?: number | null;
}

export interface OfferViewModel {
  id: string;
  label: string;
  bank: string | null;         // canonical bank id, e.g. "HDFC"; null = default/no-card
  bankDisplay: string | null;  // resolved display name
  cardName: string | null;
  cardSpecificity: "ALL" | "SPECIFIC" | null;  // null = not yet enriched by ingestion
  platform: string;
  platformName: string;
  offerTitle: string;
  platformUrl: string | null;  // null = no route context; UI must disable CTA
  sourceUrl?: string | null;   // promotional source page for attribution

  // Money
  originalPrice?: number;
  finalPrice?: number;
  amountEligible?: boolean | null;
  comparisonText?: string | null;
  savings: number;             // best-effort estimated savings amount

  paymentMethod: PaymentMethod;
  bookingChannel: string;
  newUserOnly: boolean;
  discountType: DiscountType;
  discountValue: number;       // rupees for FLAT, percent for PERCENT
  maxDiscount?: number;
  minTransaction?: number;

  discountTiers?: DiscountTier[] | null;
  couponCode?: string | null;
  validFrom: string;           // ISO yyyy-MM-dd
  expiryDate: string;          // ISO yyyy-MM-dd

  eligibilityNotes: string[];
  category: string;

  // 0=Mon … 6=Sun (Python weekday convention from backend). null/undefined = valid every day.
  // offerValidity.ts converts to JS getDay() when checking.
  validDays?: number[] | null;

  sourceType: SourceType;
  isActive: boolean;
  priorityScore: number;
  lastUpdatedAt?: string;
  evidenceStatus?: string;   // "VERIFIED" | "UNVERIFIED" | absent = treat as verified
  isOpenEnded?: boolean;     // true = no fixed expiry; expiryDate is a synthetic 30-day rolling window
  isUpTo?: boolean;          // true = discountValue is a cap ("up to ₹X"), not a guaranteed flat amount
}

