import "server-only";
import { z } from "zod";
import { availability, checkDate, restaurantNow } from "../availability";
import { DEPOSIT_RULES, MENU, POLICIES, RESERVATION_RULES, RESTAURANT, ROOFTOP_PACKAGES, liveOffers, fullAddress, hoursSummary, type Allergen, type Dietary } from "../restaurant";
import { cancelReservation, createReservation, findOwnReservation, publicView, modifyReservation, type Ctx, type PublicReservation } from "../reservations";
import { insertHandoff, listOffers, logEvent, newId } from "../store";
import type { Coupon } from "../restaurant";

const promoText = (c: Coupon) =>
  `${c.code}: ${c.percentOff ? `${c.percentOff}%` : `$${c.amountOffUsd}`} off the bill${c.newCustomersOnly ? ", first-time guests only" : ""}, one use per guest`;

// JSON Schema tool declarations sent to the model. Every rule that matters
// (party size, opening hours, capacity, identity checks) is enforced in code below,
// not just described in the prompt.

const DIETARY = ["vegetarian", "vegan", "gluten-free", "dairy-free"] as const;
const ALLERGENS = ["dairy", "gluten", "nuts", "sesame", "eggs", "fish", "shellfish", "soy"] as const;
const TOPICS = ["hours", "location_parking", "contact", "reservations_policy", "large_groups_private_events", "kids_dogs_accessibility", "happy_hour", "allergies", "payment_corkage", "takeout", "about", "offers_events"] as const;

export const toolDeclarations = [
  {
    name: "get_restaurant_info",
    description: "Facts about the restaurant: hours, address and parking, contact, policies, events, kids/dogs/accessibility, happy hour, allergy handling, payment, takeout. Use this instead of guessing.",
    parametersJsonSchema: {
      type: "object",
      properties: { topic: { type: "string", enum: TOPICS } },
      required: ["topic"],
    },
  },
  {
    name: "search_menu",
    description: "Search the menu. Returns dishes with price, description, dietary labels and allergens. Call with no arguments for the whole menu. Always use this before mentioning any dish or price.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to match in dish name, description, category or cuisine, e.g. 'lamb', 'dessert', 'indian', 'south indian', 'chinese', 'american', 'cocktail'. Add 'veg' or 'non-veg' to filter, e.g. 'veg indian', 'non-veg starters'." },
        dietary: { type: "array", items: { type: "string", enum: DIETARY }, description: "Only dishes with ALL of these labels." },
        exclude_allergens: { type: "array", items: { type: "string", enum: ALLERGENS }, description: "Hide dishes containing any of these allergens." },
        max_price: { type: "number" },
      },
    },
  },
  {
    name: "check_availability",
    description: "Available reservation times for a date and party size. Call before offering or booking any time.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD" },
        party_size: { type: "integer", minimum: 1 },
        preferred_time: { type: "string", description: "HH:MM 24-hour, optional. Results are sorted closest to this time." },
      },
      required: ["date", "party_size"],
    },
  },
  {
    name: "create_reservation",
    description: "Book a table. Only call after check_availability shows the time is free AND the guest has explicitly confirmed a summary of name, phone, date, time and party size.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string", description: "Optional, for a confirmation email." },
        date: { type: "string", description: "YYYY-MM-DD" },
        time: { type: "string", description: "HH:MM 24-hour" },
        party_size: { type: "integer", minimum: 1 },
        occasion: { type: "string", description: "Optional, e.g. birthday, anniversary." },
        notes: { type: "string", description: "Optional: allergies, high chair, patio request, etc." },
        preorder: {
          type: "array",
          description: "Optional food to pre-order: dish ids from search_menu with quantities. Pre-orders need a token.",
          items: { type: "object", properties: { dish_id: { type: "string" }, qty: { type: "integer", minimum: 1 } }, required: ["dish_id", "qty"] },
        },
        guest_confirmed: { type: "boolean", description: "true only if the guest said yes to your summary in their latest message." },
      },
      required: ["name", "phone", "date", "time", "party_size", "guest_confirmed"],
    },
  },
  {
    name: "find_reservation",
    description: "Look up an existing reservation. Requires the reservation code (like OE-AB12C) and the last 4 digits of the phone number used to book.",
    parametersJsonSchema: {
      type: "object",
      properties: { code: { type: "string" }, phone_last4: { type: "string" } },
      required: ["code", "phone_last4"],
    },
  },
  {
    name: "cancel_reservation",
    description: "Cancel a reservation after the guest confirms. Requires code and last 4 phone digits.",
    parametersJsonSchema: {
      type: "object",
      properties: { code: { type: "string" }, phone_last4: { type: "string" }, guest_confirmed: { type: "boolean" } },
      required: ["code", "phone_last4", "guest_confirmed"],
    },
  },
  {
    name: "reschedule_reservation",
    description: "Change a reservation's date, time or party size, or set its food pre-order, after the guest confirms. Requires code and last 4 phone digits. Changing date, time or guests, or adding food, needs a token; the result gives a payment link.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        code: { type: "string" },
        phone_last4: { type: "string" },
        new_date: { type: "string", description: "YYYY-MM-DD" },
        new_time: { type: "string", description: "HH:MM 24-hour" },
        new_party_size: { type: "integer", minimum: 1 },
        preorder: {
          type: "array",
          description: "Optional: the FULL new food pre-order (replaces the old one). Dish ids from search_menu.",
          items: { type: "object", properties: { dish_id: { type: "string" }, qty: { type: "integer", minimum: 1 } }, required: ["dish_id", "qty"] },
        },
        guest_confirmed: { type: "boolean" },
      },
      required: ["code", "phone_last4", "guest_confirmed"],
    },
  },
  {
    name: "escalate_to_human",
    description: "Hand the conversation to staff: parties over 8, private events, complaints, refunds, lost items, severe allergy questions the info can't answer, or when the guest asks for a person. Collect a name and phone or email first if possible.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        reason: { type: "string", enum: ["large_party", "private_event", "complaint", "allergy", "lost_item", "asked_for_human", "other"] },
        summary: { type: "string", description: "One or two sentences so staff don't have to ask again." },
        name: { type: "string" },
        contact: { type: "string", description: "Phone or email" },
      },
      required: ["reason", "summary"],
    },
  },
];

