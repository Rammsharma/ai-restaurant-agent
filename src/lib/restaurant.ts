// Single source of truth for the (fictional) restaurant.
// The website, the AI agent, the JSON-LD markup and /llms.txt all read from here,
// so the agent can never disagree with what the website says.

export type Dietary = "vegetarian" | "vegan" | "gluten-free" | "dairy-free";
export type Allergen = "dairy" | "gluten" | "nuts" | "sesame" | "eggs" | "fish" | "shellfish" | "soy";

export type Cuisine = "Mediterranean" | "Indian" | "South Indian" | "Indo-Chinese" | "American" | "Global";

export interface MenuItem {
  id: string;
  name: string;
  cuisine: Cuisine;
  category: "Starters" | "Wood-fired flatbreads" | "Mains" | "Sides" | "Desserts" | "Drinks";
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
  1: [
    { name: "Lunch", open: "11:30", close: "14:30" },
    { name: "Dinner", open: "17:00", close: "22:00" },
  ],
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
  // "Only N left" shows on a time when this many suitable tables or fewer are free.
  fewTablesLeft: 3,
  // One guest (phone number) can't hold overlapping tables, and can hold at most
  // this many upcoming reservations at once.
  maxActivePerGuest: 3,
};

/**
 * Token amounts (deposits). The first booking is free; these apply when a guest books
 * again while holding another booking, changes a booking, or pre-orders food.
 * Every token is credited to the final bill.
 */
export const DEPOSIT_RULES = {
  repeatBookingUsd: 10,
  changeFeeUsd: 5,
  preorderPercent: 25,
  preorderMinUsd: 10,
  // Extra food added later only needs a top-up token when it comes to at least this much.
  minTopUpUsd: 5,
  maxPreorderQty: 20,
  // A table waiting for its token is held this long, then released.
  holdMinutes: 15,
  // Tokens are refunded if the booking is cancelled at least this long before.
  refundHoursBefore: 2,
};

export interface DiningTable {
  /** Short code shown to guests, e.g. "R1 T4" = Room 1, Table 4. */
  id: string;
  room: string;
  seats: number;
  /** Inactive tables (repairs, rearranged floor) are never offered. */
  active: boolean;
}

/**
 * The floor plan the database starts with. After the first run, tables live in the
 * database and staff change them from the dashboard. The bar and patio stay walk-in only.
 */
export const DEFAULT_TABLES: DiningTable[] = [
  ...[2, 2, 2, 4, 4, 4, 6, 8].map((seats, i) => ({ id: `R1 T${i + 1}`, room: "Main Dining Room", seats, active: true })),
  ...[2, 2, 4, 4, 6, 8].map((seats, i) => ({ id: `R2 T${i + 1}`, room: "Ember Room", seats, active: true })),
];

/** A table suits a party if it seats them without leaving too many chairs empty. */
export const tableFits = (t: DiningTable, party: number) => t.seats >= party && t.seats <= Math.max(party * 2, party + 2) - (party === 1 ? 1 : 0);

