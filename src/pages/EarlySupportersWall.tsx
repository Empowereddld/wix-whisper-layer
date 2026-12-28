import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { useStoryProsCampaign } from "@/hooks/useStoryProsCampaign";

function StoryBook() {
  return (
    <svg aria-hidden="true" viewBox="0 0 104 66" className="mx-auto mb-3 w-[78px] sm:w-[92px]">
      <path fill="#ffb73e" d="M14 9q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Zm74-5q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7Z" />
      <path fill="#a28adf" d="M98 20q0 4 4 5-4 1-4 5-1-4-5-5 4-1 5-5ZM30 2q1 4 4 4-3 1-4 5-1-4-4-5 3 0 4-4Z" />
      <path fill="#d15a78" d="M52 27C47 23 39 17 39 11c0-8 9-10 13-3 5-7 14-5 14 3 0 6-8 12-14 16Z" />
      <g stroke="#56359c" strokeLinejoin="round" strokeWidth="2.4">
        <path fill="#cfbcf4" d="M52 63Q38 56 14 58V29Q38 28 52 38 66 28 90 29V58Q66 56 52 63Z" />
        <path fill="#fff" d="M52 60Q38 51 20 51V23Q39 23 52 35 65 23 84 23V51Q66 51 52 60ZM52 35V60" />
      </g>
      <path d="M28 33q9 1 16 6m-16 2q8 1 13 4m35-12q-9 1-16 6m16 2q-8 1-13 4" stroke="#b8a0ed" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

// Keep the roster count without displaying or indexing malformed entries.
function displayName(name: string) {
  return typeof name === "string" && /^[^\s@:/]+(?: \p{L}\p{M}*\.)?$/u.test(name) && !/\.\p{L}{2}/u.test(name)
    ? name
    : "Anonymous";
}

// Search only the shortened display names already on the page.
const searchKey = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

function MemberList({ names }: { names: string[] }) {
  const [search, setSearch] = useState("");
  const term = searchKey(search);
  const matches = term ? names.filter((name) => searchKey(name).includes(term)) : names;

  return (
    <>
      <div className="mb-6 flex flex-col items-center gap-5 text-center sm:flex-row sm:justify-between sm:text-left">
        <div>
          <h2 className="text-[1.45rem] font-bold tracking-tight sm:text-[1.65rem]">
            {names.length.toLocaleString()} founding {names.length === 1 ? "member" : "members"}
          </h2>
          <p className="mt-1.5 text-balance text-sm text-[#655d75]">We show first names and last initials for privacy.</p>
        </div>
        {names.length > 12 && (
          <div className="relative w-full max-w-sm sm:w-64">
            <Search aria-hidden="true" className="absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-primary" />
            <input
              aria-label="Find a name"
              autoComplete="off"
              spellCheck={false}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") setSearch(""); }}
              placeholder="Find a name"
              className="h-12 w-full rounded-full border border-[#d9d1e9] bg-white pl-11 pr-12 text-base placeholder:text-[#71687f] focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-1 top-0.5 grid size-11 place-items-center rounded-full text-primary hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X aria-hidden="true" size={18} />
              </button>
            )}
          </div>
        )}
      </div>
      <p role="status" className={matches.length ? "sr-only" : "border-t py-12 text-center"}>
        {!matches.length
          ? "No names match. Try a first name or just the first few letters."
          : term && `${matches.length} ${matches.length === 1 ? "match" : "matches"}`}
      </p>
      {matches.length > 0 && (
        <ul aria-label="Story Pros founding members" className="flex flex-wrap border-b border-[#ebe7f2]">
          {matches.map((name, index) => (
            <li
              key={`${name}-${index}`}
              className="grid min-w-0 grow basis-1/2 place-items-center border-t border-[#ebe7f2] px-2 py-4 text-center text-base font-medium leading-snug [overflow-wrap:anywhere] sm:basis-1/3 sm:py-5 sm:text-[1.0625rem] md:basis-1/4 lg:basis-1/5"
            >
              <bdi>{name}</bdi>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function EarlySupportersWall() {
  const campaign = useStoryProsCampaign();
  const registrationOpen = campaign.available && !campaign.registration_closed;
  const { data: names = [], isPending, isError, refetch } = useQuery({
    queryKey: ["early-supporters-names"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_early_supporters_names");
      if (error) throw error;
      return (data ?? []).map(displayName);
    },
  });

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SEOHead
        title="Story Pros Early Supporters Wall | Empowered DLD"
        description="Meet the founding members who supported Story Pros from the start and helped children tell their own stories."
        path="/storypros/supporters"
        ogImage="https://www.empowereddld.com/og-storypros.png"
      />
      <Header />
      <main className="grow text-deep-purple">
        <section className="bg-[#fffbf5] px-5 py-10 text-center sm:py-14">
          <StoryBook />
          <p className="text-xs font-bold uppercase tracking-[0.19em] text-primary sm:text-sm">Story Pros</p>
          <h1 className="mt-2 text-balance font-serif text-[clamp(2.35rem,5vw,3.75rem)] font-normal">
            Early Supporters Wall
          </h1>
          <p className="mx-auto mt-4 max-w-[38rem] text-balance text-base leading-relaxed text-[#514967] sm:text-lg">
            Thank you for believing in Story&nbsp;Pros from the start and helping children tell their own stories.
          </p>
        </section>

        <section aria-label="Our founding members" className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
          {isPending ? (
            <p role="status" className="flex justify-center gap-3 py-12">
              <LoaderCircle aria-hidden="true" className="text-primary motion-safe:animate-spin" />
              Loading names…
            </p>
          ) : isError ? (
            <div className="py-8 text-center">
              <p role="alert">We couldn’t load the names just now.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Button size="lg" onClick={() => refetch()}>Try again</Button>
                <Button size="lg" variant="outline" asChild><Link to="/">Back to home</Link></Button>
              </div>
            </div>
          ) : names.length ? (
            <MemberList names={names} />
          ) : (
            <p role="status" className="py-8 text-center">
              {registrationOpen
                ? "Be the first to join the Story Pros Launch Team."
                : "Thank you for supporting Story Pros. There are no names to display right now."}
            </p>
          )}
        </section>

        <section className="bg-[#f6f2fc] px-5 py-10 text-center sm:py-14">
          <h2 className="font-serif text-3xl font-normal sm:text-4xl">
            {registrationOpen ? "Want to see your name here?" : "Stay in touch with Story Pros"}
          </h2>
          <p className="mx-auto mb-6 mt-3 max-w-lg text-pretty leading-relaxed text-[#514967]">
            {registrationOpen
              ? "Join the families helping us build Story Pros."
              : campaign.available
                ? "The founding member waitlist is closed. Sign up to hear when Story Pros launches."
                : "Visit Story Pros for the latest news."}
          </p>
          <Button asChild size="lg" className="rounded-full px-6 text-base font-semibold">
            <Link to="/storypros">
              {registrationOpen ? "Join the Launch Team" : campaign.available ? "Get launch updates" : "Story Pros updates"}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </section>
      </main>
      <Footer />
    </div>
  );
}