export interface ToolOutcome {
  result: Record<string, unknown>;
  reservation?: PublicReservation;
  handoff?: boolean;
}

const notConfirmed = { ok: false, error: "Not done yet: summarize the details and ask the guest to confirm, then call again with guest_confirmed=true." };

// The model sets guest_confirmed itself, so also require that the host actually asked last turn.
const confirmed = (flag: boolean, ctx: Ctx) => flag && ctx.confirmable !== false;

const NEEDS_CONTACT = new Set(["large_party", "private_event", "lost_item"]);

async function info(topic: (typeof TOPICS)[number]): Promise<Record<string, unknown>> {
  switch (topic) {
    case "hours":
      return { timezone: RESTAURANT.timezoneLabel, weekly_hours: hoursSummary(), note: "Open every day except Christmas Day and New Year's Day. Kitchen takes last reservations 1 hour before close." };
    case "location_parking":
      return { address: fullAddress(), neighborhood: "East Austin", parking: POLICIES.parking, accessibility: POLICIES.accessibility };
    case "contact":
      return { phone: RESTAURANT.phone, email: RESTAURANT.email, address: fullAddress() };
    case "reservations_policy":
      return { reservations: POLICIES.reservations, walk_ins: POLICIES.walkIns, late: POLICIES.latePolicy, cancellation: POLICIES.cancellation, max_party_online: RESERVATION_RULES.maxPartyOnline };
    case "large_groups_private_events":
      return {
        policy: POLICIES.largeParties,
        rooftop: POLICIES.rooftop,
        rooftop_packages_usd: ROOFTOP_PACKAGES.map((p) => ({ name: p.name, price_per_guest: p.pricePerGuest, min_guests: p.minGuests, includes: p.includes })),
        gratuity: "20% gratuity for parties of 9 or more.",
        how: "Collect name, phone, date and guest count, then use escalate_to_human with reason private_event. Guests can also send a request on the Rooftop page.",
      };
    case "kids_dogs_accessibility":
      return { kids: POLICIES.kids, dogs: POLICIES.dogs, accessibility: POLICIES.accessibility, dress_code: POLICIES.dressCode };
    case "happy_hour":
      return { happy_hour: POLICIES.happyHour };
    case "allergies":
      return { policy: POLICIES.allergies, tip: "Use search_menu with exclude_allergens to find suitable dishes." };
    case "payment_corkage":
      return { payment: POLICIES.payment, corkage: POLICIES.corkage, gift_cards: POLICIES.giftCards };
    case "takeout":
      return { takeout: POLICIES.takeout, phone: RESTAURANT.phone };
    case "offers_events": {
      const today = restaurantNow().date;
      return { offers: liveOffers(await listOffers(), today).map((o) => ({ title: o.title, when: o.when, detail: o.detail, promo_code: o.coupon ? promoText(o.coupon) : undefined })), note: "Book offers like any reservation; mention the offer in notes. Promo codes are entered on the website Reserve page." };
    }
    case "about":
      return { name: RESTAURANT.name, description: RESTAURANT.description, cuisine: RESTAURANT.cuisine, price_range: RESTAURANT.priceRange };
  }
}

