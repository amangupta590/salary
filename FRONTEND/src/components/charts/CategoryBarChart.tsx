import * as d3 from "d3";
import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";

export interface CategoryDatum {
  category: string;
  value: number;
}

export function CategoryBarChart({
  data,
  height = 280,
  onDrillLabel,
}: {
  data: CategoryDatum[];
  height?: number;
  /** If set, called instead of default navigation */
  onDrillLabel?: (category: string) => void;
}) {
  const ref = useRef<SVGSVGElement | null>(null);
  const navigate = useNavigate();

  const sorted = useMemo(
    () => [...data].sort((a, b) => b.value - a.value).slice(0, 12),
    [data]
  );

  useEffect(() => {
    const svgEl = ref.current;
    if (!svgEl || !sorted.length) return;

    const margin = { top: 16, right: 12, bottom: 40, left: 36 };
    const width = svgEl.clientWidth || 600;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(svgEl)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("role", "img")
      .attr("aria-label", "Revenue by category");

    svg.selectAll("*").remove();

    const root = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3
      .scaleBand()
      .domain(sorted.map((d) => d.category))
      .range([0, innerW])
      .padding(0.25);

    const y = d3
      .scaleLinear()
      .domain([0, d3.max(sorted, (d) => d.value) ?? 1])
      .nice()
      .range([innerH, 0]);

    const color = d3
      .scaleOrdinal<string, string>()
      .domain(sorted.map((d) => d.category))
      .range(d3.schemeTableau10);

    root
      .append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-28)")
      .style("text-anchor", "end")
      .attr("dx", "-0.4em")
      .attr("dy", "0.35em")
      .attr("class", "fill-ink-muted text-[10px]");

    root.append("g").call(
      d3
        .axisLeft(y)
        .ticks(5)
        .tickFormat((v) => `$${Number(v) / 1000}k`)
    );

    root
      .selectAll("rect")
      .data(sorted)
      .join("rect")
      .attr("x", (d) => x(d.category) ?? 0)
      .attr("y", innerH)
      .attr("width", x.bandwidth())
      .attr("height", 0)
      .attr("fill", (d) => color(d.category))
      .attr("rx", 4)
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", (d) => `View orders for ${d.category}`)
      .style("cursor", "pointer")
      .on("click", (_evt, d) => {
        if (onDrillLabel) onDrillLabel(d.category);
        else
          navigate({
            pathname: "/orders",
            search: `?category=${encodeURIComponent(d.category)}`,
          });
      })
      .on("keydown", (evt, d) => {
        if (evt.key === "Enter" || evt.key === " ") {
          evt.preventDefault();
          if (onDrillLabel) onDrillLabel(d.category);
          else
            navigate({
              pathname: "/orders",
              search: `?category=${encodeURIComponent(d.category)}`,
            });
        }
      })
      .transition()
      .duration(600)
      .ease(d3.easeCubicOut)
      .attr("y", (d) => y(d.value))
      .attr("height", (d) => innerH - y(d.value));
  }, [sorted, height, navigate, onDrillLabel]);

  if (!sorted.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-ink-muted dark:border-slate-600">
        No chart data yet.
      </p>
    );
  }

  return <svg ref={ref} className="h-auto w-full" height={height} />;
}
