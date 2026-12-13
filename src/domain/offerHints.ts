import { format, parseISO } from "date-fns";
import type { OfferViewModel } from "@/types/offer";
import { isOfferActive, isOfferActiveOnDay, isOfferExpired, isOfferUpcoming } from "@/domain/offerValidity";
import { startOfToday } from "@/lib/commonUtils";

const ELIGIBLE_CATEGORIES = new Set(["FLIGHT_DOMESTIC", "FLIGHT_INTERNATIONAL"]);

const PY_DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function formatValidDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 0) return "specific days";
  if (sorted.join() === "0,1,2,3,4") return "weekdays";
  if (sorted.join() === "5,6") return "weekends";
  const isContiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (sorted.length >= 2 && isContiguous) {
    return `${PY_DAY_NAMES[sorted[0]]}–${PY_DAY_NAMES[sorted[sorted.length - 1]]}`;
  }
  return sorted.map((d) => PY_DAY_NAMES[d]).join(", ");
}

export type CardHintKind =
  | "no_route_offer"
  | "wrong_day"
  | "upcoming"
  | "expired"
  | "no_offer_today";

export interface CardHint {
  bank: string;
  kind: CardHintKind;
  validDays?: number[];
  validFrom?: string;
  expiryDate?: string;
}

export function detectCardHint(
  bankId: string,
  allOffers: OfferViewModel[],
  date: Date
): CardHint {
  const now = startOfToday();
  const bankOffers = allOffers.filter(
    (o) => o.bank === bankId && ELIGIBLE_CATEGORIES.has(o.category) && o.isActive
  );

  if (bankOffers.length === 0) {
    return { bank: bankId, kind: "no_route_offer" };
  }

  // Active date range, but offer not valid on this weekday
  const activeButWrongDay = bankOffers.filter(
    (o) => isOfferActive(o, date) && !isOfferActiveOnDay(o, date)
  );
  if (activeButWrongDay.length > 0) {
    const validDays = [
      ...new Set(activeButWrongDay.flatMap((o) => o.validDays ?? [])),
    ].sort((a, b) => a - b);
    return { bank: bankId, kind: "wrong_day", validDays };
  }

  // Offer hasn't started yet
  const upcoming = bankOffers
    .filter((o) => isOfferUpcoming(o, now) && !isOfferExpired(o, now))
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  if (upcoming.length > 0) {
    const { validFrom, expiryDate } = upcoming[0];
    return { bank: bankId, kind: "upcoming", validFrom, expiryDate };
  }

  // All known offers have passed their expiry
  if (bankOffers.every((o) => isOfferExpired(o, now))) {
    return { bank: bankId, kind: "expired" };
  }

  return { bank: bankId, kind: "no_offer_today" };
}

export function hintMessage(
  hint: CardHint,
  bankDisplay: string,
  date: Date
): string {
  switch (hint.kind) {
    case "no_route_offer":
      return `No ${bankDisplay} offer on flights — try without bank filter`;
    case "wrong_day": {
      const dayLabel = hint.validDays ? formatValidDays(hint.validDays) : "specific days";
      return `${bankDisplay} offer valid ${dayLabel} only — try a ${dayLabel} date`;
    }
    case "upcoming": {
      const startLabel = hint.validFrom
        ? format(parseISO(hint.validFrom), "d MMM")
        : "a future date";
      return `${bankDisplay} offer starts ${startLabel} — book a future date`;
    }
    case "expired":
      return `No current ${bankDisplay} offer — the offer on this route has expired`;
    case "no_offer_today":
      return `No ${bankDisplay} offer on ${format(date, "d MMM")} — try a different date`;
  }
}