function searchMenu(args: { query?: string; dietary?: Dietary[]; exclude_allergens?: Allergen[]; max_price?: number }) {
  // "veg" / "non-veg" in the query are filters, not words to match.
  let q = (args.query ?? "").toLowerCase();
  const nonVeg = /\bnon[\s-]?veg(etarian)?\b/.test(q);
  q = q.replace(/\bnon[\s-]?veg(etarian)?\b/g, " ");
  const veg = /\b(pure\s*)?veg(etarian)?\b/.test(q);
  q = q.replace(/\b(pure\s*)?veg(etarian)?\b/g, " ");
  const words = q.split(/\W+/).filter((w) => w.length > 2 && w !== "dishes" && w !== "food");
  const items = MENU.filter((m) => {
    const isVeg = m.dietary.includes("vegetarian");
    if ((veg && !isVeg) || (nonVeg && isVeg)) return false;
    const text = `${m.name} ${m.description} ${m.category} ${m.cuisine} ${m.cuisine === "Indo-Chinese" ? "chinese" : ""}`.toLowerCase();
    if (words.length && !words.some((w) => text.includes(w) || text.includes(w.replace(/s$/, "")))) return false;
    if (args.dietary?.some((d) => !m.dietary.includes(d))) return false;
    if (args.exclude_allergens?.some((a) => m.allergens.includes(a))) return false;
    if (args.max_price != null && m.price > args.max_price) return false;
    return true;
  });
  return {
    count: items.length,
    items: items.map((m) => ({
      id: m.id,
      name: m.name,
      cuisine: m.cuisine,
      veg: m.dietary.includes("vegetarian"),
      category: m.category,
      price: `$${m.price}`,
      description: m.description,
      dietary: m.dietary,
      allergens: m.allergens,
      ...(m.spicy ? { spicy: true } : {}),
      ...(m.popular ? { guest_favorite: true } : {}),
    })),
    ...(items.length === 0 ? { note: "No dishes match. Say so honestly and suggest the closest options instead of inventing one." } : {}),
  };
}

