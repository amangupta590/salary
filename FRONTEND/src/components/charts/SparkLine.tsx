import * as d3 from "d3";
import { useEffect, useId, useRef } from "react";

/** Small D3 line chart for dashboard activity trend */
export function SparkLine({ values, height = 48 }: { values: number[]; height?: number }) {
  const ref = useRef<SVGSVGElement | null>(null);
  const gradId = useId().replace(/:/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el || values.length < 2) return;
    const width = el.clientWidth || 200;
    const margin = { top: 4, right: 4, bottom: 4, left: 4 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(el).attr("viewBox", `0 0 ${width} ${height}`);
    svg.selectAll("*").remove();
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, values.length - 1]).range([0, innerW]);
    const y = d3
      .scaleLinear()
      .domain([d3.min(values) ?? 0, d3.max(values) ?? 1])
      .nice()
      .range([innerH, 0]);

    const line = d3
      .line<number>()
      .x((_, i) => x(i))
      .y((d) => y(d))
      .curve(d3.curveMonotoneX);

    g.append("path")
      .datum(values)
      .attr("fill", "none")
      .attr("stroke", "rgb(99, 102, 241)")
      .attr("stroke-width", 2)
      .attr("d", line);

    const area = d3
      .area<number>()
      .x((_, i) => x(i))
      .y0(innerH)
      .y1((d) => y(d))
      .curve(d3.curveMonotoneX);

    const grad = svg
      .append("defs")
      .append("linearGradient")
      .attr("id", gradId)
      .attr("x1", "0")
      .attr("x2", "0")
      .attr("y1", "0")
      .attr("y2", "1");
    grad.append("stop").attr("offset", "0%").attr("stop-color", "rgb(99, 102, 241)").attr("stop-opacity", 0.25);
    grad.append("stop").attr("offset", "100%").attr("stop-color", "rgb(99, 102, 241)").attr("stop-opacity", 0);

    g.append("path")
      .datum(values)
      .attr("fill", `url(#${gradId})`)
      .attr("d", area);
  }, [values, height, gradId]);

  return (
    <svg
      ref={ref}
      className="w-full"
      height={height}
      role="img"
      aria-label="Activity trend"
    />
  );
}
