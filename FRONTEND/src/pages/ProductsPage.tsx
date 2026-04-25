import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  getLocalCreatedProducts,
  isLocalCreatedProduct,
  removeLocalCreatedProduct,
  stripMetaSuffix,
  updateLocalCreatedProduct,
} from "../api/products";
import type { DummyProduct } from "../types";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { ErrorFallback } from "../components/ErrorFallback";
import { ProductThumb } from "../components/ProductThumb";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  deleteProductThunk,
  fetchCategoriesThunk,
  fetchProductsPageThunk,
  productsPageKey,
  updateProductThunk,
} from "../store/slices";

const HEADER_ROW = 40;

export function ProductsPage() {
  const dispatch = useAppDispatch();
  const { can } = useAuth();
  const { push } = useNotifications();
  const [sp, setSp] = useSearchParams();
  const [localCreated, setLocalCreated] = useState<DummyProduct[]>(() =>
    getLocalCreatedProducts()
  );

  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const pageSize = Math.min(100, Math.max(10, Number(sp.get("pageSize") ?? "30") || 30));
  const qRaw = sp.get("q") ?? "";
  const sortBy = sp.get("sortBy") ?? "title";
  const order = (sp.get("order") as "asc" | "desc") || "asc";
  const category = sp.get("category") ?? "";
  const minPrice = sp.get("minPrice") ?? "";
  const maxPrice = sp.get("maxPrice") ?? "";
  const brand = sp.get("brand") ?? "";

  const debouncedQ = useDebouncedValue(qRaw, 400);
  const skip = (page - 1) * pageSize;

  const categoriesQ = useAppSelector((s) => s.products.categories);
  const listKey = productsPageKey({
    limit: pageSize,
    skip,
    q: debouncedQ || undefined,
    sortBy,
    order,
    category: category || undefined,
  });
  const listQuery = useAppSelector(
    (s) => s.products.pages[listKey] ?? { status: "idle" as const }
  );

  useEffect(() => {
    if (categoriesQ.status === "idle") {
      void dispatch(fetchCategoriesThunk());
    }
  }, [dispatch, categoriesQ.status]);

  useEffect(() => {
    void dispatch(
      fetchProductsPageThunk({
        limit: pageSize,
        skip,
        q: debouncedQ || undefined,
        sortBy,
        order,
        category: category || undefined,
      })
    );
  }, [dispatch, pageSize, skip, debouncedQ, sortBy, order, category]);

  const mergedRows = useMemo(() => {
    const localIds = new Set(localCreated.map((p) => p.id));
    const remote = (listQuery.data?.products ?? []).filter((p) => !localIds.has(p.id));
    return page === 1 ? [...localCreated, ...remote] : remote;
  }, [localCreated, listQuery.data?.products, page]);

  const totalPages = useMemo(() => {
    const t = listQuery.data?.total ?? 0;
    return Math.max(1, Math.ceil(t / pageSize));
  }, [listQuery.data?.total, pageSize]);

  const filteredRows = useMemo(() => {
    let rows = mergedRows;
    const q = debouncedQ.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;
    const b = brand.trim().toLowerCase();
    const c = category.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
      );
    }
    if (c) rows = rows.filter((p) => p.category.toLowerCase() === c);
    if (min != null && !Number.isNaN(min))
      rows = rows.filter((p) => p.price >= min);
    if (max != null && !Number.isNaN(max))
      rows = rows.filter((p) => p.price <= max);
    if (b) rows = rows.filter((p) => p.brand?.toLowerCase().includes(b));
    const sorted = [...rows];
    sorted.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "price") {
        cmp = a.price - b.price;
      } else {
        // Default and fallback: title sort
        cmp = a.title.localeCompare(b.title);
      }
      return order === "desc" ? -cmp : cmp;
    });
    return sorted;
  }, [mergedRows, debouncedQ, category, minPrice, maxPrice, brand, sortBy, order]);

  const activeFilterCount = [qRaw, category, minPrice, maxPrice, brand].filter(
    (v) => String(v).trim().length > 0
  ).length;
  const totalItems = listQuery.data?.total ?? 0;
  const pageStart = totalItems > 0 ? skip + 1 : 0;
  const pageEnd = skip + filteredRows.length;

  const parentRef = useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: filteredRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 12,
  });

  const [selected, setSelected] = useState<DummyProduct | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DummyProduct | null>(null);
  const undoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [undoVisible, setUndoVisible] = useState(false);
  const pendingLocalDeleteRef = useRef<DummyProduct | null>(null);

  const [saving, setSaving] = useState(false);

  async function saveProduct(
    args: {
      id: number;
      patch: Partial<Pick<DummyProduct, "title" | "price" | "stock" | "description">>;
      isLocal: boolean;
    }
  ) {
    setSaving(true);
    try {
      if (!args.isLocal) {
        await dispatch(updateProductThunk({ id: args.id, patch: args.patch })).unwrap();
      }
      updateLocalCreatedProduct(args.id, args.patch);
      setLocalCreated(getLocalCreatedProducts());
      void dispatch(
        fetchProductsPageThunk({
          limit: pageSize,
          skip,
          q: debouncedQ || undefined,
          sortBy,
          order,
          category: category || undefined,
        })
      );
      push({ type: "success", title: "Product saved" });
    } catch {
      push({ type: "error", title: "Update failed", message: "Changes were reverted." });
    } finally {
      setSaving(false);
    }
  }

  async function removeRemoteProduct(id: number) {
    try {
      await dispatch(deleteProductThunk(id)).unwrap();
      removeLocalCreatedProduct(id);
      setLocalCreated(getLocalCreatedProducts());
      pendingLocalDeleteRef.current = null;
      void dispatch(
        fetchProductsPageThunk({
          limit: pageSize,
          skip,
          q: debouncedQ || undefined,
          sortBy,
          order,
          category: category || undefined,
        })
      );
      push({ type: "success", title: "Product deleted" });
    } catch {
      if (pendingLocalDeleteRef.current) {
        setLocalCreated((prev) => [pendingLocalDeleteRef.current!, ...prev]);
        pendingLocalDeleteRef.current = null;
      }
      push({ type: "error", title: "Delete failed", message: "Retry from the list." });
    }
  }

  const scheduleDelete = useCallback(
    (p: DummyProduct) => {
      if (undoRef.current) clearTimeout(undoRef.current);
      if (localCreated.some((x) => x.id === p.id)) {
        pendingLocalDeleteRef.current = p;
        setLocalCreated((prev) => prev.filter((x) => x.id !== p.id));
      } else {
        pendingLocalDeleteRef.current = null;
      }
      push({
        type: "info",
        title: "Product removed",
        message: "Undo within 8 seconds.",
      });
      setUndoVisible(true);
      const isLocal = localCreated.some((x) => x.id === p.id);
      undoRef.current = setTimeout(() => {
        if (isLocal) {
          removeLocalCreatedProduct(p.id);
          setLocalCreated(getLocalCreatedProducts());
          pendingLocalDeleteRef.current = null;
          push({ type: "success", title: "Product deleted" });
        } else {
          void removeRemoteProduct(p.id);
        }
        undoRef.current = null;
        setUndoVisible(false);
      }, 8000);
    },
    [push, localCreated, removeRemoteProduct]
  );

  const undoDelete = useCallback(() => {
    if (undoRef.current) {
      clearTimeout(undoRef.current);
      undoRef.current = null;
    }
    setUndoVisible(false);
    if (pendingLocalDeleteRef.current) {
      setLocalCreated((prev) => [pendingLocalDeleteRef.current!, ...prev]);
      pendingLocalDeleteRef.current = null;
    }
    void dispatch(
      fetchProductsPageThunk({
        limit: pageSize,
        skip,
        q: debouncedQ || undefined,
        sortBy,
        order,
        category: category || undefined,
      })
    );
    push({ type: "success", title: "Delete cancelled" });
  }, [dispatch, push, pageSize, skip, debouncedQ, sortBy, order, category]);

  function setParam(key: string, value: string | null) {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
      if (key !== "page") next.set("page", "1");
      return next;
    });
  }

  if (listQuery.status === "failed") {
    return (
      <ErrorFallback
        message={listQuery.error}
        onRetry={() =>
          void dispatch(
            fetchProductsPageThunk({
              limit: pageSize,
              skip,
              q: debouncedQ || undefined,
              sortBy,
              order,
              category: category || undefined,
            })
          )
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-ink">Products</h2>
          <p className="text-sm text-ink-muted">
            Browse, filter, and update catalog items with in-place editing.
          </p>
        </div>
        <Link
          to="/products/new"
          className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
        >
          + New product
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm dark:border-slate-700">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Filters {activeFilterCount ? `(${activeFilterCount} active)` : ""}
          </p>
          {activeFilterCount ? (
            <Button
              variant="ghost"
              className="!px-2 !py-1 text-xs"
              onClick={() => {
                setSp((prev) => {
                  const next = new URLSearchParams(prev);
                  next.delete("q");
                  next.delete("category");
                  next.delete("minPrice");
                  next.delete("maxPrice");
                  next.delete("brand");
                  next.set("page", "1");
                  return next;
                });
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Input
            aria-label="Search products"
            placeholder="Search title or brand..."
            value={qRaw}
            onChange={(e) => {
              setSp((prev) => {
                const n = new URLSearchParams(prev);
                const v = e.target.value;
                if (v) n.set("q", v);
                else n.delete("q");
                n.set("page", "1");
                return n;
              });
            }}
          />
          <select
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            value={category}
            onChange={(e) => setParam("category", e.target.value)}
            aria-label="Category"
          >
            <option value="">All categories</option>
            {(categoriesQ.data ?? []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [sb, ord] = e.target.value.split(":");
              setSp((prev) => {
                const n = new URLSearchParams(prev);
                n.set("sortBy", sb);
                n.set("order", ord as "asc" | "desc");
                n.set("page", "1");
                return n;
              });
            }}
            aria-label="Sort"
          >
            <option value="title:asc">Title A–Z</option>
            <option value="title:desc">Title Z–A</option>
            <option value="price:asc">Price low to high</option>
            <option value="price:desc">Price high to low</option>
          </select>
          <Input
            aria-label="Min price"
            placeholder="Min $"
            value={minPrice}
            onChange={(e) => setParam("minPrice", e.target.value)}
            type="number"
          />
          <Input
            aria-label="Max price"
            placeholder="Max $"
            value={maxPrice}
            onChange={(e) => setParam("maxPrice", e.target.value)}
            type="number"
          />
          <Input
            aria-label="Brand contains"
            placeholder="Brand contains..."
            value={brand}
            onChange={(e) => setParam("brand", e.target.value)}
          />
        </div>
      </section>
      {listQuery.status === "loading" ? (
        <div className="rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <LoadingSpinner label="Loading products..." />
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm dark:border-slate-700">
        <div
          className="flex border-b border-slate-200 bg-surface-muted/95 px-3 py-2 text-xs font-semibold uppercase text-ink-muted dark:border-slate-600"
          style={{ height: HEADER_ROW }}
        >
          <div className="w-12 shrink-0" />
          <div className="min-w-[200px] flex-1">Product</div>
          <div className="hidden w-28 shrink-0 sm:block">Category</div>
          <div className="w-24 shrink-0 text-right">Price</div>
          <div className="w-20 shrink-0 text-right">Stock</div>
          <div className="w-28 shrink-0 text-right">Actions</div>
        </div>
        <div
          ref={parentRef}
          className="h-[min(70vh,600px)] overflow-auto"
          role="grid"
          aria-label="Product list"
        >
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              position: "relative",
            }}
          >
          {rowVirtualizer.getVirtualItems().map((vi) => {
            const p = filteredRows[vi.index];
            if (!p) return null;
            return (
              <div
                key={p.id}
                className="absolute left-0 right-0 flex items-center border-b border-slate-100 px-3 py-2 text-sm hover:bg-surface-muted/40 dark:border-slate-800"
                style={{ transform: `translateY(${vi.start}px)` }}
              >
                <div className="w-12 shrink-0">
                  <ProductThumb product={p} size={40} />
                </div>
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate font-medium text-ink">{p.title}</p>
                  <p className="truncate text-xs text-ink-muted">{p.brand}</p>
                </div>
                <div className="hidden w-28 shrink-0 sm:block">
                  <span className="inline-flex max-w-full truncate rounded-full bg-surface-muted px-2 py-1 text-[11px] text-ink-muted">
                    {p.category}
                  </span>
                </div>
                <div className="w-24 shrink-0 text-right font-medium tabular-nums">
                  ${p.price.toFixed(2)}
                </div>
                <div className="w-20 shrink-0 text-right tabular-nums">
                  <span
                    className={`rounded-full px-2 py-1 text-[11px] ${
                      p.stock < 15
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                    }`}
                  >
                    {p.stock}
                  </span>
                </div>
                <div className="flex w-28 shrink-0 justify-end gap-1">
                  <Button
                    variant="ghost"
                    className="!px-2 !py-1 text-xs text-accent"
                    onClick={() => setSelected(p)}
                  >
                    Edit
                  </Button>
                  {can("products:delete") ? (
                    <Button
                      variant="ghost"
                      className="!px-2 !py-1 text-xs text-rose-600"
                      onClick={() => setDeleteTarget(p)}
                    >
                      Del
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-surface px-3 py-2 dark:border-slate-700">
        <p className="text-xs text-ink-muted">
          Showing {pageStart}–{pageEnd} of {totalItems} items · Page {page}/{totalPages}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setParam("page", String(page - 1))}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setParam("page", String(page + 1))}
          >
            Next
          </Button>
          {undoVisible ? (
            <Button variant="primary" className="!px-3" onClick={undoDelete}>
              Undo delete
            </Button>
          ) : null}
        </div>
      </div>

      {selected ? (
        <button
          type="button"
          aria-label="Close product panel"
          className="fixed inset-0 z-20 bg-slate-900/30 backdrop-blur-[1px]"
          onClick={() => setSelected(null)}
        />
      ) : null}
      <ProductEditPanel
        product={selected}
        onClose={() => setSelected(null)}
        isSaving={saving}
        onSave={(patch) => {
          if (!selected) return;
          const cleanedDescription =
            typeof patch.description === "string"
              ? stripMetaSuffix(patch.description)
              : patch.description;
          void saveProduct({
            id: selected.id,
            patch: {
              ...patch,
              description: cleanedDescription,
            },
            isLocal: isLocalCreatedProduct(selected.id),
          });
          setSelected({ ...selected, ...patch, description: cleanedDescription ?? selected.description });
        }}
        canEdit={can("products:edit")}
      />

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete product?"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) scheduleDelete(deleteTarget);
                setDeleteTarget(null);
              }}
            >
              Remove (undo available)
            </Button>
          </>
        }
      >
        <p>
          {deleteTarget
            ? `“${deleteTarget.title}” will be hidden immediately. The API delete runs after 8s unless you undo.`
            : null}
        </p>
      </Modal>
    </div>
  );
}

function ProductEditPanel({
  product,
  onClose,
  isSaving,
  onSave,
  canEdit,
}: {
  product: DummyProduct | null;
  onClose: () => void;
  isSaving: boolean;
  onSave: (patch: Partial<Pick<DummyProduct, "title" | "price" | "stock" | "description">>) => void;
  canEdit: boolean;
}) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [description, setDescription] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!product) return;
    setTitle(product.title);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setDescription(stripMetaSuffix(product.description));
    setDirty(false);
  }, [product]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-y-0 right-0 z-30 w-full max-w-md border-l border-slate-200 bg-surface shadow-2xl dark:border-slate-700"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-panel-title"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
        <h2 id="product-panel-title" className="text-lg font-semibold">
          Edit product
        </h2>
        <Button variant="ghost" onClick={onClose} aria-label="Close panel">
          ✕
        </Button>
      </div>
      <div
        className="space-y-4 overflow-y-auto p-4 pb-28"
        style={{ maxHeight: "calc(100vh - 140px)" }}
      >
        <div className="flex gap-3">
          <ProductThumb product={product} size={72} />
          <p className="text-xs text-ink-muted">Thumbnail uses Pixabay when available.</p>
        </div>
        <label className="block text-xs font-medium text-ink-muted">
          Title
          <Input
            className="mt-1"
            value={title}
            disabled={!canEdit}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Price
          <Input
            className="mt-1"
            type="number"
            value={price}
            disabled={!canEdit}
            onChange={(e) => {
              setPrice(e.target.value);
              setDirty(true);
            }}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Stock
          <Input
            className="mt-1"
            type="number"
            value={stock}
            disabled={!canEdit}
            onChange={(e) => {
              setStock(e.target.value);
              setDirty(true);
            }}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Description
          <textarea
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            rows={5}
            value={description}
            disabled={!canEdit}
            onChange={(e) => {
              setDescription(e.target.value);
              setDirty(true);
            }}
          />
        </label>
        <ReviewsBlock productId={product.id} reviews={product.reviews} />
      </div>
      <div className="absolute bottom-0 left-0 right-0 flex gap-2 border-t border-slate-200 bg-surface p-4 dark:border-slate-700">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Close
        </Button>
        <Button
          variant="primary"
          className="flex-1"
          disabled={!canEdit || !dirty || isSaving}
          onClick={() =>
            onSave({
              title,
              price: Number(price),
              stock: Number(stock),
              description,
            })
          }
        >
          {isSaving ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}

function ReviewsBlock({
  productId,
  reviews,
}: {
  productId: number;
  reviews: DummyProduct["reviews"];
}) {
  const storageKey = `ea_comments_${productId}`;
  const [local, setLocal] = useState<
    { rating: number; comment: string; reviewerName: string; date: string }[]
  >(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [comment, setComment] = useState("");
  const merged = useMemo(() => {
    const apiRows = reviews.map((r) => ({
      reviewerName: r.reviewerName,
      rating: r.rating,
      comment: r.comment,
      date: r.date,
    }));
    const localRows = local.map((r) => ({
      ...r,
      date: r.date || new Date().toISOString(),
    }));
    return [...apiRows, ...localRows];
  }, [reviews, local]);

  function add() {
    if (!comment.trim()) return;
    const row = {
      rating: 5,
      comment: comment.trim(),
      reviewerName: "Admin",
      date: new Date().toISOString(),
    };
    const next = [...local, row];
    setLocal(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
    setComment("");
  }

  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-600">
      <h3 className="text-sm font-semibold text-ink">Comments & reviews</h3>
      <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto text-xs">
        {merged.map((r, i) => (
          <li key={i} className="rounded-lg bg-surface-muted/80 p-2">
            <span className="font-medium">{r.reviewerName}</span>{" "}
            <span className="text-ink-muted">★{r.rating}</span>
            <p className="text-ink-muted">{r.comment}</p>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <Input
          placeholder="Add moderation note…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          aria-label="New comment"
        />
        <Button type="button" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}
