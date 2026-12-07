import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { streamChatCompletion } from "npm:@lovable.dev/ai-gateway";
import type {} from "../_shared/ai-gateway/models.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const FALLBACK_CATEGORIES = [
  "سيارات", "عقارات", "الكترونيات", "أثاث", "ملابس", "اكسسوارات", "مكياج",
  "خدمات", "وظائف", "ألعاب", "حيوانات أليفة", "معدات صناعية", "معدات زراعية",
  "مواد بناء", "مواد غذائية", "مطاعم", "أخرى",
];

type MetadataField = {
  key?: unknown;
  label?: unknown;
  type?: unknown;
  options?: unknown;
};

type CategoryDefinition = {
  category_key: string;
  fields: MetadataField[];
};

type ListingResult = {
  approved: boolean;
  reason: string;
  suggestedCategory: string;
  title: string;
  description: string;
  metadata: Record<string, string>;
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const cleanText = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

function isAllowedImageUrl(imageUrl: string) {
  try {
    const parsedUrl = new URL(imageUrl);
    if (parsedUrl.protocol !== "https:") return false;

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : "";
    let b2PublicHost = "";
    const b2PublicUrl = Deno.env.get("B2_PUBLIC_URL") || "";
    if (b2PublicUrl) {
      try {
        b2PublicHost = new URL(b2PublicUrl).hostname;
      } catch {
        b2PublicHost = "";
      }
    }

    return parsedUrl.hostname === supabaseHost ||
      parsedUrl.hostname === b2PublicHost ||
      parsedUrl.hostname.endsWith(".backblazeb2.com");
  } catch {
    return false;
  }
}

function normalizeDefinitions(rows: unknown): CategoryDefinition[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const categoryKey = cleanText((row as { category_key?: unknown }).category_key, 100);
    if (!categoryKey || categoryKey === "تعارف") return [];
    const fields = Array.isArray((row as { fields?: unknown }).fields)
      ? (row as { fields: MetadataField[] }).fields
      : [];
    return [{ category_key: categoryKey, fields }];
  });
}

function sanitizeResult(value: unknown, definitions: CategoryDefinition[]): ListingResult {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const validCategories = definitions.map((definition) => definition.category_key);
  const categories = validCategories.length > 0 ? validCategories : FALLBACK_CATEGORIES;
  const suggestedCategory = categories.includes(cleanText(raw.suggestedCategory, 100))
    ? cleanText(raw.suggestedCategory, 100)
    : "أخرى";
  const approved = raw.approved !== false;
  const definition = definitions.find((item) => item.category_key === suggestedCategory);
  const metadata: Record<string, string> = {};

  if (approved && definition && raw.metadata && typeof raw.metadata === "object") {
    const rawMetadata = raw.metadata as Record<string, unknown>;
    for (const field of definition.fields) {
      const key = cleanText(field.key, 100);
      if (!key) continue;
      const value = cleanText(rawMetadata[key], 200);
      if (!value) continue;
      if (field.type === "select" && Array.isArray(field.options)) {
        const options = field.options.filter((option): option is string => typeof option === "string");
        if (!options.includes(value)) continue;
      }
      metadata[key] = value;
    }
  }

  return {
    approved,
    reason: cleanText(raw.reason, 500) || (approved ? "محتوى مناسب" : "الصورة مخالفة لسياسة المحتوى"),
    suggestedCategory,
    title: approved ? cleanText(raw.title, 200) : "",
    description: approved ? cleanText(raw.description, 2000) : "",
    metadata: approved ? metadata : {},
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) return jsonResponse({ error: "Unauthorized" }, 401);

    const body = await req.json();
    const imageUrl = cleanText(body.imageUrl, 4000);
    const language = ["ar", "en", "tr"].includes(body.language) ? body.language : "ar";
    if (!imageUrl) return jsonResponse({ error: "Image URL is required" }, 400);
    if (!isAllowedImageUrl(imageUrl)) return jsonResponse({ error: "Invalid image URL" }, 400);

    const { data: definitionRows, error: definitionsError } = await supabaseClient
      .from("category_definitions")
      .select("category_key, fields")
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    if (definitionsError) console.error("Could not load category definitions:", definitionsError.message);
    const definitions = normalizeDefinitions(definitionRows);
    const categories = definitions.length > 0
      ? definitions.map((definition) => definition.category_key)
      : FALLBACK_CATEGORIES;

    const catalog = definitions.map((definition) => ({
      category: definition.category_key,
      fields: definition.fields.map((field) => ({
        key: field.key,
        label: field.label,
        type: field.type,
        ...(Array.isArray(field.options) ? { options: field.options } : {}),
      })),
    }));

    const languageName = language === "ar" ? "Arabic" : language === "tr" ? "Turkish" : "English";
    const stream = await streamChatCompletion({
      model: "google/gemini-3.8-flash",
      messages: [
        {
          role: "system",
          content: `You analyze marketplace photos and return JSON only. Check for explicit content, violence, weapons, hate symbols, drugs, and other unsafe content. Do not reject legitimate marketplace photos.

Create a factual listing draft from visible evidence. Write title and description in ${languageName}. The title must be concise and specific. The description must mention only visible or reliably identifiable attributes; never invent price, location, contact details, history, mileage, dimensions, or technical specifications.

Choose suggestedCategory from exactly these stored keys: ${JSON.stringify(categories)}.
Fill metadata only when visible or reliably identifiable. Use the exact field keys and exact stored option values in this catalog; omit unknown values and never translate stored keys or option values: ${JSON.stringify(catalog)}.

Return one JSON object with this shape:
{"approved":true,"reason":"محتوى مناسب","suggestedCategory":"أخرى","title":"","description":"","metadata":{}}
If rejected, set approved to false, explain briefly in reason, and leave title, description, and metadata empty.`,
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Analyze this listing photo, moderate it, and create the listing draft as JSON." },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 1400,
      temperature: 0.1,
    });

    let content = "";
    for await (const event of stream) {
      if ("choices" in event) {
        for (const choice of event.choices) content += choice.delta.content || "";
      }
    }

    let parsed: unknown = {};
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) parsed = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.error("Could not parse image analysis response:", parseError);
    }

    return jsonResponse(sanitizeResult(parsed, definitions));
  } catch (error: unknown) {
    console.error("Error in moderate-image function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return jsonResponse({ error: errorMessage }, 500);
  }
});