const s = z.string().trim();
const preorderSchema = z.array(z.object({ dish_id: z.string(), qty: z.coerce.number().int().min(1) })).optional();
const schemas = {
  get_restaurant_info: z.object({ topic: z.enum(TOPICS) }),
  search_menu: z.object({
    query: s.optional(),
    dietary: z.array(z.enum(DIETARY)).optional(),
    exclude_allergens: z.array(z.enum(ALLERGENS)).optional(),
    max_price: z.number().optional(),
  }),
  check_availability: z.object({ date: s, party_size: z.coerce.number().int().min(1), preferred_time: s.optional() }),
  create_reservation: z.object({
    name: s, phone: s, email: s.optional(), date: s, time: s, party_size: z.coerce.number().int(),
    occasion: s.optional(), notes: s.optional(), preorder: preorderSchema, guest_confirmed: z.boolean(),
  }),
  find_reservation: z.object({ code: s, phone_last4: s }),
  cancel_reservation: z.object({ code: s, phone_last4: s, guest_confirmed: z.boolean() }),
  reschedule_reservation: z.object({
    code: s, phone_last4: s, new_date: s.optional(), new_time: s.optional(),
    new_party_size: z.coerce.number().int().optional(), preorder: preorderSchema, guest_confirmed: z.boolean(),
  }),
  escalate_to_human: z.object({ reason: s, summary: s, name: s.optional(), contact: s.optional() }),
};

export type ToolName = keyof typeof schemas;

