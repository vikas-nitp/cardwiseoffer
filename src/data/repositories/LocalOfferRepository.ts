/**
 * Offline offer repository backed by the backend-generated canonical bundle.
 */

import { addDays, format, parseISO } from "date-fns";
import type { CityOption } from "@/components/CityAutocomplete";
import type { OfferViewModel } from "@/types/offer";
import { mapApiOffer, type ApiOffer } from "@/domain/offerMapper";
import { isOfferEligible, isOfferCatalogEligible } from "@/domain/offerValidity";
import { rankAndLabelOffers } from "@/domain/offerRanking";
import { DATE_STRIP_NO_OFFERS_LABEL } from "@/constants";
import { buildFlightSearchUrl, platformHomeUrl } from "@/domain/platformUrlBuilder";
import { estimateSavings, estimateSavingsTiered } from "@/domain/offerCalculation";
import offersJson from "@/data/generated/offers.json";
import featureFlags from "@/data/generated/featureFlags.json";
import type { OfferRepository, OfferSearchResult, StripDayEntry } from "./OfferRepository";

type BundleOffer = ApiOffer & { is_active?: boolean; publish_status?: string; priority_score?: number };

// The bundle holds every accepted row; serve only what the backend would publish.
const ALL_OFFERS: OfferViewModel[] = (offersJson as unknown as BundleOffer[])
  .filter((raw) => raw.is_active !== false)
  .filter((raw) => raw.publish_status === undefined || raw.publish_status === "READY")
  .filter((raw) => raw.evidence_status === undefined || raw.evidence_status === "VERIFIED")
  .filter((raw) => featureFlags.FF_FLIGHT_INTERNATIONAL || raw.category !== "FLIGHT_INTERNATIONAL")
  .map((raw) => ({
    ...mapApiOffer(raw),
    priorityScore: raw.priority_score ?? 0,
    couponCode: featureFlags.FF_COUPON_CODE ? (raw.coupon_code ?? null) : null,
  }));

function attachRouteUrls(offers: OfferViewModel[], from: string, to: string, date: string): OfferViewModel[] {
  return offers.map((o) => ({
    ...o,
    platformUrl: buildFlightSearchUrl(o.platform, { from, to, date }),
  }));
}

function attachCatalogUrls(offers: OfferViewModel[]): OfferViewModel[] {
  return offers.map((o) => ({ ...o, platformUrl: platformHomeUrl(o.platform) }));
}

// ── Public API ─────────────────────────────────────────────
export function searchLocalOffers(
  from: CityOption,
  to: CityOption,
  date: Date,
  selectedBanks: string[],
  bookingAmount?: number
): { offers: OfferViewModel[]; strip7days: StripDayEntry[] } {
  if (bookingAmount !== undefined && !featureFlags.FF_BOOKING_AMOUNT_COMPARISON) {
    throw new Error("BOOKING_COMPARISON_DISABLED");
  }
  const dateStr = format(date, "yyyy-MM-dd");
  const active = ALL_OFFERS.filter((o) => isOfferEligible(o, date));
  const compared = active.map((offer) => {
    if (bookingAmount === undefined) return { ...offer, amountEligible: null, comparisonText: null };
    const amountEligible = !offer.minTransaction || bookingAmount >= offer.minTransaction;
    const calc = featureFlags.FF_TIERED_DISCOUNT ? estimateSavingsTiered : estimateSavings;
    const estimated = amountEligible ? calc(offer, bookingAmount) : undefined;
    return {
      ...offer,
      amountEligible,
      savings: estimated ?? 0,
      finalPrice: estimated === undefined ? undefined : Math.max(bookingAmount - estimated, 0),
    };
  });
  const ranked = rankAndLabelOffers(compared, selectedBanks);
  const baseline = ranked[0]?.amountEligible ? ranked[0].savings : null;
  const withComparison = ranked.map((offer) => ({
    ...offer,
    comparisonText: bookingAmount !== undefined && offer.amountEligible && baseline !== null && offer.savings > baseline
      ? `Save ₹${(offer.savings - baseline).toLocaleString()} more`
      : null,
  }));
  const withUrls = attachRouteUrls(withComparison, from.code, to.code, dateStr);

  // Strip: apply day-weight factors to simulate realistic fare variation across the 7-day window.
  const strip = Array.from({ length: 7 }, (_, index) => addDays(date, index)).map((d, index) => {
    const isoDate = format(d, "yyyy-MM-dd");
    const activeThatDay = ALL_OFFERS.filter((o) => isOfferEligible(o, parseISO(isoDate)));

    let displayText: string;

    if (bookingAmount !== undefined && featureFlags.FF_BOOKING_AMOUNT_COMPARISON) {
      // Strip shows MARKET-BEST savings across ALL active offers (not just selected banks).
      // Tiles still filter by selected banks — strip is a market-wide indicator.
      // User's fare applies as-is to every day — day factors are only for the no-fare simulation.
      const dayFare = bookingAmount;
      const eligible = activeThatDay.filter(
        (offer) => !offer.minTransaction || dayFare >= offer.minTransaction
      );
      if (eligible.length === 0) {
        displayText = DATE_STRIP_NO_OFFERS_LABEL;
      } else {
        const calcStrip = featureFlags.FF_TIERED_DISCOUNT ? estimateSavingsTiered : estimateSavings;
        const best = Math.max(...eligible.map((offer) => calcStrip(offer, dayFare)));
        displayText = `Save ₹${best.toLocaleString()}`;
      }
      return { date: isoDate, displayText, dayFare };
    } else {
      // No fare entered: show the best possible savings cap across active offers.
      // PERCENT offers → maxDiscount (the hard cap); FLAT → discountValue.
      // minTransaction ignored — user hasn't given a fare so we show the upper bound.
      if (activeThatDay.length === 0) {
        displayText = DATE_STRIP_NO_OFFERS_LABEL;
      } else {
        const best = Math.max(...activeThatDay.map((o) =>
          o.discountType === "PERCENT" ? (o.maxDiscount ?? 0) : o.discountValue
        ));
        displayText = best > 0 ? `Save up to ₹${best.toLocaleString()}` : DATE_STRIP_NO_OFFERS_LABEL;
      }
      return { date: isoDate, displayText };
    }
  });

  return { offers: withUrls, strip7days: strip };
}

export function getLocalOffers(): OfferViewModel[] {
  if (!featureFlags.FF_PUBLIC_ALL_OFFERS) return [];
  const active = ALL_OFFERS.filter((o) => isOfferCatalogEligible(o));
  const sorted = [...active].sort((a, b) => b.savings - a.savings || b.priorityScore - a.priorityScore);
  return attachCatalogUrls(sorted);
}

export function getLocalOffersRaw(): OfferViewModel[] {
  return ALL_OFFERS;
}

export class LocalOfferRepository implements OfferRepository {
  async search(
    from: CityOption,
    to: CityOption,
    date: Date,
    banks: string[],
    bookingAmount?: number,
  ): Promise<OfferSearchResult> {
    return searchLocalOffers(from, to, date, banks, bookingAmount);
  }

  async all(): Promise<OfferViewModel[]> {
    return getLocalOffers();
  }
}
