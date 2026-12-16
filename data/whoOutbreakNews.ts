// A saved copy of the 10 most recent WHO Disease Outbreak News reports, used only when GeoSick cannot reach WHO.
// Saved on 15 December 2026. Every screen that shows these says they are a saved copy and gives the date; they are never
// called live. Source: World Health Organization, https://www.who.int/emergencies/disease-outbreak-news
// (titles, dates and the first sentence of each summary, with a link to the full report).
export const SAVED_ON = '2026-12-15';

export interface SavedReport { id: string; title: string; published: string; summary: string }

export const WHO_DON_SAVED: SavedReport[] = [
  {
    "id": "2026-DON635",
    "title": "WHO’s Global Public Health Intelligence Activities – 2025",
    "published": "2026-12-15",
    "summary": "In 2025, 401 acute public health events were reported to WHO under the International Health Regulations (IHR, 2005)."
  },
  {
    "id": "2026-DON632",
    "title": "Ebola disease caused by Bundibugyo virus- Democratic Republic of the Congo",
    "published": "2026-12-04",
    "summary": "Since the publication of the previous Disease Outbreak News on 20 November 2026, additional confirmed cases and deaths of Ebola caused by Bundibugyo virus (BVD) continue to be reported in the Democratic Republic of the Congo and transmission remains high and sustained, as insecurity continues to rise in areas experiencing the outbreak."
  },
  {
    "id": "2026-DON631",
    "title": "Arboviral diseases (chikungunya, dengue, Zika) - Global",
    "published": "2026-12-03",
    "summary": "Arboviral diseases, particularly dengue, chikungunya and Zika virus disease, pose a growing and evolving public health threat worldwide."
  },
  {
    "id": "2026-DON629",
    "title": "Influenza A(H5N1) - United States of America",
    "published": "2026-11-24",
    "summary": "Between 16 October and 4 November 2026, the United States of America, through its International Health Regulations (IHR) National Focal Point, notified WHO of three laboratory-confirmed human infections with influenza A(H5) virus in Washington State."
  },
  {
    "id": "2026-DON628",
    "title": "Circulating vaccine-derived poliovirus type 1 – Syrian Arab Republic",
    "published": "2026-11-23",
    "summary": "In October 2026, a cluster of four cases of acute flaccid paralysis (AFP) was identified in Al-Mayadin District, Deir Ez Zor Governorate, Syrian Arab Republic."
  },
  {
    "id": "2026-DON630",
    "title": "Ebola disease caused by Bundibugyo virus- Democratic Republic of the Congo, Kenya and Nigeria",
    "published": "2026-11-20",
    "summary": "Since the publication of the previous Disease Outbreak News on 6 November 2026, additional confirmed cases and deaths have been reported in the Democratic Republic of the Congo."
  },
  {
    "id": "2026-DON627",
    "title": "Chikungunya virus disease - Switzerland",
    "published": "2026-11-17",
    "summary": "On 4 November 2026, health authorities in the canton of Ticino, Switzerland, in coordination with federal authorities, reported four locally acquired cases of chikungunya virus disease."
  },
  {
    "id": "2026-DON626",
    "title": "Middle East respiratory syndrome (MERS) – Qatar",
    "published": "2026-11-13",
    "summary": "On 29 October 2026, the National International Health Regulations (IHR) Focal Point of the State of Qatar notified the World Health Organization (WHO) of two laboratory-confirmed cases of Middle East respiratory syndrome (MERS)."
  },
  {
    "id": "2026-DON625",
    "title": "Ebola disease caused by Bundibugyo virus - Democratic Republic of the Congo, Kenya and Nigeria",
    "published": "2026-11-06",
    "summary": "Since the publication of the previous Disease Outbreak News on 23 October 2026, the Bundibugyo virus disease (BVD) outbreak has expanded geographically in the Democratic Republic of the Congo."
  },
  {
    "id": "2026-DON624",
    "title": "Yellow fever - WHO African Region",
    "published": "2026-11-06",
    "summary": "Yellow fever transmission continues in the WHO African Region, with recent outbreak activity concentrated in parts of West Africa."
  }
];
