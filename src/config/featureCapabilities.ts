import type { FeatureFlags } from "@/contexts/FeatureFlagContext";

export function resolveFeatureCapabilities(flags: FeatureFlags) {
  return {
    publicAllOffers: flags.FF_PUBLIC_ALL_OFFERS,
    couponCode: flags.FF_COUPON_CODE,
    flightInternational: flags.FF_FLIGHT_INTERNATIONAL,
    cookieConsent: flags.FF_COOKIE_CONSENT,
    analytics: flags.FF_ANALYTICS,
    bookingAmountComparison: flags.FF_BOOKING_AMOUNT_COMPARISON,
    visitorCount: flags.FF_VISITOR_COUNT,
    auth: flags.FF_AUTH,
    howItWorks: flags.FF_HOW_IT_WORKS,
    about: flags.FF_ABOUT,
    contact: flags.FF_CONTACT,
    privacyPolicy: flags.FF_PRIVACY_POLICY,
    termsOfService: flags.FF_TERMS_OF_SERVICE,
    splashScreen: flags.FF_SPLASH_SCREEN,
    homeEntranceAnimation: flags.FF_HOME_ENTRANCE_ANIMATION,
    subscriptions: flags.FF_SUBSCRIPTIONS,
    userCards: flags.FF_USER_CARDS,
    notifications: flags.FF_NOTIFICATIONS,
    tieredDiscount: flags.FF_TIERED_DISCOUNT,
    instagram: flags.FF_INSTAGRAM,
    youtube: flags.FF_YOUTUBE,
  };
}
