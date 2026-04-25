import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { searchPixabayImages, pixabayThumbnail } from "../api/pixabay";
import type { PixabayHit } from "../types";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { useNotifications } from "../contexts/NotificationContext";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  addProductThunk,
  fetchCategoriesThunk,
  fetchProductsPageThunk,
} from "../store/slices";

const DRAFT_KEY = "ea_product_wizard_draft";

type Branch = "electronics" | "fashion" | "grocery" | "general";

function branchForCategory(cat: string): Branch {
  const c = cat.toLowerCase();
  if (
    /laptop|phone|tablet|mobile|electronic|gadget|camera|monitor|keyboard|storage/i.test(
      c
    )
  )
    return "electronics";
  if (/shirt|shoe|watch|dress|bag|fragrance|beauty|fashion|skincare|top/i.test(c))
    return "fashion";
  if (/grocery|food|kitchen/i.test(c)) return "grocery";
  return "general";
}

export interface WizardDraft {
  step: number;
  title: string;
  description: string;
  category: string;
  brand: string;
  tags: string;
  electronics: {
    warranty: string;
    voltage: string;
    certifications: string;
    screenSize: string;
    storage: string;
    ram: string;
    processor: string;
    batteryIncluded: boolean;
  };
  fashion: { material: string; season: string };
  grocery: { expiry: string; organic: boolean };
  general: { notes: string };
  selectedImages: PixabayHit[];
  primaryImageId: number | null;
  price: string;
  compareAt: string;
  stock: string;
}

const emptyDraft = (): WizardDraft => ({
  step: 0,
  title: "",
  description: "",
  category: "",
  brand: "",
  tags: "",
  electronics: {
    warranty: "",
    voltage: "",
    certifications: "",
    screenSize: "",
    storage: "",
    ram: "",
    processor: "",
    batteryIncluded: false,
  },
  fashion: { material: "", season: "" },
  grocery: { expiry: "", organic: false },
  general: { notes: "" },
  selectedImages: [],
  primaryImageId: null,
  price: "",
  compareAt: "",
  stock: "",
});

