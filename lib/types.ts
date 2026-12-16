export const TAGS = ["Hot", "Warm", "Cold", "Tripping", "Reserved", "Sold"] as const;
export type Tag = (typeof TAGS)[number];
export const SOURCES = ["website", "messenger", "facebook", "tiktok", "viber", "sms", "walk-in", "referral", "other"] as const;

export type Agent = {
  id: string; slug: string; full_name: string; title: string | null; phone: string | null;
  sms_number: string | null; email: string | null; office: string | null; bio: string | null;
};
export type UnitType = { name: string; beds: number; desc: string };
export type Amenity = { key: string; name: string; desc: string };
export type CalcConfig = {
  vat: number; misc: number; bank: number; income: number;
  rates: Record<string, number>; res: number[]; pct: number[]; term: number[];
};
export type Listing = {
  id: string; project: string; developer: string | null; location: string | null;
  headline: string | null; description: string | null;
  price_min: number | null; price_max: number | null; area_min: number | null; area_max: number | null;
  unit_types: UnitType[]; amenities: Amenity[]; calc_config: CalcConfig;
  tour_url: string | null; map_query: string | null; disclaimer: string | null;
};
export type Lead = {
  id: string; name: string; phone: string | null; email: string | null; source: string; tag: Tag;
  sms_opt_in: boolean; notes: string | null; last_contact_at: string; created_at: string;
};
/** Tags that still need follow-up. */
export const ACTIVE_TAGS: Tag[] = ["Hot", "Warm", "Tripping"];
