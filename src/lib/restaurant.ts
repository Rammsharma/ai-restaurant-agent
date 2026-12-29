// Single source of truth for the (fictional) restaurant.
// The website, the AI agent, the JSON-LD markup and /llms.txt all read from here,
// so the agent can never disagree with what the website says.

export type Dietary = "vegetarian" | "vegan" | "gluten-free" | "dairy-free";
export type Allergen = "dairy" | "gluten" | "nuts" | "sesame" | "eggs" | "fish" | "shellfish" | "soy";

export interface MenuItem {
  id: string;
  name: string;
  category: "Starters" | "Wood-fired flatbreads" | "Mains" | "Desserts" | "Drinks";
  price: number;
  description: string;
  dietary: Dietary[];
  allergens: Allergen[];
  spicy?: boolean;
  popular?: boolean;
}

export interface Service {
  name: string;
  open: string; // "HH:MM", restaurant local time
  close: string;
}

// 0 = Sunday ... 6 = Saturday
export const WEEKLY_HOURS: Record<number, Service[]> = {
  0: [
    { name: "Brunch", open: "10:30", close: "15:00" },
    { name: "Dinner", open: "17:00", close: "21:00" },
  ],
  1: [],
  2: [
    { name: "Lunch", open: "11:30", close: "14:30" },
    { name: "Dinner", open: "17:00", close: "22:00" },
  ],
  3: [
    { name: "Lunch", open: "11:30", close: "14:30" },
    { name: "Dinner", open: "17:00", close: "22:00" },
  ],
  4: [
    { name: "Lunch", open: "11:30", close: "14:30" },
    { name: "Dinner", open: "17:00", close: "22:00" },
  ],
  5: [
    { name: "Lunch", open: "11:30", close: "14:30" },
    { name: "Dinner", open: "17:00", close: "23:00" },
  ],
  6: [
    { name: "Lunch", open: "11:30", close: "14:30" },
    { name: "Dinner", open: "17:00", close: "23:00" },
  ],
};

// Dates the restaurant is closed regardless of the weekly schedule.
export const CLOSED_DATES: Record<string, string> = {
  "2026-12-25": "Christmas Day",
  "2027-01-01": "New Year's Day",
};

export const RESERVATION_RULES = {
  maxPartyOnline: 8,
  minLeadMinutes: 60,
  maxDaysAhead: 60,
  slotMinutes: 30,
  seatingMinutes: 90,
  lastSeatingBeforeCloseMinutes: 60,
  // Seats released for reservations per overlapping 90-minute window.
  // The rest are kept for walk-ins at the bar and patio.
  reservableCovers: 28,
  // One guest (phone number) can't hold overlapping tables, and can hold at most
  // this many upcoming reservations at once.
  maxActivePerGuest: 3,
};

export const RESTAURANT = {
  name: "Olive & Ember",
  tagline: "Wood-fired Mediterranean kitchen in East Austin",
  description:
    "Olive & Ember is a neighborhood Mediterranean restaurant cooking over a wood fire: mezze, flatbreads, whole fish and slow-braised lamb, with a dog-friendly patio and Sunday brunch.",
  cuisine: ["Mediterranean", "Greek", "Middle Eastern"],
  priceRange: "$$",
  address: {
    street: "1208 Ember Lane",
    city: "Austin",
    region: "TX",
    postalCode: "78702",
    country: "US",
  },
  geo: { lat: 30.2629, lng: -97.7296 },
  phone: "(512) 555-0142",
  phoneE164: "+15125550142",
  email: "hello@oliveandember.example",
  timezone: "America/Chicago",
  timezoneLabel: "Central Time",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  seats: 64,
};

export const POLICIES = {
  reservations:
    "Reservations are recommended for dinner, especially Friday and Saturday. Book online for up to 8 guests, up to 60 days ahead. For 9 or more guests, our events team arranges the booking.",
  walkIns: "Walk-ins are welcome. The bar and patio are first come, first served.",
  latePolicy: "We hold tables for 15 minutes past the reservation time.",
  cancellation: "Free cancellation up to 2 hours before your reservation. Please cancel if your plans change.",
  largeParties: "Parties of 9 or more and private dining (up to 30 guests in our Olive Room) are arranged with our events team.",
  parking: "Free parking in our lot behind the building, plus street parking on Ember Lane. Bike racks by the patio.",
  accessibility: "The dining room, patio and restrooms are wheelchair accessible.",
  kids: "Kids are welcome. We have high chairs and a kids' menu (pasta, chicken skewers, flatbread) for $9.",
  dogs: "Well-behaved dogs are welcome on the patio. Water bowls on request.",
  dressCode: "Casual. Come as you are.",
  corkage: "Corkage is $20 per 750ml bottle, maximum 2 bottles per table.",
  happyHour: "Happy hour Tuesday to Friday, 5:00 to 6:30 pm, at the bar and patio: half-price flatbreads and $8 house wine.",
  takeout: "Takeout is available. Call us to order and pick up at the host stand. We don't deliver.",
  allergies:
    "We list major allergens for every dish and many dishes can be adapted. Our kitchen handles nuts, sesame, gluten and shellfish, so we can't guarantee any dish is free of traces. Always tell your server about allergies.",
  giftCards: "Gift cards are available at the host stand in any amount.",
  payment: "We accept all major cards, Apple Pay and Google Pay. Gratuity is not included, except 20% for parties of 9 or more.",
};

