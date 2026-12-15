/** Ids of the primary destinations. */
export type NavDestinationId = "matches" | "shop" | "leaderboard";

export type NavDestination = {
  id: NavDestinationId;
  label: string;
  href: string;
};

/** The primary destinations, in nav order. Profile lives in the top bar. */
export const navDestinations: NavDestination[] = [
  { id: "matches", label: "Matches", href: "/" },
  { id: "shop", label: "Shop", href: "/shop" },
  { id: "leaderboard", label: "Leaderboard", href: "/leaderboard" },
];

/** Pages on the StatOz website, opened from Settings. */
export const siteLinks = {
  terms: "https://www.statoz.in/termsAndConditions",
  faq: "https://www.statoz.in/faq",
  privacy: "https://www.statoz.in/privacyPolicy",
};
