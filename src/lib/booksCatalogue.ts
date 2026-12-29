import coverDan from "@/assets/book-dan-paper-airplane.webp";
import coverFriends from "@/assets/book-dan-daria-make-friends.webp";
import coverParty from "@/assets/book-birthday-party-cover.webp";
import coverTheatre from "@/assets/book-theatre-exchange-cover.webp";

/** The Living Life with DLD storybooks, shared by the Books page data and the Shop All page.
 * `merchHandle` is the same book's entry in the site's own printed-book catalogue. */
export const BOOKS = [
  { id: "dan-and-the-paper-airplane", merchHandle: "dan-and-the-paper-airplane", name: "Dan and the Paper Airplane", image: coverDan, position: 1,
    description: "A picture book that helps children recognize language challenges and experience what it feels like to live with DLD.",
    inLanguage: ["en", "fr", "es", "cs", "cy", "fa"] },
  { id: "dan-and-daria-make-friends", merchHandle: "dan-and-daria-make-friends", name: "Dan & Daria Make Friends", image: coverFriends, position: 2,
    description: "A story about friendship, self-advocacy, and being brave for children with Developmental Language Disorder.",
    inLanguage: ["en", "fr", "cy"] },
  { id: "dan-and-daria-birthday-party", merchHandle: "dan-and-daria-go-to-a-birthday-party", name: "Dan and Daria Go to a Birthday Party", image: coverParty, position: 3,
    description: "Explores what DLD looks like in social settings and helps children find their voice through the Pause Button strategy.",
    inLanguage: "en" },
  { id: "dan-and-daria-theatre-exchange", merchHandle: "dan-and-daria-and-the-theatre-exchange", name: "Dan & Daria and the Theatre Exchange", image: coverTheatre, position: 4,
    description: "A story about being brave when words are hard, exploring anxiety, self-advocacy, and finding people who understand DLD.",
    inLanguage: "en" },
];
