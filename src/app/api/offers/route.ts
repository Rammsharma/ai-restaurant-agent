import { restaurantNow } from "@/lib/availability";
import { json } from "@/lib/http";
import { publicOffer } from "@/lib/offersPublic";
import { liveOffers } from "@/lib/restaurant";
import { listOffers } from "@/lib/store";

// Offers running today, for the announcement bar, offer cards and home banners.
export async function GET() {
  const offers = liveOffers(await listOffers(), restaurantNow().date).map(publicOffer);
  return json({ offers }, 200);
}
