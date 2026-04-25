import { useEffect, useState } from "react";
import { searchPixabayImages, pixabayThumbnail } from "../api/pixabay";
import type { DummyProduct } from "../types";

const PLACEHOLDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect fill="#e2e8f0" width="64" height="64"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-size="10">IMG</text></svg>`
  );

export function ProductThumb({
  product,
  size = 40,
}: {
  product: Pick<DummyProduct, "thumbnail" | "title" | "category">;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const [pixSrc, setPixSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setHasError(false);
    void (async () => {
      try {
      const hits = await searchPixabayImages({
        query: product.title || product.category,
        category: product.category,
        perPage: 3,
      });
        if (!mounted) return;
        setPixSrc(hits[0] ? pixabayThumbnail(hits[0]) : null);
      } catch {
        if (!mounted) return;
        setHasError(true);
        setPixSrc(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [product.category, product.title]);

  const src =
    failed || hasError
      ? product.thumbnail || PLACEHOLDER
      : pixSrc ?? product.thumbnail ?? PLACEHOLDER;

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800"
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="h-full w-full object-cover"
        onError={() => setFailed(true)}
      />
      {loading ? (
        <span className="absolute inset-0 animate-pulse bg-slate-200/80 dark:bg-slate-700/80" />
      ) : null}
    </div>
  );
}
