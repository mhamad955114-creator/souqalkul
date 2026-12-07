export interface ListingImageSuggestion {
  approved: boolean;
  reason: string;
  suggestedCategory?: string;
  title?: string;
  description?: string;
  metadata?: Record<string, string>;
}

export interface ListingAutofillForm {
  title: string;
  description: string;
  category: string;
}

export interface ListingAutofillPatch {
  formPatch: Partial<ListingAutofillForm>;
  metadataPatch: Record<string, string>;
  filledCount: number;
}

const cleanText = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export const getRemainingMediaSlots = (maxImages: number, currentCount: number) =>
  maxImages === -1 ? Number.POSITIVE_INFINITY : Math.max(0, maxImages - currentCount);

/**
 * Builds a non-destructive patch from an image suggestion. Only empty fields
 * are filled, and details are accepted only for the category they describe.
 */
export function createListingAutofillPatch(
  currentForm: ListingAutofillForm,
  currentMetadata: Record<string, string>,
  suggestion: ListingImageSuggestion,
): ListingAutofillPatch {
  const formPatch: Partial<ListingAutofillForm> = {};
  const metadataPatch: Record<string, string> = {};

  if (!suggestion.approved) return { formPatch, metadataPatch, filledCount: 0 };

  const title = cleanText(suggestion.title, 200);
  const description = cleanText(suggestion.description, 2000);
  const suggestedCategory = cleanText(suggestion.suggestedCategory, 100);

  if (!currentForm.title.trim() && title.length >= 3) formPatch.title = title;
  if (!currentForm.description.trim() && description) formPatch.description = description;
  if (!currentForm.category && suggestedCategory) formPatch.category = suggestedCategory;

  const targetCategory = currentForm.category || suggestedCategory;
  if (targetCategory && targetCategory === suggestedCategory && suggestion.metadata) {
    for (const [key, rawValue] of Object.entries(suggestion.metadata)) {
      const value = cleanText(rawValue, 200);
      if (!currentMetadata[key]?.trim() && value) metadataPatch[key] = value;
    }
  }

  return {
    formPatch,
    metadataPatch,
    filledCount: Object.keys(formPatch).length + Object.keys(metadataPatch).length,
  };
}
