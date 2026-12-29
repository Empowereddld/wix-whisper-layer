import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, ChevronRight, LoaderCircle, Pause, Play, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Flight, Horizon, Mark, StarTrail } from "@/components/supporters/WallArt";
import { supabase } from "@/integrations/supabase/client";
import { useStoryProsCampaign } from "@/hooks/useStoryProsCampaign";
import "./early-supporters.css";

// Only index the shortened names returned by the public roster.
function displayName(name: string) {
  return typeof name === "string" && /^[^\s@:/]+(?: \p{L}\p{M}*\.)?$/u.test(name) && !/\.\p{L}{2}/u.test(name)
    ? name
    : "Anonymous";
}
const searchKey = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const change = () => setMatches(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [query]);
  return matches;
}

const offsets = [0.09, 0.54, 0.22, 0.79, 0.35, 0.65];
// Two equal sets per lane make the loop continuous. Screen readers get one
// ordered list, independent of lane count, animation progress and duplicates.
const Parade = memo(function Parade({ names, lanes }: { names: string[]; lanes: number }) {
  return (
    <>
      <ul className="sr-only" aria-label="Story Pros founding members">
        {names.map((name, i) => <li key={i}><bdi>{name}</bdi></li>)}
      </ul>
      <div className="sp-lanes" aria-hidden="true">
        {offsets.slice(0, lanes).map((offset, row) => {
          const members = names.filter((_, index) => index % lanes === row);
          const seconds = members.length * (2.95 + (row % 3) * 0.17);
          const timing = { "--period": seconds + "s", "--lead": -offset * seconds + "s" } as CSSProperties;
          return (
            <div key={row} className="sp-track" style={timing}>
              {[0, 1].map(copy => (
                <div className="sp-group" key={copy}>
                  {members.map((name, i) => (
                    <span className="sp-name" key={i}>
                      <Mark index={i * (row % 2 ? 2 : 1) + row}/><bdi>{name}</bdi>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
});

function Results({ names, searching }: { names: string[]; searching: boolean }) {
  const [page, setPage] = useState(0);
  const size = 12;
  const pages = Math.ceil(names.length / size);
  const current = Math.min(page, pages - 1);
  if (!names.length) return (
    <p role="status" className="sp-empty">No matches yet. Try the first few letters of a first name.</p>
  );
  return (
    <div className="sp-results">
      <p role="status" className={searching ? "sp-status" : "sr-only"}>
        {searching ? names.length === 1 ? "One match" : names.length + " matches" : "Story Pros founding members"}
      </p>
      <ul className="sp-grid" aria-label={searching ? "Search results" : "Story Pros founding members"}>
        {names.slice(size * current, size * (current + 1)).map((name, i) => (
          <li key={i} className="sp-result"><Mark index={i}/><bdi>{name}</bdi></li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="sp-pages">
          <button type="button" aria-label="Previous names" disabled={!current} onClick={() => setPage(current - 1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">{current + 1} of {pages}</span>
          <button type="button" aria-label="Next names" disabled={current + 1 === pages} onClick={() => setPage(current + 1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function MemberWall({ names }: { names: string[] }) {
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const small = useMedia("(max-width: 639px)");
  const [mode, setMode] = useState<"move" | "pause" | "still">(reduced ? "still" : "move");
  useEffect(() => { setMode(reduced ? "still" : "move"); }, [reduced]);
  const term = searchKey(search);
  const animate = names.length >= 48;
  const showResults = !!term || mode === "still" || !animate;
  const moving = mode === "move";
  const clear = () => {
    setSearch("");
    input.current?.focus();
  };
  return (
    <section aria-label="Our founding members" className="sp-wall">
      {names.length > 12 && (
        <div className="sp-tools">
          <div className="sp-search">
            <Search aria-hidden="true" size={19} />
            <input
              ref={input}
              aria-label="Find a name"
              autoComplete="off"
              spellCheck={false}
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => { if (e.key === "Escape") clear(); }}
              placeholder="Find a name"
            />
            {search && (
              <button type="button" onClick={clear} aria-label="Clear search"><X aria-hidden="true" size={18}/></button>
            )}
          </div>
          {animate && (term ? (
            <button type="button" className="sp-action" onClick={() => setSearch("")}>All names</button>
          ) : (
            <button type="button" className="sp-action" onClick={() => setMode(moving ? "pause" : "move")}>
              {moving ? <Pause aria-hidden="true" size={15} fill="currentColor" /> : <Play aria-hidden="true" size={15} fill="currentColor" />}
              {moving ? "Pause" : "Play"}
            </button>
          ))}
        </div>
      )}
      <div className="sp-stage">
        {animate && (
          <div aria-hidden={showResults} className={moving && !term ? "sp-playing" : "sp-stopped"}>
            <Parade names={names} lanes={small ? 6 : 4}/>
          </div>
        )}
        {showResults && (
          <Results key={term} names={term ? names.filter(name => searchKey(name).includes(term)) : names} searching={!!term} />
        )}
      </div>
    </section>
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
      <main className="sp-sky">
        <div className="sp-heading">
          <Flight/><StarTrail/>
          <p className="sp-kicker">Story Pros</p>
          <h1>Early Supporters <span>Wall
            <svg aria-hidden="true" viewBox="0 0 130 14" preserveAspectRatio="none">
              <path fill="#ffbb22" d="M1 10Q53-4 128 6Q132 8 126 10Q57 6 4 14Z"/>
            </svg>
          </span></h1>
          <p className="sp-thanks">
            Thank you to {names.length > 1 ? <>our <strong>{names.length.toLocaleString()} founding members</strong></> : "everyone"} for believing in Story&nbsp;Pros from day one.
          </p>
        </div>
        {isPending ? (
          <p role="status" className="sp-empty"><LoaderCircle aria-hidden="true" className="motion-safe:animate-spin"/>Loading names…</p>
        ) : isError ? (
          <div className="sp-empty">
            <p role="alert">We couldn’t load the names just now.</p>
            <Button onClick={() => refetch()}>Try again</Button>
          </div>
        ) : names.length ? (
          <MemberWall names={names} />
        ) : (
          <p role="status" className="sp-empty">
            {registrationOpen ? "Be the first to join the Story Pros Launch Team." : "There are no names to display right now."}
          </p>
        )}
        <div className="sp-finale">
          <Horizon />
          <Link to="/storypros" className="sp-more">
            {registrationOpen ? "Join the Launch Team" : "Explore Story Pros"} <ArrowRight size={18} aria-hidden="true"/>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
