import React from "react";

interface SparklineProps {
  values: number[];
  label: string;
}

const WIDTH = 100;
const HEIGHT = 32;
const PAD = 3;

/** Tiny trend line in the primary colour; nothing is drawn for fewer than two points. */
export const Sparkline: React.FC<SparklineProps> = ({ values, label }) => {
  let points = "";
  if (values.length >= 2) {
    const min = Math.min(...values);
    const range = Math.max(...values) - min;
    points = values
      .map((value, index) => {
        const x = PAD + (index / (values.length - 1)) * (WIDTH - 2 * PAD);
        const y = range === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((value - min) / range) * (HEIGHT - 2 * PAD);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-8 w-24 shrink-0">
      {points && (
        <polyline points={points} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "rgb(var(--color-primary))" }} />
      )}
    </svg>
  );
};