export const RESTAURANT = {
  name: "Olive & Ember",
  tagline: "Global fire kitchen in East Austin",
  description:
    "Olive & Ember is a modern fire kitchen in East Austin: Mediterranean, Indian, South Indian, Indo-Chinese and American dishes from the tandoor, wok, grill and wood oven, with a rooftop for private parties, a dog-friendly patio and Sunday brunch.",
  cuisine: ["Mediterranean", "Indian", "South Indian", "Indo-Chinese", "American"],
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
  tokens: `Your first booking is free. A small token is paid online for an extra booking ($${DEPOSIT_RULES.repeatBookingUsd}), for changing the date, time or guests ($${DEPOSIT_RULES.changeFeeUsd}), and for food pre-orders (${DEPOSIT_RULES.preorderPercent}% of the food, at least $${DEPOSIT_RULES.preorderMinUsd}). Every token is credited to your bill and refunded if you cancel at least ${DEPOSIT_RULES.refundHoursBefore} hours before.`,
  cancellation: "Free cancellation up to 2 hours before your reservation. Please cancel if your plans change.",
  largeParties: "Parties of 9 or more and private events are arranged with our events team: the Olive Room seats up to 30, and the Rooftop hosts up to 60 seated or 100 standing.",
  rooftop:
    "Our Rooftop has a skyline view of downtown Austin, a private bar, heaters and a retractable canopy. It's for private events (birthdays, anniversaries, engagements, team nights) from 5 to 11 pm on days we're open, for 15 to 100 guests. Book through the events team or the Rooftop page.",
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

/** Vegetarian means no meat, fish or egg; it is the green dot on the menu. */
export const isVeg = (m: MenuItem) => m.dietary.includes("vegetarian");

/** The slim menu the pre-order picker needs (sent to the browser). */
export const preorderMenu = () =>
  MENU.map((m) => ({ id: m.id, name: m.name, priceUsd: m.price, category: m.category, cuisine: m.cuisine, veg: isVeg(m) }));
export type PreorderMenuItem = ReturnType<typeof preorderMenu>[number];

export const MENU: MenuItem[] = [
  { id: "whipped-feta", name: "Whipped Feta & Hot Honey", cuisine: "Mediterranean", category: "Starters", price: 12, description: "Whipped feta, chili honey, crushed pistachio, warm pita.", dietary: ["vegetarian"], allergens: ["dairy", "nuts", "gluten"], popular: true },
  { id: "baba-ganoush", name: "Smoky Baba Ganoush", cuisine: "Mediterranean", category: "Starters", price: 11, description: "Fire-roasted eggplant, tahini, pomegranate, served with crudités (pita on request).", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: ["sesame"] },
  { id: "octopus", name: "Charred Octopus", cuisine: "Mediterranean", category: "Starters", price: 19, description: "Wood-grilled octopus, fava purée, capers, lemon.", dietary: ["gluten-free", "dairy-free"], allergens: ["shellfish"] },
  { id: "cauliflower", name: "Ember-Roasted Cauliflower", cuisine: "Mediterranean", category: "Starters", price: 13, description: "Whole roasted cauliflower, tahini, herbs, sumac.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: ["sesame"] },
  { id: "kofta", name: "Lamb Kofta Skewers", cuisine: "Mediterranean", category: "Starters", price: 16, description: "Spiced lamb skewers, garlic yogurt, pickled onions.", dietary: ["gluten-free"], allergens: ["dairy"], spicy: true },

  { id: "margherita", name: "Margherita Flatbread", cuisine: "Mediterranean", category: "Wood-fired flatbreads", price: 15, description: "Tomato, mozzarella, basil, olive oil. Gluten-free crust +$3.", dietary: ["vegetarian"], allergens: ["gluten", "dairy"] },
  { id: "spicy-lamb", name: "Spicy Lamb & Pine Nut Flatbread", cuisine: "Mediterranean", category: "Wood-fired flatbreads", price: 18, description: "Lamb, Aleppo pepper, pine nuts, mint yogurt. Gluten-free crust +$3.", dietary: [], allergens: ["gluten", "dairy", "nuts"], spicy: true, popular: true },
  { id: "mushroom", name: "Wild Mushroom & Truffle Flatbread", cuisine: "Mediterranean", category: "Wood-fired flatbreads", price: 17, description: "Roasted mushrooms, fontina, thyme, truffle oil. Gluten-free crust +$3.", dietary: ["vegetarian"], allergens: ["gluten", "dairy"] },

  { id: "branzino", name: "Whole Grilled Branzino", cuisine: "Mediterranean", category: "Mains", price: 32, description: "Wood-grilled whole branzino, lemon, herbs, charred greens.", dietary: ["gluten-free", "dairy-free"], allergens: ["fish"], popular: true },
  { id: "lamb-shoulder", name: "Slow-Braised Lamb Shoulder", cuisine: "Mediterranean", category: "Mains", price: 34, description: "Eight-hour lamb shoulder, saffron rice, yogurt, herbs. Serves one generously.", dietary: ["gluten-free"], allergens: ["dairy"], popular: true },
  { id: "souvlaki", name: "Chicken Souvlaki Plate", cuisine: "Mediterranean", category: "Mains", price: 24, description: "Grilled chicken, tzatziki, Greek salad, lemon potatoes.", dietary: ["gluten-free"], allergens: ["dairy"] },
  { id: "seafood-orzo", name: "Saffron Seafood Orzo", cuisine: "Mediterranean", category: "Mains", price: 29, description: "Shrimp, mussels and calamari, saffron tomato broth, orzo.", dietary: [], allergens: ["shellfish", "gluten", "dairy"] },
  { id: "falafel-bowl", name: "Falafel Bowl", cuisine: "Mediterranean", category: "Mains", price: 19, description: "Crispy falafel, hummus, tabbouleh-style quinoa, pickles, tahini.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: ["sesame"] },

  { id: "paneer-tikka", name: "Paneer Tikka", cuisine: "Indian", category: "Starters", price: 15, description: "Cottage cheese, peppers and onion in spiced yogurt, charred in the tandoor. Mint chutney.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"], spicy: true },
  { id: "tandoori-chicken", name: "Tandoori Chicken", cuisine: "Indian", category: "Starters", price: 19, description: "Half chicken in yogurt and Kashmiri chili, cooked in the tandoor. Onion salad, lemon.", dietary: ["gluten-free"], allergens: ["dairy"], spicy: true },
  { id: "butter-chicken", name: "Butter Chicken", cuisine: "Indian", category: "Mains", price: 22, description: "Tandoor-charred chicken in a silky tomato, butter and fenugreek gravy.", dietary: ["gluten-free"], allergens: ["dairy", "nuts"], popular: true },
  { id: "chicken-biryani", name: "Hyderabadi Chicken Biryani", cuisine: "Indian", category: "Mains", price: 24, description: "Dum-cooked basmati rice, saffron, fried onion, mint. Served with raita.", dietary: ["gluten-free"], allergens: ["dairy"], spicy: true, popular: true },
  { id: "palak-paneer", name: "Palak Paneer", cuisine: "Indian", category: "Mains", price: 18, description: "Paneer in a garlicky spinach gravy with cumin and ginger.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"] },
  { id: "dal-makhani", name: "Dal Makhani", cuisine: "Indian", category: "Mains", price: 17, description: "Black lentils slow-cooked overnight with butter and cream.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"] },
  { id: "garlic-naan", name: "Garlic Butter Naan", cuisine: "Indian", category: "Sides", price: 5, description: "Tandoor-baked naan, garlic, coriander, butter.", dietary: ["vegetarian"], allergens: ["gluten", "dairy"] },

  { id: "idli-sambar", name: "Idli Sambar", cuisine: "South Indian", category: "Starters", price: 11, description: "Steamed rice and lentil cakes with sambar, coconut and tomato chutneys.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "medu-vada", name: "Medu Vada", cuisine: "South Indian", category: "Starters", price: 10, description: "Crispy lentil doughnuts with sambar and coconut chutney.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "masala-dosa", name: "Masala Dosa", cuisine: "South Indian", category: "Mains", price: 14, description: "Crisp rice and lentil crepe filled with spiced potato. Sambar and chutneys. Cooked in oil.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [], popular: true },
  { id: "uttapam", name: "Onion Tomato Uttapam", cuisine: "South Indian", category: "Mains", price: 13, description: "Thick rice pancake topped with onion, tomato, green chili and coriander.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [], spicy: true },

  { id: "spring-rolls", name: "Crispy Spring Rolls", cuisine: "Indo-Chinese", category: "Starters", price: 11, description: "Vegetable spring rolls with sweet chili sauce.", dietary: ["vegan", "vegetarian", "dairy-free"], allergens: ["gluten", "soy"] },
  { id: "dim-sum", name: "Steamed Dim Sum", cuisine: "Indo-Chinese", category: "Starters", price: 14, description: "Six chicken and vegetable dumplings, chili oil, black vinegar soy.", dietary: ["dairy-free"], allergens: ["gluten", "soy", "sesame"] },
  { id: "chilli-chicken", name: "Chilli Chicken", cuisine: "Indo-Chinese", category: "Starters", price: 17, description: "Crispy chicken tossed in a fiery wok with green chili, peppers and soy.", dietary: ["dairy-free"], allergens: ["gluten", "soy", "eggs"], spicy: true, popular: true },
  { id: "manchurian", name: "Veg Manchurian", cuisine: "Indo-Chinese", category: "Mains", price: 15, description: "Vegetable dumplings in a garlic, ginger and soy gravy.", dietary: ["vegan", "vegetarian", "dairy-free"], allergens: ["gluten", "soy"] },
  { id: "hakka-noodles", name: "Veg Hakka Noodles", cuisine: "Indo-Chinese", category: "Mains", price: 15, description: "Wok-tossed noodles, cabbage, peppers, spring onion, soy.", dietary: ["vegan", "vegetarian", "dairy-free"], allergens: ["gluten", "soy"] },
  { id: "fried-rice", name: "Egg Fried Rice", cuisine: "Indo-Chinese", category: "Sides", price: 12, description: "Wok-fried jasmine rice, egg, spring onion, soy.", dietary: ["vegetarian", "dairy-free"], allergens: ["eggs", "soy", "gluten"] },

  { id: "buffalo-wings", name: "Buffalo Wings", cuisine: "American", category: "Starters", price: 15, description: "Eight crispy wings in buffalo sauce, blue cheese dip, celery.", dietary: ["gluten-free"], allergens: ["dairy"], spicy: true },
  { id: "smash-burger", name: "Double Smash Burger", cuisine: "American", category: "Mains", price: 19, description: "Two smashed beef patties, American cheese, pickles, house sauce, brioche bun, fries.", dietary: [], allergens: ["gluten", "dairy", "eggs", "sesame"], popular: true },
  { id: "bbq-ribs", name: "Smoked BBQ Ribs", cuisine: "American", category: "Mains", price: 32, description: "Half rack of oak-smoked pork ribs, Texas BBQ sauce, slaw.", dietary: ["gluten-free", "dairy-free"], allergens: [] },
  { id: "mac-cheese", name: "Truffle Mac & Cheese", cuisine: "American", category: "Sides", price: 12, description: "Three-cheese sauce, crispy breadcrumbs, truffle oil.", dietary: ["vegetarian"], allergens: ["gluten", "dairy"] },
  { id: "loaded-fries", name: "Loaded Fries", cuisine: "American", category: "Sides", price: 10, description: "Fries, cheddar sauce, jalapeños, spring onion, sour cream.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"], spicy: true },

  { id: "olive-oil-cake", name: "Olive Oil Cake", cuisine: "Mediterranean", category: "Desserts", price: 10, description: "Citrus olive oil cake, mascarpone cream.", dietary: ["vegetarian"], allergens: ["gluten", "dairy", "eggs"] },
  { id: "baklava", name: "Pistachio Baklava", cuisine: "Mediterranean", category: "Desserts", price: 9, description: "Flaky pastry, pistachio, orange blossom honey.", dietary: ["vegetarian"], allergens: ["gluten", "dairy", "nuts"], popular: true },
  { id: "chocolate-mousse", name: "Dark Chocolate Mousse", cuisine: "Mediterranean", category: "Desserts", price: 10, description: "Dark chocolate mousse, sea salt, olive oil.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy", "eggs"] },
  { id: "sorbet", name: "Seasonal Sorbet", cuisine: "Mediterranean", category: "Desserts", price: 8, description: "Two scoops, flavors change weekly.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },

  { id: "gulab-jamun", name: "Gulab Jamun", cuisine: "Indian", category: "Desserts", price: 8, description: "Warm milk dumplings in cardamom and rose syrup, pistachio.", dietary: ["vegetarian"], allergens: ["dairy", "gluten", "nuts"] },
  { id: "cheesecake", name: "New York Cheesecake", cuisine: "American", category: "Desserts", price: 10, description: "Baked vanilla cheesecake, graham crust, berry compote.", dietary: ["vegetarian"], allergens: ["dairy", "gluten", "eggs"] },
  { id: "brownie-sundae", name: "Brownie Sundae", cuisine: "American", category: "Desserts", price: 11, description: "Warm fudge brownie, vanilla ice cream, hot chocolate sauce, walnuts.", dietary: ["vegetarian"], allergens: ["dairy", "gluten", "eggs", "nuts"] },

  { id: "mint-lemonade", name: "Fresh Mint Lemonade", cuisine: "Global", category: "Drinks", price: 6, description: "House lemonade, mint, a touch of honey (agave on request).", dietary: ["vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "old-fashioned", name: "Ember Old Fashioned", cuisine: "Global", category: "Drinks", price: 15, description: "Smoked bourbon, fig, orange bitters.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "assyrtiko", name: "Assyrtiko (glass)", cuisine: "Mediterranean", category: "Drinks", price: 13, description: "Crisp Greek white wine from Santorini.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "mango-lassi", name: "Mango Lassi", cuisine: "Indian", category: "Drinks", price: 7, description: "Alphonso mango, yogurt, cardamom.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"] },
  { id: "masala-chai", name: "Masala Chai", cuisine: "Indian", category: "Drinks", price: 5, description: "Assam tea brewed with milk, ginger, cardamom and cloves.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"] },
  { id: "filter-coffee", name: "Filter Coffee", cuisine: "South Indian", category: "Drinks", price: 5, description: "Chicory coffee decoction with frothed hot milk, served in a davara.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"] },
  { id: "cold-coffee", name: "Iced Vanilla Coffee", cuisine: "Global", category: "Drinks", price: 7, description: "Cold-brew coffee, milk, vanilla, whipped cream.", dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"] },
  { id: "fresh-juice", name: "Fresh-Pressed Juice", cuisine: "Global", category: "Drinks", price: 7, description: "Orange, watermelon or pineapple, pressed to order.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "mocktail", name: "Sunset Cooler (alcohol-free)", cuisine: "Global", category: "Drinks", price: 9, description: "Passion fruit, lime, mint and soda.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "mojito", name: "Classic Mojito", cuisine: "Global", category: "Drinks", price: 13, description: "White rum, lime, mint, soda.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "margarita", name: "Rooftop Margarita", cuisine: "Global", category: "Drinks", price: 14, description: "Tequila, orange liqueur, fresh lime, salt rim.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "espresso-martini", name: "Espresso Martini", cuisine: "Global", category: "Drinks", price: 15, description: "Vodka, coffee liqueur, fresh espresso.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
  { id: "craft-beer", name: "Austin Craft Beer", cuisine: "Global", category: "Drinks", price: 8, description: "Rotating local craft beer on tap.", dietary: ["vegan", "vegetarian", "dairy-free"], allergens: ["gluten"] },
  { id: "red-wine", name: "Agiorgitiko (glass)", cuisine: "Mediterranean", category: "Drinks", price: 14, description: "Soft Greek red from Nemea, dark cherry and spice.", dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"], allergens: [] },
];

export type OfferTheme = "gold" | "ember" | "olive" | "night";

/** A promo code attached to an offer, checked on the server when a guest books. */
export interface Coupon {
  code: string; // e.g. NEW10 (stored upper-case)
  percentOff?: number; // 1–100, off the whole bill
  amountOffUsd?: number; // or a flat amount off the bill
  /** Only for guests who haven't booked with us before. */
  newCustomersOnly: boolean;
  minGuests?: number;
  /** Total redemptions allowed across all guests (leave out for no limit). */
  maxUses?: number;
}

export interface Offer {
  id: string;
  title: string;
  /** When it runs, in words, e.g. "Tuesday to Friday · 5 to 6:30 pm". */
  when: string;
  detail: string;
  image: string;
  /** Short line for the announcement bar. */
  banner: string;
  /** Small label on the banner, e.g. "New guests" or "Limited". */
  badge?: string;
  /** First and last day the offer shows (restaurant local dates). Leave out for always. */
  startsOn?: string;
  endsOn?: string;
  active: boolean;
  /** Show as a large promo banner on the home page. */
  showOnHome: boolean;
  theme: OfferTheme;
  sort: number;
  coupon?: Coupon;
}

// The starting set of offers. They're copied into the database the first time; after
// that the owner manages offers from the dashboard (Offers tab).
export const DEFAULT_OFFERS: Offer[] = [
  {
    id: "welcome-new10",
    title: "10% off your first booking",
    when: "New guests · any day we're open",
    detail: "Book your first table online with code NEW10 and get 10% off your bill, including any food you pre-order. One use per guest.",
    image: "/images/interior.jpg",
    banner: "New here? Use code NEW10 for 10% off your first booking.",
    badge: "New guests",
    active: true,
    showOnHome: true,
    theme: "gold",
    sort: 0,
    coupon: { code: "NEW10", percentOff: 10, newCustomersOnly: true },
  },
  {
    id: "new-years-eve",
    title: "New Year's Eve by the Fire",
    when: "Thursday, December 31 · 5 to 10 pm",
    detail: "A five-course tasting menu from the wood fire with a glass of Champagne. $95 per guest, wine pairing +$45. Reservations required.",
    image: "/images/nye.jpg",
    banner: "New Year's Eve tasting menu, 5 courses with Champagne, $95. Tables are going fast.",
    badge: "Limited · One night only",
    endsOn: "2026-12-31",
    active: true,
    showOnHome: false,
    theme: "night",
    sort: 1,
  },
  {
    id: "golden-hour",
    title: "Golden Hour",
    when: "Tuesday to Friday · 5 to 6:30 pm",
    detail: "Half-price wood-fired flatbreads and $8 house wine at the bar and on the patio.",
    image: "/images/happyhour.jpg",
    banner: "Golden Hour, Tue to Fri 5 to 6:30 pm: half-price flatbreads and $8 house wine.",
    active: true,
    showOnHome: false,
    theme: "ember",
    sort: 2,
  },
  {
    id: "sunday-brunch",
    title: "Sunday Brunch",
    when: "Sundays · 10:30 am to 3 pm",
    detail: "Bottomless mimosas for $22 with any brunch main. Dogs welcome on the patio.",
    image: "/images/brunch.jpg",
    banner: "Sunday Brunch: bottomless mimosas $22 with any brunch main.",
    active: true,
    showOnHome: false,
    theme: "olive",
    sort: 3,
  },
  {
    id: "date-night",
    title: "Date Night Tuesday",
    when: "Tuesdays · from 5 pm",
    detail: "Three courses for two with a bottle of house wine, $89 for the table.",
    image: "/images/dining.jpg",
    banner: "Date Night Tuesday: three courses for two with a bottle of wine, $89.",
    active: true,
    showOnHome: false,
    theme: "night",
    sort: 4,
  },
];

/** Offers that are switched on and running on the given date (YYYY-MM-DD). */
export const liveOffers = (offers: Offer[], today?: string | null) =>
  offers
    .filter((o) => o.active && (!today || ((!o.startsOn || today >= o.startsOn) && (!o.endsOn || today <= o.endsOn))))
    .sort((a, b) => a.sort - b.sort);

/** Photos the owner can pick for an offer banner. */
export const BANNER_IMAGES = [
  "interior", "dining", "hero", "nye", "happyhour", "brunch", "bar", "lounge", "patio", "chef", "kitchen", "tandoor", "wok", "toast", "event",
  "rooftop", "rooftop-night", "rooftop-sunset", "rooftop-party", "rooftop-lounge", "birthday", "anniversary2", "menu-hero",
].map((n) => `/images/${n}.jpg`);

/** Every menu item has a matching photo in /public/images. */
export const menuImage = (id: string) => `/images/${id}.jpg`;

export interface PartyPackage {
  id: string;
  name: string;
  pricePerGuest: number;
  minGuests: number;
  includes: string[];
  image: string;
}

// Rooftop party packages (prices in USD per guest; the site converts them to the visitor's currency).
export const ROOFTOP_PACKAGES: PartyPackage[] = [
  { id: "birthday", name: "Birthday on the Rooftop", pricePerGuest: 45, minGuests: 15, image: "/images/birthday.jpg", includes: ["Shared starters from every cuisine", "Two-hour soft drinks package", "Custom birthday cake", "Reserved lounge area and fairy lights"] },
  { id: "anniversary", name: "Anniversary Sunset", pricePerGuest: 85, minGuests: 2, image: "/images/anniversary.jpg", includes: ["Private table at the rail at sunset", "Five-course chef's tasting menu", "Glass of Champagne each", "Candles, florals and a keepsake photo"] },
  { id: "celebration", name: "Engagement & Celebrations", pricePerGuest: 75, minGuests: 25, image: "/images/toast.jpg", includes: ["Live-station dinner: tandoor, wok and grill", "Three-hour open bar", "Welcome drinks and toast", "Décor package and DJ-ready sound system"] },
  { id: "corporate", name: "Team Night & Corporate", pricePerGuest: 55, minGuests: 20, image: "/images/corporate.jpg", includes: ["Canapés and bowl food", "Beer, wine and mocktails for two hours", "Screen and microphone", "Dedicated event host"] },
];

export type GalleryCategory = "Food" | "Drinks" | "Restaurant" | "Events" | "Rooftop";

export const GALLERY: { src: string; alt: string; category: GalleryCategory }[] = [
  { src: "/images/rooftop-night.jpg", alt: "The rooftop at night with the city lights", category: "Rooftop" },
  { src: "/images/butter-chicken.jpg", alt: "Butter chicken", category: "Food" },
  { src: "/images/birthday.jpg", alt: "A birthday party at the long table", category: "Events" },
  { src: "/images/interior.jpg", alt: "The dining room", category: "Restaurant" },
  { src: "/images/margarita.jpg", alt: "Rooftop margarita", category: "Drinks" },
  { src: "/images/masala-dosa.jpg", alt: "Masala dosa with sambar and chutneys", category: "Food" },
  { src: "/images/rooftop-sunset.jpg", alt: "Drinks on the rooftop at sunset", category: "Rooftop" },
  { src: "/images/anniversary.jpg", alt: "An anniversary dinner by candlelight", category: "Events" },
  { src: "/images/hakka-noodles.jpg", alt: "Veg hakka noodles", category: "Food" },
  { src: "/images/lounge.jpg", alt: "The Olive Room", category: "Restaurant" },
  { src: "/images/espresso-martini.jpg", alt: "Espresso martini", category: "Drinks" },
  { src: "/images/smash-burger.jpg", alt: "Double smash burger", category: "Food" },
  { src: "/images/birthday-cake.jpg", alt: "Birthday cake with candles", category: "Events" },
  { src: "/images/rooftop.jpg", alt: "The rooftop bar and skyline", category: "Rooftop" },
  { src: "/images/chicken-biryani.jpg", alt: "Hyderabadi chicken biryani", category: "Food" },
  { src: "/images/mango-lassi.jpg", alt: "Mango lassi", category: "Drinks" },
  { src: "/images/kitchen.jpg", alt: "Our chefs in the kitchen", category: "Restaurant" },
  { src: "/images/anniversary2.jpg", alt: "A Champagne toast", category: "Events" },
  { src: "/images/octopus.jpg", alt: "Charred octopus", category: "Food" },
  { src: "/images/rooftop-party.jpg", alt: "A party on the rooftop", category: "Rooftop" },
  { src: "/images/mojito.jpg", alt: "Classic mojito", category: "Drinks" },
  { src: "/images/tandoor.jpg", alt: "The tandoor", category: "Restaurant" },
  { src: "/images/dim-sum.jpg", alt: "Steamed dim sum", category: "Food" },
  { src: "/images/event.jpg", alt: "A private dinner party", category: "Events" },
  { src: "/images/rooftop-lounge.jpg", alt: "The rooftop lounge", category: "Rooftop" },
  { src: "/images/bbq-ribs.jpg", alt: "Smoked BBQ ribs", category: "Food" },
  { src: "/images/old-fashioned.jpg", alt: "Ember old fashioned", category: "Drinks" },
  { src: "/images/patio.jpg", alt: "The patio", category: "Restaurant" },
  { src: "/images/corporate.jpg", alt: "A team dinner", category: "Events" },
  { src: "/images/paneer-tikka.jpg", alt: "Paneer tikka", category: "Food" },
  { src: "/images/masala-chai.jpg", alt: "Masala chai", category: "Drinks" },
  { src: "/images/wok.jpg", alt: "Flames from the wok", category: "Restaurant" },
  { src: "/images/baklava.jpg", alt: "Pistachio baklava", category: "Food" },
  { src: "/images/toast.jpg", alt: "Friends raising a toast", category: "Events" },
  { src: "/images/mocktail.jpg", alt: "Sunset cooler mocktail", category: "Drinks" },
  { src: "/images/bar.jpg", alt: "The bar", category: "Restaurant" },
];

export const FAQS: { q: string; a: string }[] = [
  { q: "Do I need a reservation?", a: POLICIES.reservations + " " + POLICIES.walkIns },
  { q: "Which cuisines do you serve?", a: "Mediterranean, Indian, South Indian, Indo-Chinese and American, all cooked over fire: tandoor, wok, grill and wood oven. Every dish is labeled for diet and allergens." },
  { q: "Do you have vegan and gluten-free options?", a: "Yes. Every dish is labeled. Vegan favorites include the Masala Dosa, Falafel Bowl, Smoky Baba Ganoush and Ember-Roasted Cauliflower, and all flatbreads come on a gluten-free crust for $3." },
  { q: "Where can I park?", a: POLICIES.parking },
  { q: "Can I bring my dog?", a: POLICIES.dogs },
  { q: "Do you host large groups or private events?", a: POLICIES.largeParties },
  { q: "Can I book the Rooftop for a party?", a: POLICIES.rooftop },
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
