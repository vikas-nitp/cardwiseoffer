import { ExternalLink, Star, TrendingUp, Gift, CreditCard, Smartphone, Globe, Tag, Calendar, UserCheck, Clock, ArrowDownCircle, Info, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OfferViewModel } from "@/types/offer";
import { validityLabel, isOfferExpired, isOfferUpcoming } from "@/domain/offerValidity";
import { savingsLabel } from "@/domain/offerCalculation";
import { isAllowed } from "@/domain/platformUrlBuilder";
import { buildAffiliateUrl } from "@/domain/affiliateLinks";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { resolveFeatureCapabilities } from "@/config/featureCapabilities";
import { analytics } from "@/services/analytics";
import { cn } from "@/lib/utils";

type Variant = "primary" | "highlight" | "default" | "neutral";

interface OfferCardProps {
  offer: OfferViewModel;
  variant?: Variant;
  label?: string;
  extraLabel?: string;
  index?: number;
  compact?: boolean;
  userFareProvided?: boolean;
  searchDate?: Date;
  onExpand?: () => void;
}

const VARIANTS: Record<Variant, { chip: string; savings: string; topBorder: string; cta: string; icon: React.ElementType }> = {
  // Best Offer: blue top stripe, blue chip (trust/action), green savings number
  primary:   { chip: "bg-primary/10 text-primary border-primary/25",       savings: "text-savings",     topBorder: "border-t-primary",   cta: "filled",  icon: Star },
  // Better Alternative: amber/highlight stripe, green savings, blue soft CTA
  highlight: { chip: "bg-highlight/10 text-highlight border-highlight/25", savings: "text-savings",     topBorder: "border-t-highlight", cta: "soft", icon: TrendingUp },
  // General card offer: muted chip, muted-green savings, dim top stripe, muted CTA
  default:   { chip: "bg-muted/50 text-muted-foreground border-border/50", savings: "text-savings",     topBorder: "border-t-border",    cta: "muted", icon: Gift },
  // Platform Offer (no specific card): muted chip, dimmer savings, plain border, muted CTA
  neutral:   { chip: "bg-muted/60 text-muted-foreground border-border/40", savings: "text-savings/80",  topBorder: "border-t-border",    cta: "muted", icon: CreditCard },
};

const ChannelIcon = ({ channel }: { channel: string }) =>
  channel === "APP"
    ? <Smartphone className="w-3 h-3" strokeWidth={2.5} />
    : <Globe className="w-3 h-3" strokeWidth={2} />;

const channelLabel = (channel: string) =>
  channel === "APP" ? "App" : channel === "WEB" ? "Web" : "Web + App";

// Backend stores valid_days with Python weekday convention: 0=Mon … 6=Sun
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function formatValidDays(days: number[]): string | null {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 0 || sorted.length === 7) return null;
  if (sorted.join() === "5,6") return "Weekends only";
  if (sorted.join() === "0,1,2,3,4") return "Weekdays only";
  return sorted.map((d) => DAY_NAMES[d]).join(" · ") + " only";
}

const REDUNDANT_NOTE_RE =
  /no card|required|new users?|selected .*cards?|partial evidence|unverified|draft|hidden|inactive|expired|app only|website only|expires\s+\d+|valid\s+(mon|tue|wed|thu|fri|sat|sun)|what\s+(?:do\s+)?you\s+get|how do you get it|what else do you need|up to inr\b.*(?:coupon code|off\*)|dates of travel|verify card offer on|customers under this offer|users under this offer|enjoy.*discounts|exclusive deals|instant discount|use code:|t&c|select date|passenger\(|concession type|offer summary|save upto.*upi|^valid on:|the offer is valid on all days|^promo code$|minimum booking amount|wander the world|jet\. set\. travel|\d{1,2}(?:st|nd|rd|th)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|^[A-Z0-9]{5,16}$|^expires\s+on\s*$|^domestic flights?$|^services discount$|unlock unbeatable|annual benefits worth|pack bags|save huge on travel|^no joining fee|domestic hotel|\bbank\s+credit\s+cards?\s+emi\s*$|^domestic flights?\b|^international flights?\b|^one.way domestic\b|^round.trip domestic\b|^min\. booking\b|using code:|^get up to\b|^discount on\b|^destination$|^up to\b.*(?:₹|inr\b|rs\.|off\b)|^american express\b|^booking period\b|^use code\b|\t|^inr\s+[\d,]+|^flat\s+\d|flat\s+inr\b.*off\b|^\d+%\s+(?:off|up to|discount)\b|^rs\.\s+[\d,]+|^category\b|^m(?:in|ax)imum order value$|^max discount\b|^travel period$|international hotel|^offer\b|^search flights?$|^explore offers?$|^expiry:|coupon code|^\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b|flight deal\b|\bcard offer\b|\bbank\s+offer\b|china southern|\bbank credit card$|visa debit cards?$|^about the offer|^how to avail\b|^the offer is valid only on domestic\b|^also found at:|^to\/from:|^search and choose\b|https?:\/\//i;

const NOTE_MAX_CHARS = 100;
function truncateNote(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= NOTE_MAX_CHARS) return normalized;
  const cut = normalized.lastIndexOf(" ", NOTE_MAX_CHARS);
  return (cut > 50 ? normalized.slice(0, cut) : normalized.slice(0, NOTE_MAX_CHARS)) + "…";
}

