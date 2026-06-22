export type Award =
  | "Golden Crust Champion"
  | "Best Crust"
  | "Fluffiest Cloud Bun"
  | "Butter Legend"
  | "Best Cha Chaan Teng Vibes"
  | "Happiness Winner"
  | "Warm Bun";

export type RatingCategories = {
  crustCrunch: number;
  fluffiness: number;
  butterPower: number;
  chaChaanTengVibes: number;
  happinessIndex: number;
};

export type RecommendedSpot = {
  id: string;
  name: string;
  district: string;
  latitude: number;
  longitude: number;
  tag: string;
  note?: string;
  annasNote?: string;
  whyIPickedIt?: string;
  status: "recommended";
};

export type BunEntry = {
  id: string;
  placeName: string;
  district: string;
  latitude?: number;
  longitude?: number;
  photoDataUrl?: string;
  notes: string;
  dateVisited: string;
  ratings: RatingCategories;
  overallScore: number;
  award?: Award;
  recommendedSpotId?: string;
  createdAt: string;
};

export type RatingKey = keyof RatingCategories;

export const ratingLabels: Record<RatingKey, string> = {
  crustCrunch: "Crust Crunch",
  fluffiness: "Fluffiness",
  butterPower: "Butter Power",
  chaChaanTengVibes: "Cha Chaan Teng Vibes",
  happinessIndex: "Happiness Index"
};
