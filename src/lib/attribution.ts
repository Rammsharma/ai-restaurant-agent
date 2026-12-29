// Classifies where a visitor came from. Used by the browser (first visit) and the server.
// ChatGPT adds utm_source=chatgpt.com to links it shows, and AI assistants send referrers,
// which is how we attribute visits and bookings to AI search.

export interface Attribution {
  source: string; // e.g. "ChatGPT", "Google", "Direct"
  medium: "ai" | "search" | "social" | "referral" | "direct" | "campaign";
  referrer?: string;
  utmSource?: string;
  utmCampaign?: string;
  landingPath?: string;
}

const AI_SOURCES: [RegExp, string][] = [
  [/chatgpt\.com|chat\.openai\.com|openai/i, "ChatGPT"],
  [/perplexity/i, "Perplexity"],
  [/gemini\.google|bard\.google/i, "Gemini"],
  [/copilot\.microsoft|bing\.com\/chat/i, "Copilot"],
  [/claude\.ai|anthropic/i, "Claude"],
  [/meta\.ai/i, "Meta AI"],
];
const SEARCH: [RegExp, string][] = [
  [/google\./i, "Google"],
  [/bing\.com/i, "Bing"],
  [/duckduckgo/i, "DuckDuckGo"],
  [/yahoo\./i, "Yahoo"],
];
const SOCIAL: [RegExp, string][] = [
  [/facebook|fb\.com/i, "Facebook"],
  [/instagram/i, "Instagram"],
  [/tiktok/i, "TikTok"],
  [/yelp/i, "Yelp"],
  [/t\.co|twitter|x\.com/i, "X"],
];

function match(value: string, list: [RegExp, string][]): string | undefined {
  return list.find(([re]) => re.test(value))?.[1];
}

export function classify(input: { referrer?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; landingPath?: string; ownHost?: string }): Attribution {
  const { referrer, utmSource, utmCampaign, landingPath } = input;
  const base = { referrer: referrer || undefined, utmSource: utmSource || undefined, utmCampaign: utmCampaign || undefined, landingPath };

  for (const value of [utmSource, referrer]) {
    if (!value) continue;
    const ai = match(value, AI_SOURCES);
    if (ai) return { ...base, source: ai, medium: "ai" };
  }
  if (utmSource) {
    const social = match(utmSource, SOCIAL);
    if (social) return { ...base, source: social, medium: "social" };
    return { ...base, source: utmSource, medium: "campaign" };
  }
  if (referrer) {
    let host = referrer;
    try {
      host = new URL(referrer).hostname;
    } catch {
      /* keep raw */
    }
    if (input.ownHost && host === input.ownHost) return { ...base, source: "Direct", medium: "direct" };
    const search = match(host, SEARCH);
    if (search) return { ...base, source: search, medium: "search" };
    const social = match(host, SOCIAL);
    if (social) return { ...base, source: social, medium: "social" };
    return { ...base, source: host.replace(/^www\./, ""), medium: "referral" };
  }
  return { ...base, source: "Direct", medium: "direct" };
}

export const isAiSource = (source?: string) => AI_SOURCES.some(([, name]) => name === source);
