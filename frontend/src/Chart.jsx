import React, { useEffect, useRef } from "react";

// Draws revenue and profit with Plotly, as lines ("scatter") or bars.
export default function Chart({ title, data, type }) {
  const box = useRef(null);

  useEffect(() => {
    const element = box.current;
    let library;
    let gone = false;
    // Plotly is large, so it's downloaded only when a chart is first needed.
    import("plotly.js-basic-dist-min").then(({ default: Plotly }) => {
      if (gone) return;
      library = Plotly;
      const series = [["revenue", "Revenue", "#0b6e69"], ["profit", "Profit", "#d97706"]].map(([key, name, color]) => ({
        type,
        name,
        x: data.map((item) => item.label),
        y: data.map((item) => item[key]),
        marker: { color },
      }));
      Plotly.react(element, series, {
        margin: { l: 60, r: 10, t: 10, b: 60 },
        legend: { orientation: "h", y: 1.15 },
        xaxis: { type: "category", automargin: true },
        yaxis: { tickprefix: "₹", rangemode: "tozero", automargin: true },
      }, { responsive: true, displayModeBar: false });
    });
    return () => {
      gone = true;
      library?.purge(element);
    };
  }, [data, type]);

  return (
    <section>
      <h2>{title}</h2>
      <div className="chart" ref={box} role="img" aria-label={`${title}. The figures are in the table below.`} />
    </section>
  );
}
