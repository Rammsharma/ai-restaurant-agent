import { useId } from "react";
import type { CurrencyCode } from "@/lib/currency";

// Small inline flags (emoji flags don't render on Windows).
export default function Flag({ code, className = "h-3.5 w-5" }: { code: CurrencyCode; className?: string }) {
  const id = useId();
  const common = { className: `${className} shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10`, preserveAspectRatio: "none" as const, "aria-hidden": true };

  switch (code) {
    case "USD":
      return (
        <svg viewBox="0 0 38 26" {...common}>
          <rect width="38" height="26" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={i * 2} width="38" height="2" fill="#B22234" />
          ))}
          <rect width="16" height="14" fill="#3C3B6E" />
          {[2.5, 6.5, 10.5].flatMap((y) => [2.5, 6.5, 10.5, 14].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#fff" />))}
        </svg>
      );
    case "INR":
      return (
        <svg viewBox="0 0 30 20" {...common}>
          <rect width="30" height="6.67" fill="#FF9933" />
          <rect y="6.67" width="30" height="6.67" fill="#fff" />
          <rect y="13.33" width="30" height="6.67" fill="#138808" />
          <circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.8" />
          <circle cx="15" cy="10" r="0.6" fill="#000080" />
        </svg>
      );
    case "EUR":
      return (
        <svg viewBox="0 0 30 20" {...common}>
          <rect width="30" height="20" fill="#003399" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <circle key={i} cx={15 + Math.cos(a) * 6} cy={10 + Math.sin(a) * 6} r="0.95" fill="#FFCC00" />;
          })}
        </svg>
      );
    case "GBP":
      return (
        <svg viewBox="0 0 60 30" {...common}>
          <clipPath id={`${id}s`}>
            <path d="M0,0 v30 h60 v-30 z" />
          </clipPath>
          <clipPath id={`${id}t`}>
            <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
          </clipPath>
          <g clipPath={`url(#${id}s)`}>
            <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
            <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
            <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}t)`} stroke="#C8102E" strokeWidth="4" />
            <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
            <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
          </g>
        </svg>
      );
    case "AED":
      return (
        <svg viewBox="0 0 30 20" {...common}>
          <rect width="30" height="6.67" fill="#00732F" />
          <rect y="6.67" width="30" height="6.67" fill="#fff" />
          <rect y="13.33" width="30" height="6.67" fill="#000" />
          <rect width="8" height="20" fill="#FF0000" />
        </svg>
      );
  }
}
