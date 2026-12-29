import type { MetadataRoute } from "next";
import { RESTAURANT } from "@/lib/restaurant";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = RESTAURANT.siteUrl;
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/menu`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/reserve`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/rooftop`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/gallery`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/llms.txt`, changeFrequency: "weekly", priority: 0.5 },
  ];
}