export async function runTool(name: string, rawArgs: unknown, ctx: Ctx): Promise<ToolOutcome> {
  if (!(name in schemas)) return { result: { ok: false, error: `Unknown tool ${name}` } };
  const parsed = schemas[name as ToolName].safeParse(rawArgs ?? {});
  if (!parsed.success) return { result: { ok: false, error: `Invalid arguments: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}` } };
  const a = parsed.data as never;

  switch (name as ToolName) {
    case "get_restaurant_info": {
      const { topic } = a as z.infer<typeof schemas.get_restaurant_info>;
      return { result: { ok: true, ...(await info(topic)) } };
    }
    case "search_menu":
      return { result: { ok: true, ...searchMenu(a) } };

    case "check_availability": {
      const { date, party_size, preferred_time } = a as z.infer<typeof schemas.check_availability>;
      if (party_size > RESERVATION_RULES.maxPartyOnline) {
        return { result: { ok: false, error: `Online booking is for up to ${RESERVATION_RULES.maxPartyOnline} guests. Offer to pass this to the events team (escalate_to_human, reason large_party).` } };
      }
      const res = await availability(date, party_size);
      let slots = res.slots;
      if (preferred_time && /^\d{2}:\d{2}$/.test(preferred_time)) {
        const p = Number(preferred_time.slice(0, 2)) * 60 + Number(preferred_time.slice(3));
        const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
        slots = [...slots].sort((x, y) => Math.abs(mins(x.time) - p) - Math.abs(mins(y.time) - p));
      }
      return {
        result: {
          ok: res.open && res.slots.length > 0,
          date: res.date,
          date_label: res.dateLabel,
          party_size,
          ...(res.reason ? { reason: res.reason } : {}),
          preferred_time_available: preferred_time ? res.slots.some((x) => x.time === preferred_time) : undefined,
          available_times: slots.slice(0, 8).map((x) => ({ time: x.time, label: x.label, service: x.service, availability: x.note })),
          full_times: res.allSlots.filter((x) => x.tablesLeft === 0).map((x) => x.label),
          total_available: res.slots.length,
        },
      };
    }

    case "create_reservation": {
      const r = a as z.infer<typeof schemas.create_reservation>;
      if (!confirmed(r.guest_confirmed, ctx)) return { result: notConfirmed };
      const created = await createReservation(
        {
          name: r.name, phone: r.phone, email: r.email, date: r.date, time: r.time, partySize: r.party_size, occasion: r.occasion, notes: r.notes,
          preorder: r.preorder?.map((x) => ({ id: x.dish_id, qty: x.qty })),
        },
        ctx,
      );
      if (!created.ok) return { result: { ok: false, error: created.error, alternatives: created.alternatives } };
      if (created.data.payment) {
        return {
          result: {
            ok: true,
            status: "pending_payment",
            reservation: created.data,
            token_due: created.data.payment.lines,
            tell_guest: `NOT confirmed yet: say the table is held for ${DEPOSIT_RULES.holdMinutes} minutes and is confirmed once the token is paid. Never call it confirmed. Ask them to tap "Pay token" on the card below to confirm (UPI, card or netbanking). The token is credited to the bill. Share the code and table.`,
          },
          reservation: created.data,
        };
      }
      return { result: { ok: true, reservation: created.data, remind_guest: "Share the code and table. We hold tables 15 minutes; free cancellation up to 2 hours before." }, reservation: created.data };
    }

    case "find_reservation": {
      const { code, phone_last4 } = a as z.infer<typeof schemas.find_reservation>;
      const found = await findOwnReservation(code, phone_last4);
      return { result: found.ok ? { ok: true, reservation: publicView(found.data) } : { ok: false, error: found.error } };
    }

    case "cancel_reservation": {
      const { code, phone_last4, guest_confirmed } = a as z.infer<typeof schemas.cancel_reservation>;
      if (!confirmed(guest_confirmed, ctx)) {
        // Check ownership before asking "shall I cancel?", so a wrong code or phone is caught first.
        const found = await findOwnReservation(code, phone_last4);
        if (!found.ok) return { result: { ok: false, error: found.error } };
        return { result: { ...notConfirmed, reservation: publicView(found.data) } };
      }
      const res = await cancelReservation(code, phone_last4, ctx);
      return res.ok ? { result: { ok: true, cancelled: res.data, token_refund_usd: res.data.refundUsd }, reservation: res.data } : { result: { ok: false, error: res.error } };
    }

    case "reschedule_reservation": {
      const r = a as z.infer<typeof schemas.reschedule_reservation>;
      if (!confirmed(r.guest_confirmed, ctx)) {
        const found = await findOwnReservation(r.code, r.phone_last4);
        if (!found.ok) return { result: { ok: false, error: found.error } };
        return { result: { ...notConfirmed, current_reservation: publicView(found.data) } };
      }
      if (r.new_date) {
        const d = checkDate(r.new_date);
        if (!d.ok) return { result: { ok: false, error: d.reason } };
      }
      const res = await modifyReservation(
        r.code,
        r.phone_last4,
        { date: r.new_date, time: r.new_time, partySize: r.new_party_size, preorder: r.preorder?.map((x) => ({ id: x.dish_id, qty: x.qty })) },
        ctx,
      );
      if (res.ok && res.data.payment) {
        return {
          result: {
            ok: true,
            status: "change_needs_token",
            current_reservation: res.data,
            token_due: res.data.payment.lines,
            tell_guest: "Nothing changes until the token is paid. Ask them to tap \"Pay token\" on the card below; the change is applied as soon as it's paid.",
          },
          reservation: res.data,
        };
      }
      return res.ok
        ? { result: { ok: true, reservation: res.data }, reservation: res.data }
        : { result: { ok: false, error: res.error, alternatives: res.alternatives } };
    }

    case "escalate_to_human": {
      const h = a as z.infer<typeof schemas.escalate_to_human>;
      if (NEEDS_CONTACT.has(h.reason) && (!h.name || !h.contact)) {
        return { result: { ok: false, error: "Ask for the guest's name and a phone number or email first, so the team can reach them. Then call again." } };
      }
      await insertHandoff({
        id: newId(),
        reason: h.reason,
        summary: h.summary,
        name: h.name,
        contact: h.contact,
        channel: ctx.channel,
        sessionId: ctx.sessionId,
        status: "open",
        createdAt: new Date().toISOString(),
      });
      await logEvent({ type: "handoff_created", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel, meta: { reason: h.reason } });
      return {
        result: {
          ok: true,
          message: h.contact
            ? "Passed to the team. Tell the guest someone will reach out, usually within a few hours during opening times."
            : `Passed to the team without contact details. Suggest the guest also call ${RESTAURANT.phone}.`,
        },
        handoff: true,
      };
    }
  }
}
