// A saved copy of the 10 most recent WHO Disease Outbreak News reports, used only when GeoSick cannot reach WHO.
// Saved on 15 December 2026. Every screen that shows these says they are a saved copy and gives the date; they are never
// called live. Source: World Health Organization, https://www.who.int/emergencies/disease-outbreak-news
// (titles, dates and links only: WHO's text is licensed for non-commercial use, so it is not copied here).
export const SAVED_ON = '2026-12-15';

export interface SavedReport { id: string; title: string; published: string; summary: string }

export const WHO_DON_SAVED: SavedReport[] = [
  {
    "id": "2026-DON635",
    "title": "WHO’s Global Public Health Intelligence Activities – 2025",
    "published": "2026-12-15",
    "summary": ""
  },
  {
    "id": "2026-DON632",
    "title": "Ebola disease caused by Bundibugyo virus- Democratic Republic of the Congo",
    "published": "2026-12-04",
    "summary": ""
  },
  {
    "id": "2026-DON631",
    "title": "Arboviral diseases (chikungunya, dengue, Zika) - Global",
    "published": "2026-12-03",
    "summary": ""
  },
  {
    "id": "2026-DON629",
    "title": "Influenza A(H5N1) - United States of America",
    "published": "2026-11-24",
    "summary": ""
  },
  {
    "id": "2026-DON628",
    "title": "Circulating vaccine-derived poliovirus type 1 – Syrian Arab Republic",
    "published": "2026-11-23",
    "summary": ""
  },
  {
    "id": "2026-DON630",
    "title": "Ebola disease caused by Bundibugyo virus- Democratic Republic of the Congo, Kenya and Nigeria",
    "published": "2026-11-20",
    "summary": ""
  },
  {
    "id": "2026-DON627",
    "title": "Chikungunya virus disease - Switzerland",
    "published": "2026-11-17",
    "summary": ""
  },
  {
    "id": "2026-DON626",
    "title": "Middle East respiratory syndrome (MERS) – Qatar",
    "published": "2026-11-13",
    "summary": ""
  },
  {
    "id": "2026-DON625",
    "title": "Ebola disease caused by Bundibugyo virus - Democratic Republic of the Congo, Kenya and Nigeria",
    "published": "2026-11-06",
    "summary": ""
  },
  {
    "id": "2026-DON624",
    "title": "Yellow fever - WHO African Region",
    "published": "2026-11-06",
    "summary": ""
  }
];
