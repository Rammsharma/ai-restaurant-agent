import { restaurantNow } from "@/lib/availability";
import { FAQS, MENU, POLICIES, RESTAURANT, fullAddress, hoursSummary, liveOffers } from "@/lib/restaurant";
import { listOffers } from "@/lib/store";

// A plain-text summary for AI assistants (the llms.txt convention), generated from
// the same data as the website so it never goes out of date.

export async function GET() {
  const offers = liveOffers(await listOffers(), restaurantNow().date);
  const url = RESTAURANT.siteUrl;
  const menu = ["Mediterranean", "Indian", "South Indian", "Indo-Chinese", "American", "Desserts", "Drinks"]
    .map((cat) => {
      const items = MENU.filter((m) => (cat === "Desserts" || cat === "Drinks" ? m.category === cat : m.cuisine === cat && m.category !== "Desserts" && m.category !== "Drinks"))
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
- Booking tokens: ${POLICIES.tokens} Manage a booking (change, add food, cancel) at ${RESTAURANT.siteUrl}/manage.
- Groups and private dining: ${POLICIES.largeParties}
- Rooftop parties: ${POLICIES.rooftop} Packages from $45 per guest.
- Allergies: ${POLICIES.allergies}

## Offers
${offers.map((o) => `- ${o.title} (${o.when}): ${o.detail}${o.coupon ? ` Promo code ${o.coupon.code}.` : ""}`).join("\n")}

## Menu highlights
${menu}

Full menu with allergens: ${url}/menu

## FAQ
${FAQS.map((f) => `- ${f.q} ${f.a}`).join("\n")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
