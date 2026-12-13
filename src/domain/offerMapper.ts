import type { components } from "@/types/generated-api";
import type { DiscountTier, OfferViewModel } from "@/types/offer";
import { platformHomeUrl } from "@/domain/platformUrlBuilder";

export interface LocalRawOffer {
  offer_id: string;
  bank_id: string | null;
  card_name?: string | null;
  platform: string;
  category: string;
  payment_method: string;
  discount_type: string;
  discount_value: number;
  max_discount?: number;
  min_transaction?: number;
  coupon_code?: string | null;
  valid_from: string;
  expiry_date: string;
  channels?: string;
  eligibility_notes?: string;
  priority_score?: number;
  source_type?: string;
  source_url?: string | null;
}

export type ApiOffer =
  | components["schemas"]["PublicOffer"]
  | components["schemas"]["SearchOffer"];

export function mapApiOffer(raw: ApiOffer): OfferViewModel {
  const discountValue = Number(raw.discount_value ?? 0);
  const maxDiscount = raw.max_discount == null ? undefined : Number(raw.max_discount);
  const estimatedSavings =
    "estimated_savings" in raw ? raw.estimated_savings ?? undefined : undefined;
  const displayKind = "display_kind" in raw ? raw.display_kind : undefined;
  const labelByKind: Record<string, string> = {
    // Internal keys shared with the local ranker; ResultsSection.decorateResults turns them into display text.
    SELECTED_CARD: "Selected",
    SECOND_SELECTED_CARD: "Selected Alt",
    BETTER_ALTERNATIVE: "Better Alternative",
    DEFAULT_OFFER: "Default",
    GENERAL_BEST: "Best Offer",
  };

  return {
    id: raw.offer_id,
    label:
      (displayKind && labelByKind[displayKind]) ??
      (raw.bank_id ? `${raw.bank_name ?? raw.bank_id} Offer` : "Platform Offer"),
    bank: raw.bank_id ?? null,
    bankDisplay: raw.bank_name ?? raw.bank_id ?? null,
    cardName: raw.payment_method === "NO_CARD" ? null : raw.card_name ?? null,
    cardSpecificity: (raw.card_specificity as "ALL" | "SPECIFIC" | null) ?? null,
    platform: raw.platform_id,
    platformName: raw.platform_name,
    offerTitle: raw.offer_title,
    platformUrl: raw.booking_url ?? platformHomeUrl(raw.platform_id),
    finalPrice:
      "estimated_final_amount" in raw
        ? raw.estimated_final_amount == null ? undefined : Number(raw.estimated_final_amount)
        : undefined,
    amountEligible: "amount_eligible" in raw ? raw.amount_eligible ?? null : null,
    comparisonText: "comparison_text" in raw ? raw.comparison_text ?? null : null,
    savings:
      estimatedSavings ??
      // CASHBACK values of 100+ are flat rupees, below 100 are percentages (same rule as estimateSavings).
      (raw.discount_type === "FLAT" || (raw.discount_type === "CASHBACK" && discountValue >= 100)
        ? discountValue
        : maxDiscount ?? 0),
    paymentMethod: raw.payment_method,
    bookingChannel: raw.booking_channel,
    newUserOnly: raw.new_user_only,
    discountType: raw.discount_type,
    discountValue,
    maxDiscount,
    minTransaction: raw.min_transaction == null ? undefined : Number(raw.min_transaction),
    discountTiers: "discount_tiers" in raw && Array.isArray(raw.discount_tiers)
      ? (raw.discount_tiers as Array<{ min_amount: number; max_amount?: number | null; discount_type: string; discount_value: number; max_discount?: number | null }>).map(
          (t): DiscountTier => ({
            minAmount: Number(t.min_amount),
            maxAmount: t.max_amount == null ? null : Number(t.max_amount),
            discountType: t.discount_type as DiscountTier["discountType"],
            discountValue: Number(t.discount_value),
            maxDiscount: t.max_discount == null ? null : Number(t.max_discount),
          })
        )
      : null,
    couponCode: raw.coupon_code ?? null,
    validFrom: raw.valid_from,
    expiryDate: raw.expiry_date,
    eligibilityNotes: raw.eligibility_notes ?? [],
    category: raw.category,
    validDays: raw.valid_days ?? null, // backend uses Python weekday (0=Mon); offerValidity.ts converts on use
    evidenceStatus: raw.evidence_status ?? undefined,
    sourceUrl: raw.source_url ?? null,
    sourceType: "api",
    isActive: true,
    priorityScore: 0,
    lastUpdatedAt: raw.updated_at,
  };
}

export function mapLocalOffer(raw: LocalRawOffer): OfferViewModel {
  const notes = raw.eligibility_notes ? [raw.eligibility_notes] : [];
  if (raw.channels) notes.push(`Channels: ${raw.channels}`);
  const dt = raw.discount_type as OfferViewModel["discountType"];
  return {
    id: raw.offer_id,
    label: raw.bank_id ? `${raw.bank_id} Offer` : "Default Offer",
    bank: raw.bank_id,
    bankDisplay: raw.bank_id,
    cardName: raw.card_name ?? null,
    cardSpecificity: null,
    platform: raw.platform,
    platformName: raw.platform,
    offerTitle: raw.bank_id ? `${raw.bank_id} offer` : `${raw.platform} offer`,
    platformUrl: raw.source_url ?? null,
    savings: (dt === "FLAT" || dt === "CASHBACK") ? raw.discount_value : raw.max_discount ?? 0,
    paymentMethod: raw.payment_method as OfferViewModel["paymentMethod"],
    bookingChannel: raw.channels ?? "WEB_AND_APP",
    newUserOnly: false,
    discountType: dt,
    discountValue: raw.discount_value,
    maxDiscount: raw.max_discount,
    minTransaction: raw.min_transaction,
    couponCode: raw.coupon_code,
    validFrom: raw.valid_from,
    expiryDate: raw.expiry_date,
    eligibilityNotes: notes,
    category: raw.category,
    validDays: null,
    evidenceStatus: undefined,
    lastUpdatedAt: undefined,
    sourceUrl: raw.source_url ?? null,
    sourceType: "demo_excel",
    isActive: true,
    priorityScore: raw.priority_score ?? 0,
  };
}
