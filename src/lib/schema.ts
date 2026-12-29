import { FAQS, RESTAURANT, WEEKLY_HOURS, DAY_NAMES } from "./restaurant";

// schema.org markup: how search engines and AI assistants read the business
// (name, address, hours, cuisine, reservations) without guessing from page text.

export function restaurantJsonLd() {
  const url = RESTAURANT.siteUrl;
  const hours = Object.entries(WEEKLY_HOURS).flatMap(([day, services]) =>
    services.map((s) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${DAY_NAMES[Number(day)]}`,
      opens: s.open,
      closes: s.close,
    })),
  );
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": `${url}/#restaurant`,
    name: RESTAURANT.name,
    description: RESTAURANT.description,
    url,
    telephone: RESTAURANT.phoneE164,
    email: RESTAURANT.email,
    priceRange: RESTAURANT.priceRange,
    servesCuisine: RESTAURANT.cuisine,
    acceptsReservations: true,
    hasMenu: `${url}/menu`,
    address: {
      "@type": "PostalAddress",
      streetAddress: RESTAURANT.address.street,
      addressLocality: RESTAURANT.address.city,
      addressRegion: RESTAURANT.address.region,
      postalCode: RESTAURANT.address.postalCode,
      addressCountry: RESTAURANT.address.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: RESTAURANT.geo.lat, longitude: RESTAURANT.geo.lng },
    openingHoursSpecification: hours,
    amenityFeature: [
      { "@type": "LocationFeatureSpecification", name: "Dog-friendly patio", value: true },
      { "@type": "LocationFeatureSpecification", name: "Free parking", value: true },
      { "@type": "LocationFeatureSpecification", name: "Wheelchair accessible", value: true },
    ],
    potentialAction: {
      "@type": "ReserveAction",
      target: { "@type": "EntryPoint", urlTemplate: `${url}/reserve`, actionPlatform: ["https://schema.org/DesktopWebPlatform", "https://schema.org/MobileWebPlatform"] },
      result: { "@type": "FoodEstablishmentReservation", name: `Table at ${RESTAURANT.name}` },
    },
  };
}

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Safe to drop into a <script type="application/ld+json"> tag. */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
