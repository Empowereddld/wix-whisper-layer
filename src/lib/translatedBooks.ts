import frBook1 from "@/assets/translated-covers/fr-book1.webp";
import frBook2 from "@/assets/translated-covers/fr-book2.webp";
import esBook1 from "@/assets/translated-covers/es-book1.webp";
import faBook1 from "@/assets/translated-covers/fa-book1.webp";
import csBook1 from "@/assets/translated-covers/cs-book1.webp";
import cyBook1 from "@/assets/translated-covers/cy-book1.webp";
import cyBook2 from "@/assets/translated-covers/cy-book2.webp";
import cyBook3 from "@/assets/translated-covers/cy-book3.webp";

/** Published edition: official cover from the illustrator; href only when verified for that exact edition. */
export type TranslatedBook = { title: string; englishTitle: string; book: number; cover: string; href: string | null; dir?: "rtl" };
/** Upcoming edition: text only, never a cover or purchase link. */
export type UpcomingBook = { englishTitle: string; book: number; stage: string };

const B1 = "Dan and the Paper Airplane";
const B2 = "Dan and Daria Make Friends";
const B3 = "Dan and Daria Go to a Birthday Party";
const B4 = "Dan and Daria and the Theatre Exchange";

// Czech destination verified against ISBN 9781069763600 (Dan a papírové letadlo, AbeBooks listing).
export const TRANSLATED_BOOKS: Record<string, TranslatedBook[]> = {
  French: [
    { title: "Dan et l'avion en papier", englishTitle: B1, book: 1, cover: frBook1, href: "https://www.amazon.ca/dp/B0DZCNPK9J" },
    { title: "Dan & Daria deviennent des amis", englishTitle: B2, book: 2, cover: frBook2, href: "https://www.amazon.ca/dp/B0G4DGGN5V" },
  ],
  Spanish: [{ title: "Dan y el avión de papel", englishTitle: B1, book: 1, cover: esBook1, href: "https://www.amazon.com/dp/B0F12L8T4S" }],
  Persian: [{ title: "دَن و هواپیمای کاغذی", englishTitle: B1, book: 1, cover: faBook1, href: "https://www.amazon.com/dp/1069763616", dir: "rtl" }],
  Czech: [{ title: "Dan a letadlo z papíru", englishTitle: B1, book: 1, cover: csBook1, href: "https://www.abebooks.com/9781069763600/Dan-Paper-Airplane-Camesha-Russell-1069763608/plp" }],
  Welsh: [
    { title: "Dan a'r Awyren Bapur", englishTitle: B1, book: 1, cover: cyBook1, href: "https://www.amazon.co.uk/dp/B0FR8Y17HG" },
    { title: "Dan a Daria yn Gwneud Ffrindiau", englishTitle: B2, book: 2, cover: cyBook2, href: "https://www.amazon.co.uk/dp/B0FR9K8JJT" },
    { title: "Dan a Daria yn Mynd i Barti Pen-blwydd", englishTitle: B3, book: 3, cover: cyBook3, href: "https://www.amazon.co.uk/dp/B0FRXSCBZN" },
  ],
};

export const UPCOMING_BOOKS: Record<string, UpcomingBook[]> = {
  French: [{ englishTitle: B3, book: 3, stage: "Editing" }, { englishTitle: B4, book: 4, stage: "Translation in progress" }],
  Persian: [{ englishTitle: B2, book: 2, stage: "Formatting" }],
  Arabic: [{ englishTitle: B1, book: 1, stage: "Formatting" }],
  Chinese: [{ englishTitle: B1, book: 1, stage: "Formatting" }],
  "Jamaican Creole": [
    { englishTitle: B1, book: 1, stage: "Formatting" },
    { englishTitle: B2, book: 2, stage: "Translated, not yet published" },
    { englishTitle: B3, book: 3, stage: "Translated, not yet published" },
    { englishTitle: B4, book: 4, stage: "Translation in progress" },
  ],
};
