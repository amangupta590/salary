import { pixabayClient } from "./client";
import type { PixabayHit, PixabayResponse } from "../types";

const DEFAULT_KEY = "55578391-5ce7d0bb63fe70d685824117b";

function getKey(): string {
  return import.meta.env.VITE_PIXABAY_KEY ?? DEFAULT_KEY;
}

/** Pixabay category values: see https://pixabay.com/api/docs/#api_search_images */
const PIXABAY_CATEGORIES = [
  "backgrounds",
  "fashion",
  "nature",
  "science",
  "education",
  "feelings",
  "health",
  "people",
  "religion",
  "places",
  "animals",
  "industry",
  "computer",
  "food",
  "sports",
  "transportation",
  "travel",
  "buildings",
  "business",
  "music",
] as const;

function mapProductCategoryToPixabay(category: string): (typeof PIXABAY_CATEGORIES)[number] {
  const c = category.toLowerCase();
  if (c.includes("phone") || c.includes("laptop") || c.includes("electronic"))
    return "computer";
  if (c.includes("beauty") || c.includes("fragrance")) return "fashion";
  if (c.includes("grocery") || c.includes("food")) return "food";
  if (c.includes("furniture") || c.includes("home")) return "buildings";
  if (c.includes("vehicle") || c.includes("automotive")) return "transportation";
  if (c.includes("sport")) return "sports";
  return "business";
}

const cache = new Map<string, { hits: PixabayHit[]; at: number }>();
const CACHE_MS = 1000 * 60 * 30;

export async function searchPixabayImages(options: {
  query: string;
  category?: string;
  perPage?: number;
}): Promise<PixabayHit[]> {
  const perPage = options.perPage ?? 20;
  const category = options.category
    ? mapProductCategoryToPixabay(options.category)
    : undefined;
  const cacheKey = `${options.query}|${category ?? ""}|${perPage}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.hits;

  const { data } = await pixabayClient.get<PixabayResponse>("", {
    params: {
      key: getKey(),
      q: options.query || "product",
      image_type: "photo",
      safesearch: "true",
      per_page: perPage,
      ...(category ? { category } : {}),
    },
  });

  const hits = data.hits ?? [];
  cache.set(cacheKey, { hits, at: Date.now() });
  return hits;
}

export function pixabayThumbnail(hit: PixabayHit): string {
  return hit.previewURL || hit.webformatURL;
}
