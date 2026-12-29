import { isVeg, type MenuItem } from "@/lib/restaurant";

/** The Indian food-label mark: a green dot in a green square for vegetarian, red for non-vegetarian. */
export function VegMark({ veg, size = 14, className = "" }: { veg: boolean; size?: number; className?: string }) {
  const color = veg ? "#1a9c3e" : "#d0312d";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      role="img"
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      className={`inline-block shrink-0 ${className}`}
    >
      <title>{veg ? "Vegetarian" : "Non-vegetarian"}</title>
      <rect x="0.75" y="0.75" width="12.5" height="12.5" rx="2" fill="white" stroke={color} strokeWidth="1.5" />
      <circle cx="7" cy="7" r="3.4" fill={color} />
    </svg>
  );
}

export function ItemVegMark({ item, ...rest }: { item: MenuItem; size?: number; className?: string }) {
  return <VegMark veg={isVeg(item)} {...rest} />;
}
