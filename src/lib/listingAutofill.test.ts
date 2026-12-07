import { describe, expect, it } from "vitest";
import { createListingAutofillPatch, getRemainingMediaSlots, type ListingImageSuggestion } from "./listingAutofill";

const suggestion: ListingImageSuggestion = {
  approved: true,
  reason: "محتوى مناسب",
  suggestedCategory: "سيارات",
  title: "سيارة هيونداي سوناتا بيضاء",
  description: "سيارة سيدان باللون الأبيض مع جنطات معدنية.",
  metadata: { color: "أبيض", transmission: "أوتوماتيك" },
};

describe("createListingAutofillPatch", () => {
  it("fills the title, description, category, and visible details of an empty listing", () => {
    const result = createListingAutofillPatch(
      { title: "", description: "", category: "" },
      {},
      suggestion,
    );

    expect(result.formPatch).toEqual({
      title: "سيارة هيونداي سوناتا بيضاء",
      description: "سيارة سيدان باللون الأبيض مع جنطات معدنية.",
      category: "سيارات",
    });
    expect(result.metadataPatch).toEqual({ color: "أبيض", transmission: "أوتوماتيك" });
    expect(result.filledCount).toBe(5);
  });

  it("never replaces text or details entered by the user", () => {
    const result = createListingAutofillPatch(
      { title: "سيارتي للبيع", description: "وصف كتبه المستخدم", category: "سيارات" },
      { color: "أبيض لؤلؤي" },
      suggestion,
    );

    expect(result.formPatch).toEqual({});
    expect(result.metadataPatch).toEqual({ transmission: "أوتوماتيك" });
    expect(result.filledCount).toBe(1);
  });

  it("does not apply details suggested for a different category", () => {
    const result = createListingAutofillPatch(
      { title: "", description: "", category: "عقارات" },
      {},
      suggestion,
    );

    expect(result.formPatch).toEqual({
      title: suggestion.title,
      description: suggestion.description,
    });
    expect(result.metadataPatch).toEqual({});
  });

  it("returns no changes for a rejected image", () => {
    const result = createListingAutofillPatch(
      { title: "", description: "", category: "" },
      {},
      { ...suggestion, approved: false },
    );

    expect(result).toEqual({ formPatch: {}, metadataPatch: {}, filledCount: 0 });
  });
});

describe("getRemainingMediaSlots", () => {
  it("allows uploads when the configured image limit is -1 (unlimited)", () => {
    expect(getRemainingMediaSlots(-1, 0)).toBe(Number.POSITIVE_INFINITY);
  });

  it("blocks uploads when a limited plan has no slots left", () => {
    expect(getRemainingMediaSlots(5, 5)).toBe(0);
  });
});