const OfferCard = ({ offer, variant = "neutral", label, extraLabel, compact = false, userFareProvided = false, searchDate, onExpand }: OfferCardProps) => {
  const { flags } = useFeatureFlags();
  const capabilities = resolveFeatureCapabilities(flags);
  const v = VARIANTS[variant];
  const LabelIcon = v.icon;

  const expired = isOfferExpired(offer, searchDate);
  const upcoming = isOfferUpcoming(offer, searchDate);
  const validity = validityLabel(offer, searchDate);

  // Build the outbound URL: append affiliate param if configured, then validate
  // the final URL against the ALLOWED_HOSTS allowlist before exposing it as an href.
  const ctaHref = offer.platformUrl ? buildAffiliateUrl(offer.platformUrl, offer.platform) : null;
  const canBook = !!ctaHref && isAllowed(ctaHref) && !expired && !upcoming;
  const isNoCard = offer.paymentMethod === "NO_CARD" || offer.bank === null;
  const badgeLabel = label ?? offer.label;
  const showCoupon = capabilities.couponCode && offer.couponCode && !/^(PARTIAL|DRAFT|TEST|UNKNOWN|N\/A|AIRLINE|LINKS)$/i.test(offer.couponCode);

  // Strip leading bank name from card_name to avoid redundancy (e.g. "ICICI Bank Credit Card" → "Credit Card")
  const displayCardName = (() => {
    if (!offer.cardName) return offer.bankDisplay ?? null;
    const bank = (offer.bankDisplay ?? offer.bank ?? "").toLowerCase();
    const name = offer.cardName.toLowerCase();
    if (bank && name.startsWith(bank)) {
      const stripped = offer.cardName.slice(bank.length).replace(/^\s+/, "");
      // If remainder starts with "Bank", bankDisplay is a short prefix of the full bank name
      // (e.g. "Federal" from "Federal Bank Credit Card") — keep the full name.
      if (stripped && /^bank\b/i.test(stripped)) return offer.cardName;
      // If remainder is a bare generic type ("Credit Card", "Debit Card"), fall through to the
      // mid-name strip so "ICICI Bank Credit Card" → "ICICI Credit Card", not just "Credit Card".
      if (stripped && !/^(credit\s+card|debit\s+card|card)$/i.test(stripped.trim())) return stripped;
    }
    // Remove " Bank" from mid-name to shorten: "HDFC Bank Credit Card" → "HDFC Credit Card"
    // Don't touch names where "Bank" starts the name: "Bank of Baroda Credit Card" stays as-is
    if (!/^bank\b/i.test(offer.cardName)) {
      const shortened = offer.cardName.replace(/\s+Bank\b/gi, "").replace(/\s+/g, " ").trim();
      if (shortened && shortened !== offer.cardName) return shortened;
    }
    return offer.cardName;
  })();

  const isNoCostEmi = /no[\s-]*cost[\s-]*emi|interest[\s-]*free/i.test(offer.offerTitle);
  const hasEmi = !!(offer.couponCode && /EMI/i.test(offer.couponCode)) || /\bemi\b/i.test(offer.offerTitle);
  const emiLabel = hasEmi ? (isNoCostEmi ? "No Cost EMI" : "EMI") : null;
  const visibleNotes = offer.eligibilityNotes
    .filter((note) => !REDUNDANT_NOTE_RE.test(note))
    .slice(0, 2)
    .map(truncateNote);
  const cardAriaLabel = isNoCard
    ? `Platform Offer on ${offer.platformName}: ${savingsLabel(offer)}`
    : `${offer.bankDisplay ?? offer.bank} offer on ${offer.platformName}: ${savingsLabel(offer)}`;

  return (
    <div
      role="article"
      aria-label={cardAriaLabel}
      onClick={onExpand}
      className={cn(
        "relative card-warm rounded-2xl border border-border/60 flex flex-col border-t-[3px]",
        v.topBorder,
        "card-shadow card-hover-glow",
        onExpand && "cursor-pointer select-none focus:outline-none"
      )}
    >
      {/* Shimmer overlay — self-contained with its own overflow:hidden so the card itself stays unclipped */}
      <div aria-hidden="true" className="card-shimmer-overlay" />
      {/* Header: label badge + channel tag */}
      <div className="px-4 pt-4 pb-0 flex items-center justify-between gap-2">
        <span className={cn(
          "inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-1 rounded-md border min-w-0 overflow-hidden",
          v.chip
        )}>
          <LabelIcon className="w-3 h-3 shrink-0" />
          <span className="truncate">{badgeLabel}</span>
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground bg-muted/30 border border-border/30 px-2 py-1 rounded-md">
            {offer.bookingChannel === "WEB_AND_APP" ? (
              <><Globe className="w-3 h-3" strokeWidth={2} /> Web <Smartphone className="w-3 h-3" strokeWidth={2.5} /> App</>
            ) : (
              <><ChannelIcon channel={offer.bookingChannel} /> {channelLabel(offer.bookingChannel)}</>
            )}
          </span>
        </div>
      </div>

      {/* Savings — the hero number */}
      <div className="px-4 pt-4 pb-2">
        <p className={cn(
          "font-black tracking-tight leading-none tabular-nums font-mono text-2xl",
          v.savings
        )}>
          {userFareProvided && offer.amountEligible !== false && offer.savings > 0
            ? `Save ₹${offer.savings.toLocaleString()}`
            : savingsLabel(offer)}
        </p>
        {extraLabel && (
          <span className="inline-block mt-1.5 text-[10px] font-bold text-savings-soft-foreground bg-savings-soft px-2 py-0.5 rounded border border-savings/20">
            {extraLabel}
          </span>
        )}
      </div>

      {/* Divider */}
      <div className="mx-4 mt-3 border-t border-border/30" />

      {/* Conditions */}
      <div className="px-4 py-3 space-y-1.5 flex-1">
        {/* Card name — first condition row */}
        {!isNoCard && (offer.cardName || offer.bankDisplay) && (
          <div className="flex items-start gap-1.5">
            <CreditCard className="w-3 h-3 text-muted-foreground/50 mt-[2px] flex-shrink-0" />
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[13px] font-semibold text-foreground tracking-tight leading-relaxed">
                {displayCardName}
              </p>
              {offer.paymentMethod === "DEBIT" && !/(debit)/i.test(displayCardName ?? "") && (
                <span className="inline-flex text-[10px] font-semibold text-foreground bg-muted/50 border border-border/40 px-2 py-0.5 rounded-md">
                  Debit
                </span>
              )}
              {offer.paymentMethod === "CREDIT" && !/(credit|signature|infinite|platinum|select|reserve|world|elite|titanium)/i.test(displayCardName ?? "") && (
                <span className="inline-flex text-[10px] font-semibold text-foreground bg-muted/50 border border-border/40 px-2 py-0.5 rounded-md">
                  Credit
                </span>
              )}
            </div>
          </div>
        )}
        {offer.minTransaction != null && offer.minTransaction > 0 ? (
          <Condition icon={ArrowDownCircle} text={`Min. ₹${offer.minTransaction.toLocaleString()}`} />
        ) : offer.minTransaction === 0 ? (
          <Condition icon={ArrowDownCircle} text="No minimum spend" />
        ) : null}
        {offer.discountType === "FLAT" && offer.maxDiscount && offer.maxDiscount !== offer.discountValue ? (
          <Condition icon={Tag} text={`Max discount ₹${offer.maxDiscount.toLocaleString()}`} />
        ) : null}
        {emiLabel && <Condition icon={Repeat2} text={emiLabel} />}
        <Condition icon={Calendar} text={validity} tone={expired ? "danger" : upcoming ? "warn" : "muted"} />
        {offer.newUserOnly && <Condition icon={UserCheck} text="New users only" />}
        {offer.validDays && offer.validDays.length > 0 && offer.validDays.length < 7 && (() => {
          const label = formatValidDays(offer.validDays!);
          return label ? <Condition icon={Clock} text={label} tone="warn" /> : null;
        })()}
        {visibleNotes.map((note) => <Condition key={note} icon={Info} text={note} />)}
        {userFareProvided && offer.amountEligible === false && <Condition icon={Info} text="Below minimum booking amount" tone="warn" />}
      </div>

      {/* CTA — coupon sits inside so it's always bottom-anchored on equal-height cards */}
      <div className="px-4 pb-4 pt-0 mt-auto">
        {showCoupon && (
          <div className="mb-3 flex items-center gap-2 bg-accent/10 border border-accent/25 rounded-lg px-3 py-2">
            <Tag className="w-3 h-3 text-accent shrink-0" />
            <span className="text-[11px] font-bold text-accent tracking-wide min-w-0 truncate">{offer.couponCode}</span>
          </div>
        )}
        {canBook && ctaHref ? (
          <Button
            asChild
            variant={v.cta === "muted" ? "outline" : "default"}
            className={cn(
              "gap-2 w-full font-semibold text-[13px] rounded-xl h-10 transition-all duration-200",
              v.cta === "filled" && "[box-shadow:inset_0_1px_0_hsl(0_0%_100%/0.15)] hover:[box-shadow:inset_0_1px_0_hsl(0_0%_100%/0.20)] shadow-sm hover:shadow-md",
              v.cta === "soft" && "opacity-90 hover:opacity-100 shadow-sm",
              v.cta === "muted" && "hover:border-primary/40 hover:bg-primary/5 hover:text-primary",
            )}
          >
            <a
              href={ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                analytics.track("offer_click", {
                  bank: offer.bank ?? "no_card",
                  platform: offer.platform,
                  discount_type: offer.discountType,
                  discount_value: offer.discountValue,
                  variant,
                });
              }}
            >
              Continue to {offer.platformName}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </Button>
        ) : (
          <Button
            disabled
            className="gap-2 w-full font-semibold text-[13px] rounded-xl h-10"
            title={expired ? "Offer expired" : upcoming ? "Offer starts later" : "Choose travel details to book"}
            onClick={(e) => e.stopPropagation()}
          >
            {expired ? "Expired" : upcoming ? "Not yet active" : "Choose travel details"}
          </Button>
        )}
        {/* Verify disclaimer */}
        {!compact && (
          <p className="text-center text-[10px] text-muted-foreground/80 mt-1.5 min-h-[14px]">
            {canBook ? `Verify offer on ${offer.platformName} before booking` : ""}
          </p>
        )}
        {/* Source attribution + last-updated — shown in all modes when data is present */}
        {(offer.sourceUrl || offer.lastUpdatedAt) && (
          <p className="text-center text-[10px] text-muted-foreground/80 mt-0.5 leading-snug">
            {offer.sourceUrl && (
              <a
                href={offer.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground underline underline-offset-2 transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                View original offer ↗
              </a>
            )}
            {offer.sourceUrl && offer.lastUpdatedAt && <span className="mx-1">·</span>}
            {offer.lastUpdatedAt && (
              <span>
                Updated{" "}
                {new Date(offer.lastUpdatedAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
};

const Condition = ({ text, tone = "muted", strong = false, icon: Icon }: { text: string; tone?: "muted" | "warn" | "danger"; strong?: boolean; icon?: React.ElementType }) => (
  <div className={cn(
    "text-xs flex items-start gap-1.5 leading-relaxed",
    tone === "danger" ? "text-destructive" : tone === "warn" ? "text-highlight" : strong ? "font-semibold text-foreground" : "text-muted-foreground"
  )}>
    {Icon
      ? <Icon className="w-3 h-3 mt-[1px] flex-shrink-0 opacity-60" />
      : <span className="w-1 h-1 rounded-full bg-border/60 mt-[5px] flex-shrink-0" />
    }
    {text}
  </div>
);

export default OfferCard;
