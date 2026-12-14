import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PrivacyPolicy from "./PrivacyPolicy";
import type { FeatureFlags } from "@/contexts/FeatureFlagContext";

// ── mutable mock flags (vi.hoisted so the object is ready when vi.mock runs) ──
const mockFlags = vi.hoisted(
  (): FeatureFlags => ({
    FF_PUBLIC_ALL_OFFERS: true,
    FF_COUPON_CODE: false,
    FF_FLIGHT_INTERNATIONAL: false,
    FF_COOKIE_CONSENT: false,
    FF_ANALYTICS: false,
    FF_BOOKING_AMOUNT_COMPARISON: true,
    FF_VISITOR_COUNT: false,
    FF_AUTH: false,
    FF_SUBSCRIPTIONS: false,
    FF_USER_CARDS: false,
    FF_NOTIFICATIONS: false,
    FF_HOW_IT_WORKS: true,
    FF_ABOUT: true,
    FF_CONTACT: true,
    FF_PRIVACY_POLICY: true,
    FF_TERMS_OF_SERVICE: true,
    FF_HOME_ENTRANCE_ANIMATION: false,
    FF_SPLASH_SCREEN: false,
    FF_INSTAGRAM: false,
    FF_YOUTUBE: false,
    FF_TIERED_DISCOUNT: true,
  })
);

vi.mock("@/hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: mockFlags, loading: false, error: null, refetch: vi.fn() }),
}));

const renderPolicy = () =>
  render(
    <MemoryRouter>
      <PrivacyPolicy />
    </MemoryRouter>
  );

describe("PrivacyPolicy — FF_AUTH gating", () => {
  it("hides mobile number bullet when FF_AUTH=false", () => {
    mockFlags.FF_AUTH = false;
    renderPolicy();
    // "Mobile number" (exact) is the <strong> label inside the gated <li>
    expect(screen.queryByText("Mobile number")).toBeNull();
  });

  it("hides OTP account-identification section when FF_AUTH=false", () => {
    mockFlags.FF_AUTH = false;
    renderPolicy();
    expect(screen.queryByText(/account identification/i)).toBeNull();
    expect(screen.queryByText(/otp-based sign-in/i)).toBeNull();
  });

  it("shows no-server data-retention copy when FF_AUTH=false", () => {
    mockFlags.FF_AUTH = false;
    renderPolicy();
    expect(screen.getByText(/do not hold personal data on our servers/i)).toBeDefined();
  });

  it("shows mobile number bullet when FF_AUTH=true", () => {
    mockFlags.FF_AUTH = true;
    renderPolicy();
    // "Mobile number" (exact) matches the <strong> label; avoids matching the
    // "Your mobile number is retained" sentence which has different surrounding text
    expect(screen.queryByText("Mobile number")).not.toBeNull();
  });

  it("shows OTP account-identification section when FF_AUTH=true", () => {
    mockFlags.FF_AUTH = true;
    renderPolicy();
    expect(screen.getByText(/account identification/i)).toBeDefined();
  });

  it("shows mobile-retention copy when FF_AUTH=true", () => {
    mockFlags.FF_AUTH = true;
    renderPolicy();
    expect(screen.getByText(/mobile number is retained/i)).toBeDefined();
  });
});

describe("PrivacyPolicy — FF_USER_CARDS gating", () => {
  it("hides Saved-cards ID bullet when FF_USER_CARDS=false", () => {
    mockFlags.FF_USER_CARDS = false;
    renderPolicy();
    expect(screen.queryByText(/saved-cards id/i)).toBeNull();
  });

  it("shows Saved-cards ID bullet when FF_USER_CARDS=true", () => {
    mockFlags.FF_USER_CARDS = true;
    renderPolicy();
    expect(screen.getByText(/saved-cards id/i)).toBeDefined();
  });
});

describe("PrivacyPolicy — FF_ANALYTICS gating", () => {
  it("shows no-tracking copy when FF_ANALYTICS=false", () => {
    mockFlags.FF_ANALYTICS = false;
    renderPolicy();
    expect(screen.getByText(/do not use third-party tracking cookies/i)).toBeDefined();
  });

  it("hides Third-party processors section when FF_AUTH=false and FF_ANALYTICS=false", () => {
    mockFlags.FF_AUTH = false;
    mockFlags.FF_ANALYTICS = false;
    renderPolicy();
    expect(screen.queryByText(/third-party processors/i)).toBeNull();
  });

  it("shows Google Analytics entry in Third-party processors when FF_ANALYTICS=true", () => {
    mockFlags.FF_ANALYTICS = true;
    renderPolicy();
    // "Google Analytics (GA4)" appears in both the Third-party processors list and the
    // browser storage section — use getAllByText and confirm at least one is present
    expect(screen.getAllByText(/google analytics \(ga4\)/i).length).toBeGreaterThan(0);
  });

  it("shows Third-party processors section when only FF_ANALYTICS=true", () => {
    mockFlags.FF_AUTH = false;
    mockFlags.FF_ANALYTICS = true;
    renderPolicy();
    expect(screen.getByText(/third-party processors/i)).toBeDefined();
  });
});

describe("PrivacyPolicy — FF_PRIVACY_POLICY gate", () => {
  it("redirects to home when FF_PRIVACY_POLICY=false", () => {
    mockFlags.FF_PRIVACY_POLICY = false;
    const { container } = renderPolicy();
    // Navigate replaces content — the policy heading should not render
    expect(container.querySelector("h1")).toBeNull();
  });

  it("renders policy page when FF_PRIVACY_POLICY=true", () => {
    mockFlags.FF_PRIVACY_POLICY = true;
    renderPolicy();
    expect(screen.getByRole("heading", { name: /privacy policy/i })).toBeDefined();
  });
});

describe("PrivacyPolicy — static sections always present", () => {
  it("always shows the offer data sourcing note", () => {
    mockFlags.FF_AUTH = false;
    mockFlags.FF_ANALYTICS = false;
    mockFlags.FF_USER_CARDS = false;
    renderPolicy();
    expect(screen.getByText(/pre-generated static files/i)).toBeDefined();
    expect(screen.getByText(/not a live feed/i)).toBeDefined();
  });

  it("always shows the affiliate disclosure section", () => {
    renderPolicy();
    expect(screen.getByText(/affiliate disclosure/i)).toBeDefined();
  });

  it("always shows the independent comparison disclaimer", () => {
    renderPolicy();
    expect(screen.getByText(/independent comparison tool/i)).toBeDefined();
  });
});
