import { FAQS, MENU, OFFERS, POLICIES, RESTAURANT, fullAddress, hoursSummary } from "@/lib/restaurant";

// A plain-text summary for AI assistants (the llms.txt convention), generated from
// the same data as the website so it never goes out of date.

export function GET() {
  const url = RESTAURANT.siteUrl;
  const menu = ["Starters", "Wood-fired flatbreads", "Mains", "Desserts"]
    .map((cat) => {
      const items = MENU.filter((m) => m.category === cat)
        .map((m) => `- ${m.name}, $${m.price}${m.dietary.length ? ` (${m.dietary.join(", ")})` : ""}`)
        .join("\n");
      return `### ${cat}\n${items}`;
    })
    .join("\n\n");

  const body = `# ${RESTAURANT.name}

> ${RESTAURANT.description}

- Address: ${fullAddress()}
- Phone: ${RESTAURANT.phone}
- Cuisine: ${RESTAURANT.cuisine.join(", ")}
- Price range: ${RESTAURANT.priceRange}
- Reservations: ${url}/reserve (online for up to 8 guests; an AI host on the website can also book)

## Hours (${RESTAURANT.timezoneLabel})
${hoursSummary().map((h) => `- ${h.day}: ${h.text}`).join("\n")}

## Good to know
- Parking: ${POLICIES.parking}
- Dogs: ${POLICIES.dogs}
- Kids: ${POLICIES.kids}
- Happy hour: ${POLICIES.happyHour}
- Groups and private dining: ${POLICIES.largeParties}
- Allergies: ${POLICIES.allergies}

## Offers
${OFFERS.map((o) => `- ${o.title} (${o.when}): ${o.detail}`).join("\n")}

## Menu highlights
${menu}

Full menu with allergens: ${url}/menu

## FAQ
${FAQS.map((f) => `- ${f.q} ${f.a}`).join("\n")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
