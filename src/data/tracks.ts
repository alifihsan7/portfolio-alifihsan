import cards from "./cards.json";

/** Filter keys in display order. The names are the same in both languages. Which project belongs where is set in cards.json. */
export const TRACKS = [
  { key: "ai", label: "AI" },
  { key: "fullstack", label: "Full-Stack" },
  { key: "frontend", label: "Front-end" },
  { key: "uiux", label: "UI/UX" },
  { key: "desktop", label: "Desktop" },
];

export const tracksOf = (id: string): string[] => (cards as unknown as Record<string, { tracks: string[] }>)[id].tracks;

/** Rows only drift when a filter holds enough cards to loop without showing the same one twice on screen. */
export const DRIFT_FROM = 7;

/** Project type filter, derived from each project's "type". A project without a type only shows under "All types". */
export const CONTEXTS = ["work", "academic", "personal"] as const;
const BY_TYPE: Record<string, (typeof CONTEXTS)[number]> = {
  Internship: "work",
  "Academic project": "academic",
  "Final project": "academic",
  "Competition prototype": "academic",
  "Personal project": "personal",
  "Personal Project": "personal",
};
export const contextOf = (type: string): string => BY_TYPE[type] ?? "";
