import { dummyJson } from "./client";
import type { DummyProduct } from "../types";

export interface ProductsPage {
  products: DummyProduct[];
  total: number;
  skip: number;
  limit: number;
}

const LOCAL_CREATED_PRODUCTS_KEY = "ea_created_products";

export function stripMetaSuffix(description: string): string {
  const marker = "\n\n__meta:";
  const idx = description.indexOf(marker);
  return idx >= 0 ? description.slice(0, idx).trim() : description;
}

function safeReadLocalCreated(): DummyProduct[] {
  try {
    const raw = localStorage.getItem(LOCAL_CREATED_PRODUCTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DummyProduct[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((p) => ({ ...p, description: stripMetaSuffix(p.description ?? "") }));
  } catch {
    return [];
  }
}

function safeWriteLocalCreated(products: DummyProduct[]) {
  try {
    localStorage.setItem(LOCAL_CREATED_PRODUCTS_KEY, JSON.stringify(products));
  } catch {
    /* ignore local storage write failures */
  }
}

function normalizeProduct(partial: Partial<DummyProduct>): DummyProduct {
  const now = new Date().toISOString();
  return {
    id: partial.id ?? Date.now(),
    title: partial.title ?? "Untitled product",
    description: stripMetaSuffix(partial.description ?? ""),
    category: partial.category ?? "misc",
    price: partial.price ?? 0,
    discountPercentage: partial.discountPercentage ?? 0,
    rating: partial.rating ?? 0,
    stock: partial.stock ?? 0,
    tags: partial.tags ?? [],
    brand: partial.brand ?? "Unknown",
    sku: partial.sku ?? `LOCAL-${Date.now()}`,
    weight: partial.weight ?? 0,
    dimensions: partial.dimensions ?? { width: 0, height: 0, depth: 0 },
    warrantyInformation: partial.warrantyInformation ?? "",
    shippingInformation: partial.shippingInformation ?? "",
    availabilityStatus: partial.availabilityStatus ?? "In Stock",
    reviews: partial.reviews ?? [],
    returnPolicy: partial.returnPolicy ?? "",
    minimumOrderQuantity: partial.minimumOrderQuantity ?? 1,
    meta: partial.meta ?? { createdAt: now, updatedAt: now, barcode: "", qrCode: "" },
    images: partial.images ?? [],
    thumbnail: partial.thumbnail ?? "",
  };
}

export function getLocalCreatedProducts(): DummyProduct[] {
  return safeReadLocalCreated();
}

export function isLocalCreatedProduct(id: number): boolean {
  return safeReadLocalCreated().some((p) => p.id === id);
}

export function addLocalCreatedProduct(product: Partial<DummyProduct>): DummyProduct {
  const next = normalizeProduct(product);
  const current = safeReadLocalCreated();
  const withoutDup = current.filter((p) => p.id !== next.id);
  safeWriteLocalCreated([next, ...withoutDup]);
  return next;
}

export function updateLocalCreatedProduct(
  id: number,
  patch: Partial<Pick<DummyProduct, "title" | "price" | "stock" | "description">>
) {
  const current = safeReadLocalCreated();
  const updated = current.map((p) => (p.id === id ? normalizeProduct({ ...p, ...patch }) : p));
  safeWriteLocalCreated(updated);
}

export function removeLocalCreatedProduct(id: number) {
  const current = safeReadLocalCreated();
  safeWriteLocalCreated(current.filter((p) => p.id !== id));
}

export async function fetchProducts(params: {
  limit: number;
  skip: number;
  q?: string;
  sortBy?: string;
  order?: "asc" | "desc";
  category?: string;
}): Promise<ProductsPage> {
  const { limit, skip, q, sortBy, order, category } = params;
  if (category?.trim() && !q?.trim()) {
    const { data } = await dummyJson.get<ProductsPage>(
      `/products/category/${encodeURIComponent(category.trim())}`,
      { params: { limit, skip } }
    );
    return data;
  }
  if (q?.trim()) {
    const { data } = await dummyJson.get<ProductsPage>("/products/search", {
      params: { q: q.trim(), limit, skip, sortBy, order },
    });
    return data;
  }
  const { data } = await dummyJson.get<ProductsPage>("/products", {
    params: { limit, skip, sortBy, order },
  });
  return data;
}

export async function fetchProductById(id: number): Promise<DummyProduct> {
  const { data } = await dummyJson.get<DummyProduct>(`/products/${id}`);
  return data;
}

export async function fetchCategories(): Promise<string[]> {
  const { data } = await dummyJson.get<string[]>("/products/category-list");
  return data;
}

export async function updateProduct(
  id: number,
  partial: Partial<Pick<DummyProduct, "title" | "price" | "stock" | "description">>
): Promise<DummyProduct> {
  const { data } = await dummyJson.put<DummyProduct>(`/products/${id}`, partial);
  return data;
}

export async function deleteProduct(id: number): Promise<DummyProduct> {
  const { data } = await dummyJson.delete<DummyProduct>(`/products/${id}`);
  return data;
}

export async function addProduct(body: Record<string, unknown>): Promise<DummyProduct> {
  const { data } = await dummyJson.post<Partial<DummyProduct>>("/products/add", body);
  return addLocalCreatedProduct(data);
}
