import { useEffect, useState } from "react";

// Counts up to a number when it changes, unless the person prefers less motion.
export default function CountUp({ value, format }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (value === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(value);
    let frame;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / 700, 1);
      setShown(value * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return value === null || value === undefined ? "Not available" : format(Math.round(shown ?? 0));
}