export const MENU: MenuItem[] = [
  { id: "whipped-feta", name: "Whipped Feta & Hot Honey", category: "Starters", price: 12, description: "Whipped feta, chili honey, crushed pistachio, warm pita.", dietary: ["vegetarian"], allergens: ["dairy", "nuts", "gluten"], popular: true },
  { id: "baba-ganoush", name: "Smoky Baba Ganoush", category: "Starters", price: 11, description: "Fire-roasted eggplant, tahini, pomegranate, served with crudités (pita on request).", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: ["sesame"] },
  { id: "octopus", name: "Charred Octopus", category: "Starters", price: 19, description: "Wood-grilled octopus, fava purée, capers, lemon.", dietary: ["gluten-free", "dairy-free"], allergens: ["shellfish"] },
  { id: "cauliflower", name: "Ember-Roasted Cauliflower", category: "Starters", price: 13, description: "Whole roasted cauliflower, tahini, herbs, sumac.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: ["sesame"] },
  { id: "kofta", name: "Lamb Kofta Skewers", category: "Starters", price: 16, description: "Spiced lamb skewers, garlic yogurt, pickled onions.", dietary: ["gluten-free"], allergens: ["dairy"], spicy: true },

  { id: "margherita", name: "Margherita Flatbread", category: "Wood-fired flatbreads", price: 15, description: "Tomato, mozzarella, basil, olive oil. Gluten-free crust +$3.", dietary: ["vegetarian"], allergens: ["gluten", "dairy"] },
  { id: "spicy-lamb", name: "Spicy Lamb & Pine Nut Flatbread", category: "Wood-fired flatbreads", price: 18, description: "Lamb, Aleppo pepper, pine nuts, mint yogurt. Gluten-free crust +$3.", dietary: [], allergens: ["gluten", "dairy", "nuts"], spicy: true, popular: true },
  { id: "mushroom", name: "Wild Mushroom & Truffle Flatbread", category: "Wood-fired flatbreads", price: 17, description: "Roasted mushrooms, fontina, thyme, truffle oil. Gluten-free crust +$3.", dietary: ["vegetarian"], allergens: ["gluten", "dairy"] },

  { id: "branzino", name: "Whole Grilled Branzino", category: "Mains", price: 32, description: "Wood-grilled whole branzino, lemon, herbs, charred greens.", dietary: ["gluten-free", "dairy-free"], allergens: ["fish"], popular: true },
  { id: "lamb-shoulder", name: "Slow-Braised Lamb Shoulder", category: "Mains", price: 34, description: "Eight-hour lamb shoulder, saffron rice, yogurt, herbs. Serves one generously.", dietary: ["gluten-free"], allergens: ["dairy"], popular: true },
  { id: "souvlaki", name: "Chicken Souvlaki Plate", category: "Mains", price: 24, description: "Grilled chicken, tzatziki, Greek salad, lemon potatoes.", dietary: ["gluten-free"], allergens: ["dairy"] },
  { id: "seafood-orzo", name: "Saffron Seafood Orzo", category: "Mains", price: 29, description: "Shrimp, mussels and calamari, saffron tomato broth, orzo.", dietary: [], allergens: ["shellfish", "gluten", "dairy"] },
  { id: "falafel-bowl", name: "Falafel Bowl", category: "Mains", price: 19, description: "Crispy falafel, hummus, tabbouleh-style quinoa, pickles, tahini.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: ["sesame"] },

  { id: "olive-oil-cake", name: "Olive Oil Cake", category: "Desserts", price: 10, description: "Citrus olive oil cake, mascarpone cream.", dietary: ["vegetarian"], allergens: ["gluten", "dairy", "eggs"] },
  { id: "baklava", name: "Pistachio Baklava", category: "Desserts", price: 9, description: "Flaky pastry, pistachio, orange blossom honey.", dietary: ["vegetarian"], allergens: ["gluten", "dairy", "nuts"], popular: true },
  { id: "chocolate-mousse", name: "Dark Chocolate Mousse", category: "Desserts", price: 10, description: "Dark chocolate mousse, sea salt, olive oil.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy", "eggs"] },
  { id: "sorbet", name: "Seasonal Sorbet", category: "Desserts", price: 8, description: "Two scoops, flavors change weekly.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },

  { id: "mint-lemonade", name: "Fresh Mint Lemonade", category: "Drinks", price: 6, description: "House lemonade, mint, a touch of honey (agave on request).", dietary: ["vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "old-fashioned", name: "Ember Old Fashioned", category: "Drinks", price: 15, description: "Smoked bourbon, fig, orange bitters.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "assyrtiko", name: "Assyrtiko (glass)", category: "Drinks", price: 13, description: "Crisp Greek white wine from Santorini.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
];

export interface Offer {
  id: string;
  title: string;
  when: string;
  detail: string;
  image: string;
  /** Short line for the announcement bar. */
  banner: string;
  /** Last day the offer runs (restaurant local date). Leave out for ongoing offers. */
  endsOn?: string;
}

// Offers shown on the site and known to the AI host (get_restaurant_info, topic "offers_events").
export const OFFERS: Offer[] = [
  {
    id: "new-years-eve",
    title: "New Year's Eve by the Fire",
    when: "Thursday, December 31 · 5 to 10 pm",
    detail: "A five-course tasting menu from the wood fire with a glass of Champagne. $95 per guest, wine pairing +$45. Reservations required.",
    image: "/images/nye.jpg",
    banner: "New Year's Eve tasting menu, 5 courses with Champagne, $95. Tables are going fast.",
    endsOn: "2026-12-31",
  },
  {
    id: "golden-hour",
    title: "Golden Hour",
    when: "Tuesday to Friday · 5 to 6:30 pm",
    detail: "Half-price wood-fired flatbreads and $8 house wine at the bar and on the patio.",
    image: "/images/happyhour.jpg",
    banner: "Golden Hour, Tue to Fri 5 to 6:30 pm: half-price flatbreads and $8 house wine.",
  },
  {
    id: "sunday-brunch",
    title: "Sunday Brunch",
    when: "Sundays · 10:30 am to 3 pm",
    detail: "Bottomless mimosas for $22 with any brunch main. Dogs welcome on the patio.",
    image: "/images/brunch.jpg",
    banner: "Sunday Brunch: bottomless mimosas $22 with any brunch main.",
  },
  {
    id: "date-night",
    title: "Date Night Tuesday",
    when: "Tuesdays · from 5 pm",
    detail: "Three courses for two with a bottle of house wine, $89 for the table.",
    image: "/images/dining.jpg",
    banner: "Date Night Tuesday: three courses for two with a bottle of wine, $89.",
  },
];

/** Offers still running on the given date (YYYY-MM-DD). */
export const activeOffers = (today?: string | null) => OFFERS.filter((o) => !o.endsOn || !today || today <= o.endsOn);

/** Every menu item has a matching photo in /public/images. */
export const menuImage = (id: string) => `/images/${id}.jpg`;

export const FAQS: { q: string; a: string }[] = [
  { q: "Do I need a reservation?", a: POLICIES.reservations + " " + POLICIES.walkIns },
  { q: "Do you have vegan and gluten-free options?", a: "Yes. Every dish is labeled. Vegan favorites include the Falafel Bowl, Smoky Baba Ganoush and Ember-Roasted Cauliflower, and all flatbreads come on a gluten-free crust for $3." },
  { q: "Where can I park?", a: POLICIES.parking },
  { q: "Can I bring my dog?", a: POLICIES.dogs },
  { q: "Do you host large groups or private events?", a: POLICIES.largeParties },
  { q: "Is there a kids' menu?", a: POLICIES.kids },
  { q: "Do you have happy hour?", a: POLICIES.happyHour },
  { q: "What's your cancellation policy?", a: POLICIES.cancellation + " " + POLICIES.latePolicy },
];

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function formatTime12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function hoursSummary(): { day: string; text: string }[] {
  // Monday-first for display
  return [1, 2, 3, 4, 5, 6, 0].map((d) => ({
    day: DAY_NAMES[d],
    text: WEEKLY_HOURS[d].length
      ? WEEKLY_HOURS[d].map((s) => `${s.name} ${formatTime12(s.open)}–${formatTime12(s.close)}`).join(" · ")
      : "Closed",
  }));
}

export function fullAddress(): string {
  const a = RESTAURANT.address;
  return `${a.street}, ${a.city}, ${a.region} ${a.postalCode}`;
}
