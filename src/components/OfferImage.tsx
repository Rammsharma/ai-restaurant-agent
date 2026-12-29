import Image from "next/image";

/** Site photos go through next/image; a pasted https:// link is shown as-is. */
export default function OfferImage({ src, sizes, className }: { src: string; sizes: string; className?: string }) {
  if (src.startsWith("/")) return <Image src={src} alt="" fill sizes={sizes} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`absolute inset-0 h-full w-full ${className ?? ""}`} loading="lazy" referrerPolicy="no-referrer" />;
}

/** Colours for each banner theme. */
export const THEME_STYLE = {
  gold: { shade: "from-[#1a140a]/95 via-[#1a140a]/70 to-[#1a140a]/10", accent: "text-gold-300", chip: "bg-gold-400 text-[#14120e]", ring: "border-gold-300/60" },
  ember: { shade: "from-[#2a0f04]/95 via-[#3a1606]/70 to-transparent", accent: "text-ember-400", chip: "bg-ember-500 text-white", ring: "border-ember-400/60" },
  olive: { shade: "from-[#141a0b]/95 via-[#1f2812]/70 to-transparent", accent: "text-olive-100", chip: "bg-olive-600 text-white", ring: "border-olive-100/50" },
  night: { shade: "from-[#07080c]/95 via-[#0c0e16]/75 to-transparent", accent: "text-sky-200", chip: "bg-white text-[#0c0e16]", ring: "border-white/40" },
} as const;
