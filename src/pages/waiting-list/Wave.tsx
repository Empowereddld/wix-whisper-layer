import { useId } from "react";

export function Wave({ values, fraction, accent }: { values: number[]; fraction: number; accent: string }) {
  const id = useId().replace(/:/g, "");
  const stop = Math.min(1, Math.max(0, fraction));
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${values.length * 5} 48`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={id}>
          <stop offset={stop} stopColor={accent} />
          <stop offset={stop} stopColor="currentColor" />
        </linearGradient>
      </defs>
      <path
        d={values.map((v, i) => `M${i * 5 + 2.5} ${24 - v * 21}v${v * 42}`).join(" ")}
        stroke={`url(#${id})`}
        fill="none"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
