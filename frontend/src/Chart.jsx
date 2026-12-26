import React, { useEffect, useRef, useState } from "react";

const COLORS = ["#2dd4bf", "#f59e0b", "#6366f1", "#ec4899", "#0ea5e9", "#84cc16", "#f97316", "#8b5cf6", "#14b8a6", "#64748b"];

// type: "scatter" (area lines), "bar" or "donut". Zooming is off so phones can scroll past charts.
export default function Chart({ title, data, type, onPick }) {
  const box = useRef(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [large, setLarge] = useState(false);

  useEffect(() => {
    const element = box.current;
    let library;
    let gone = false;
    import("plotly.js-basic-dist-min").then(({ default: Plotly }) => {
      if (gone) return;
      library = Plotly;
      const labels = data.map((item) => item.label);
      const series = type === "donut"
        ? [{ type: "pie", hole: 0.62, labels, values: data.map((item) => item.revenue), marker: { colors: COLORS }, textinfo: "percent", textposition: "inside" }]
        : [["revenue", "Revenue", COLORS[0]], ["profit", "Profit", COLORS[1]]].map(([key, name, color]) => ({
            type, name, x: labels, y: data.map((item) => item[key]), marker: { color },
            ...(type === "scatter" && { fill: "tozeroy", line: { shape: "spline", smoothing: 0.6, width: 3 } }),
          }));
      Promise.resolve(Plotly.react(element, series, {
        margin: type === "donut" ? { l: 10, r: 10, t: 10, b: 10 } : { l: 55, r: 10, t: 10, b: 50 },
        legend: { orientation: "h", y: type === "donut" ? -0.05 : 1.15 },
        font: { family: "Plus Jakarta Sans, system-ui, sans-serif", color: "#b6c8d6" },
        dragmode: false,
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        xaxis: { type: "category", automargin: true, fixedrange: true, gridcolor: "#1d3344" },
        yaxis: { tickprefix: "₹", rangemode: "tozero", automargin: true, fixedrange: true, gridcolor: "#1d3344" },
      }, { responsive: true, displayModeBar: false, scrollZoom: false, doubleClick: false })).then(() => {
        if (gone || type === "scatter") return;
        element.removeAllListeners("plotly_click");
        element.on("plotly_click", ({ points }) => pick.current?.(points[0].label));
      });
    });
    return () => {
      gone = true;
      library?.purge(element);
    };
  }, [data, type]);

  useEffect(() => { window.dispatchEvent(new Event("resize")); }, [large]);

  return (
    <section className={large ? "expanded" : ""}>
      <div className="chart-head">
        <h2>{title}</h2>
        <button onClick={() => setLarge(!large)}>{large ? "Close" : "Enlarge"}</button>
      </div>
      <div className="chart" ref={box} role="img" aria-label={`${title}. The figures are in the data tables.`} />
    </section>
  );
}
