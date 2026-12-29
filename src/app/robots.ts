import type { MetadataRoute } from "next";
import { RESTAURANT } from "@/lib/restaurant";

// Explicitly welcome AI search crawlers so assistants can read and recommend the restaurant.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Google-Extended", "ClaudeBot", "Claude-SearchBot"], allow: "/", disallow: ["/admin", "/api/"] },
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    ],
    sitemap: `${RESTAURANT.siteUrl}/sitemap.xml`,
  };
}
