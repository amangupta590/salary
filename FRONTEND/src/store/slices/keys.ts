export function usersPageKey(params: { limit: number; skip: number; q?: string }) {
  return `${params.limit}|${params.skip}|${params.q ?? ""}`;
}

export function productsPageKey(params: {
  limit: number;
  skip: number;
  q?: string;
  sortBy?: string;
  order?: "asc" | "desc";
  category?: string;
}) {
  return `${params.limit}|${params.skip}|${params.q ?? ""}|${params.sortBy ?? ""}|${params.order ?? ""}|${params.category ?? ""}`;
}

export function cartsPageKey(params: { limit: number; skip: number }) {
  return `${params.limit}|${params.skip}`;
}
