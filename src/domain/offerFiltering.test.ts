import { describe, expect, it, vi } from "vitest";
import {
  PERCENT_CC_OFFER,
  FLAT_DC_OFFER,
  PLATFORM_OFFER,
  AXIS_CC_OFFER,
  AXIS_DC_OFFER,
  HDFC_GIB_CC,
  HDFC_CT_CC,
  HDFC_IXIGO_CC,
  ICICI_CT_CC_HIGH,
} from "@/data/repositories/__fixtures__/test-offers";
import generatedOffers from "@/data/generated/offers.json";
import { mapApiOffer, type ApiOffer } from "@/domain/offerMapper";
import { filterCatalogueOffers } from "@/domain/offerFiltering";

vi.mock("@/data/generated/offers.json", () => ({
  default: [
    PERCENT_CC_OFFER, FLAT_DC_OFFER, PLATFORM_OFFER,
    AXIS_CC_OFFER, AXIS_DC_OFFER,
    HDFC_GIB_CC, HDFC_CT_CC, HDFC_IXIGO_CC, ICICI_CT_CC_HIGH,
  ],
}));

const offers = (generatedOffers as unknown as ApiOffer[]).map(mapApiOffer);
const empty = { bank: [], platform: [], paymentMethod: [], channel: [] };

describe("filterCatalogueOffers", () => {
  it("applies a strict bank filter", () => {
    const result = filterCatalogueOffers(offers, { ...empty, bank: ["HDFC"] });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((offer) => offer.bank === "HDFC")).toBe(true);
  });

  it("filters by canonical platform ID", () => {
    const result = filterCatalogueOffers(offers, {
      ...empty,
      platform: ["CLEARTRIP"],
    });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((offer) => offer.platform === "CLEARTRIP")).toBe(true);
  });

  it("uses OR within groups and AND across groups", () => {
    const result = filterCatalogueOffers(offers, {
      bank: ["HDFC", "ICICI"],
      platform: ["MAKEMYTRIP", "CLEARTRIP"],
      paymentMethod: ["CREDIT"],
      channel: [],
    });
    expect(result.length).toBeGreaterThan(0);
    expect(
      result.every(
        (offer) =>
          offer.bank !== null &&
          ["HDFC", "ICICI"].includes(offer.bank) &&
          ["MAKEMYTRIP", "CLEARTRIP"].includes(offer.platform) &&
          offer.paymentMethod === "CREDIT"
      )
    ).toBe(true);
  });
});