export function ProductWizardPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { push } = useNotifications();
  const [draft, setDraft] = useState<WizardDraft>(emptyDraft);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [pixResults, setPixResults] = useState<PixabayHit[]>([]);
  const [pixLoading, setPixLoading] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const categoriesQ = useAppSelector((s) => s.products.categories);

  useEffect(() => {
    if (categoriesQ.status !== "idle") return;
    void dispatch(fetchCategoriesThunk());
  }, [dispatch, categoriesQ.status]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setResumeOpen(true);
    } catch {
      /* ignore */
    }
  }, []);

  const persist = useCallback((d: WizardDraft) => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    persist(draft);
  }, [draft, persist]);

  const branch = useMemo(
    () => (draft.category ? branchForCategory(draft.category) : "general"),
    [draft.category]
  );

  const isLaptop = /laptop/i.test(draft.category);
  const hasDisplay = /laptop|phone|tablet|monitor/i.test(draft.category);
  const mobileAccessory = /mobile-accessories|earphone|charger|cable/i.test(draft.category);

  const step0Valid =
    draft.title.trim().length >= 3 &&
    draft.description.trim().length >= 20 &&
    Boolean(draft.category) &&
    draft.brand.trim().length > 0;

  const step1Valid = useMemo(() => {
    if (branch === "electronics") {
      const base =
        draft.electronics.warranty.trim() &&
        draft.electronics.voltage.trim() &&
        draft.electronics.certifications.trim();
      if (!base) return false;
      if (hasDisplay && (!draft.electronics.screenSize || !draft.electronics.storage))
        return false;
      if (isLaptop && (!draft.electronics.ram || !draft.electronics.processor)) return false;
      return true;
    }
    if (branch === "fashion")
      return Boolean(draft.fashion.material.trim() && draft.fashion.season.trim());
    if (branch === "grocery") return Boolean(draft.grocery.expiry.trim());
    return draft.general.notes.trim().length >= 3;
  }, [draft, branch, hasDisplay, isLaptop]);

  const step2Valid =
    draft.selectedImages.length > 0 && draft.primaryImageId != null;
  const step3Valid = (() => {
    const p = Number(draft.price);
    const s = Number(draft.stock);
    return p > 0 && Number.isFinite(s) && s >= 0;
  })();

  const allStepsValid = step0Valid && step1Valid && step2Valid && step3Valid;

  const stepValid = useMemo(() => {
    if (draft.step === 0) return step0Valid;
    if (draft.step === 1) return step1Valid;
    if (draft.step === 2) return step2Valid;
    if (draft.step === 3) return step3Valid;
    return allStepsValid;
  }, [draft.step, step0Valid, step1Valid, step2Valid, step3Valid, allStepsValid]);

  async function loadPix() {
    setPixLoading(true);
    try {
      const hits = await searchPixabayImages({
        query: draft.title || draft.category || "product",
        category: draft.category || undefined,
        perPage: 24,
      });
      setPixResults(hits);
    } catch {
      setPixResults([]);
      push({ type: "error", title: "Pixabay search failed" });
    } finally {
      setPixLoading(false);
    }
  }

  useEffect(() => {
    if (draft.step === 2 && draft.title) {
      const t = window.setTimeout(loadPix, 400);
      return () => window.clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounced by step/title
  }, [draft.step, draft.title, draft.category]);

  const [creating, setCreating] = useState(false);

  async function submitProduct() {
    setCreating(true);
    try {
      const primary = draft.selectedImages.find((h) => h.id === draft.primaryImageId);
      const thumb = primary ? pixabayThumbnail(primary) : pixabayThumbnail(draft.selectedImages[0]);
      const tags = draft.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const body = {
        title: draft.title.trim(),
        description: draft.description.trim(),
        category: draft.category,
        brand: draft.brand.trim(),
        price: Number(draft.price),
        stock: Number(draft.stock),
        tags,
        thumbnail: thumb,
      };
      await dispatch(addProductThunk(body)).unwrap();
      localStorage.removeItem(DRAFT_KEY);
      void dispatch(fetchProductsPageThunk({ limit: 30, skip: 0 }));
      push({ type: "success", title: "Product created" });
      navigate("/products?page=1");
    } catch {
      push({ type: "error", title: "Create failed", message: "Check network and try again." });
    } finally {
      setCreating(false);
    }
  }

  const pct = Math.round(((draft.step + 1) / 5) * 100);

  function goStep(i: number) {
    if (i < draft.step) setDraft((d) => ({ ...d, step: i }));
  }

  function toggleImage(hit: PixabayHit) {
    setDraft((d) => {
      const exists = d.selectedImages.find((x) => x.id === hit.id);
      if (exists) {
        const selectedImages = d.selectedImages.filter((x) => x.id !== hit.id);
        const primaryImageId =
          d.primaryImageId === hit.id
            ? selectedImages[0]?.id ?? null
            : d.primaryImageId;
        return { ...d, selectedImages, primaryImageId };
      }
      if (d.selectedImages.length >= 10) return d;
      const selectedImages = [...d.selectedImages, hit];
      const primaryImageId = d.primaryImageId ?? hit.id;
      return { ...d, selectedImages, primaryImageId };
    });
  }

  function reorder(from: number, to: number) {
    setDraft((d) => {
      const arr = [...d.selectedImages];
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return { ...d, selectedImages: arr };
    });
  }

  const steps = ["Basics", "Details", "Media", "Pricing", "Review"];

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-24">
      <Link to="/products" className="text-sm text-accent hover:underline">
        ← Products
      </Link>
      <header>
        <h2 className="text-2xl font-bold text-ink">New product wizard</h2>
        <p className="text-sm text-ink-muted">Five steps with draft auto-save in local storage.</p>
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${pct}%` }}
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
          <ol className="mt-3 flex flex-wrap gap-2" aria-label="Wizard steps">
            {steps.map((label, i) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={i > draft.step}
                  onClick={() => goStep(i)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    i === draft.step
                      ? "bg-accent text-white"
                      : i < draft.step
                        ? "bg-surface-muted text-accent underline"
                        : "bg-slate-200 text-ink-muted dark:bg-slate-700"
                  }`}
                >
                  {i + 1}. {label}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </header>

      {draft.step === 0 ? (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <label className="block text-xs font-medium text-ink-muted">
            Title (min 3)
            <Input
              className="mt-1"
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Description (min 20)
            <textarea
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              rows={4}
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Category
            <select
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              value={draft.category}
              onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
            >
              <option value="">Select…</option>
              {(categoriesQ.data ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {categoriesQ.status === "loading" ? (
              <div className="mt-2">
                <LoadingSpinner size="sm" label="Loading categories..." />
              </div>
            ) : null}
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Brand
            <Input
              className="mt-1"
              value={draft.brand}
              onChange={(e) => setDraft((d) => ({ ...d, brand: e.target.value }))}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Tags (optional, comma-separated)
            <Input
              className="mt-1"
              value={draft.tags}
              onChange={(e) => setDraft((d) => ({ ...d, tags: e.target.value }))}
            />
          </label>
        </section>
      ) : null}

      {draft.step === 1 ? (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <p className="text-sm text-ink-muted">
            Branch: <strong className="text-ink">{branch}</strong> (from category)
          </p>
          {branch === "electronics" ? (
            <div className="space-y-3">
              <Input
                placeholder="Warranty period"
                value={draft.electronics.warranty}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    electronics: { ...d.electronics, warranty: e.target.value },
                  }))
                }
              />
              <Input
                placeholder="Voltage compatibility"
                value={draft.electronics.voltage}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    electronics: { ...d.electronics, voltage: e.target.value },
                  }))
                }
              />
              <Input
                placeholder="Certifications"
                value={draft.electronics.certifications}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    electronics: { ...d.electronics, certifications: e.target.value },
                  }))
                }
              />
              {hasDisplay ? (
                <>
                  <Input
                    placeholder="Screen size"
                    value={draft.electronics.screenSize}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        electronics: { ...d.electronics, screenSize: e.target.value },
                      }))
                    }
                  />
                  <Input
                    placeholder="Storage"
                    value={draft.electronics.storage}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        electronics: { ...d.electronics, storage: e.target.value },
                      }))
                    }
                  />
                </>
              ) : null}
              {isLaptop ? (
                <>
                  <Input
                    placeholder="RAM"
                    value={draft.electronics.ram}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        electronics: { ...d.electronics, ram: e.target.value },
                      }))
                    }
                  />
                  <Input
                    placeholder="Processor"
                    value={draft.electronics.processor}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        electronics: { ...d.electronics, processor: e.target.value },
                      }))
                    }
                  />
                </>
              ) : null}
              {mobileAccessory ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.electronics.batteryIncluded}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        electronics: {
                          ...d.electronics,
                          batteryIncluded: e.target.checked,
                        },
                      }))
                    }
                  />
                  Battery included
                </label>
              ) : null}
            </div>
          ) : null}
          {branch === "fashion" ? (
            <div className="space-y-3">
              <Input
                placeholder="Material"
                value={draft.fashion.material}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    fashion: { ...d.fashion, material: e.target.value },
                  }))
                }
              />
              <Input
                placeholder="Season"
                value={draft.fashion.season}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    fashion: { ...d.fashion, season: e.target.value },
                  }))
                }
              />
            </div>
          ) : null}
          {branch === "grocery" ? (
            <div className="space-y-3">
              <Input
                type="date"
                value={draft.grocery.expiry}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    grocery: { ...d.grocery, expiry: e.target.value },
                  }))
                }
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.grocery.organic}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      grocery: { ...d.grocery, organic: e.target.checked },
                    }))
                  }
                />
                Organic
              </label>
            </div>
          ) : null}
          {branch === "general" ? (
            <textarea
              className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              rows={3}
              placeholder="Notes (min 3 chars)"
              value={draft.general.notes}
              onChange={(e) =>
                setDraft((d) => ({ ...d, general: { notes: e.target.value } }))
              }
            />
          ) : null}
        </section>
      ) : null}

      {draft.step === 2 ? (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <p className="text-sm text-ink-muted">
            Pixabay results for your title. Select up to 10; pick a primary for the thumbnail.
          </p>
          {pixLoading ? <p className="text-sm">Loading images…</p> : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {pixResults.map((hit) => {
              const selected = draft.selectedImages.some((x) => x.id === hit.id);
              return (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => toggleImage(hit)}
                  className={`relative aspect-square overflow-hidden rounded-xl border-2 ${
                    selected ? "border-accent" : "border-transparent"
                  }`}
                >
                  <img
                    src={pixabayThumbnail(hit)}
                    alt={hit.tags}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>
              );
            })}
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">Selected (drag to reorder)</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {draft.selectedImages.map((hit, idx) => (
                <li
                  key={hit.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex == null || dragIndex === idx) return;
                    reorder(dragIndex, idx);
                    setDragIndex(null);
                  }}
                  className="relative h-16 w-16 cursor-grab overflow-hidden rounded-lg border border-slate-200 active:cursor-grabbing dark:border-slate-600"
                >
                  <img
                    src={pixabayThumbnail(hit)}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    className="absolute right-0 top-0 rounded-bl bg-black/60 px-1 text-[10px] text-white"
                    onClick={() => toggleImage(hit)}
                    aria-label="Remove image"
                  >
                    ✕
                  </button>
                  <label className="absolute bottom-0 left-0 right-0 bg-black/50 text-center text-[9px] text-white">
                    <input
                      type="radio"
                      name="primary"
                      className="sr-only"
                      checked={draft.primaryImageId === hit.id}
                      onChange={() =>
                        setDraft((d) => ({ ...d, primaryImageId: hit.id }))
                      }
                    />
                    Primary
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {draft.step === 3 ? (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <label className="block text-xs font-medium text-ink-muted">
            Base price (USD, &gt; 0)
            <Input
              type="number"
              className="mt-1"
              value={draft.price}
              onChange={(e) => setDraft((d) => ({ ...d, price: e.target.value }))}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Compare-at price (optional)
            <Input
              type="number"
              className="mt-1"
              value={draft.compareAt}
              onChange={(e) => setDraft((d) => ({ ...d, compareAt: e.target.value }))}
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Stock quantity
            <Input
              type="number"
              className="mt-1"
              value={draft.stock}
              onChange={(e) => setDraft((d) => ({ ...d, stock: e.target.value }))}
            />
          </label>
        </section>
      ) : null}

      {draft.step === 4 ? (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          {[
            { label: "Basics", step: 0 },
            { label: "Details", step: 1 },
            { label: "Media", step: 2 },
            { label: "Pricing", step: 3 },
          ].map((s) => (
            <div
              key={s.label}
              className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-700"
            >
              <div>
                <p className="text-xs font-semibold uppercase text-ink-muted">{s.label}</p>
                <p className="text-sm text-ink-muted">
                  {s.step === 0
                    ? `${draft.title} · ${draft.category}`
                    : s.step === 1
                      ? `Branch ${branch}`
                      : s.step === 2
                        ? `${draft.selectedImages.length} images`
                        : `$${draft.price} · stock ${draft.stock}`}
                </p>
              </div>
              <Button variant="ghost" className="!py-1 text-xs" onClick={() => goStep(s.step)}>
                Edit
              </Button>
            </div>
          ))}
          <Button
            variant="primary"
            className="w-full"
            disabled={!allStepsValid || creating}
            onClick={submitProduct}
          >
            {creating ? "Submitting..." : "Submit product"}
          </Button>
        </section>
      ) : null}

      <div className="flex justify-between gap-2">
        <Button
          variant="secondary"
          disabled={draft.step === 0}
          onClick={() => setDraft((d) => ({ ...d, step: Math.max(0, d.step - 1) }))}
        >
          Back
        </Button>
        {draft.step < 4 ? (
          <Button
            variant="primary"
            disabled={!stepValid}
            onClick={() => setDraft((d) => ({ ...d, step: d.step + 1 }))}
          >
            Next
          </Button>
        ) : null}
      </div>

      <Modal
        open={resumeOpen}
        title="Resume draft?"
        onClose={() => setResumeOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                localStorage.removeItem(DRAFT_KEY);
                setDraft(emptyDraft());
                setResumeOpen(false);
              }}
            >
              Discard draft
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                try {
                  const raw = localStorage.getItem(DRAFT_KEY);
                  if (!raw) return;
                  const parsed = JSON.parse(raw) as Partial<WizardDraft>;
                  const base = emptyDraft();
                  setDraft({
                    ...base,
                    ...parsed,
                    electronics: { ...base.electronics, ...parsed.electronics },
                    fashion: { ...base.fashion, ...parsed.fashion },
                    grocery: { ...base.grocery, ...parsed.grocery },
                    general: { ...base.general, ...parsed.general },
                    selectedImages: parsed.selectedImages ?? [],
                  });
                } catch {
                  /* ignore */
                }
                setResumeOpen(false);
              }}
            >
              Resume
            </Button>
          </>
        }
      >
        <p>A saved wizard draft was found in this browser.</p>
      </Modal>
    </div>
  );
}
