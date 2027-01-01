import { useCallback, useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import Recovery from "./Recovery";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import NoIndexHead from "@/components/NoIndexHead";
import { clearResourceReturn, getResourceReturn } from "@/lib/resourceReturn";
import { LISTEN_PATH } from "@/lib/waitingList";
import { readAccess, storePass, verifyPurchase } from "./access";
import Player from "./Player";
import GuideReady from "./GuideReady";
import "./waiting.css";

export default function Listen() {
  const { loading, user } = useAuth();
  const [initial, setInitial] = useState(readAccess);
  const [access, setAccess] = useState<{
    pass: string | null;
    receipt?: { emailSent: boolean; recipient?: string };
  } | null>(null);
  const [attempt, retry] = useState(0);
  const [problem, setProblem] = useState("");
  const [deniedUser, setDeniedUser] = useState<string>();
  const [staleLink, setStaleLink] = useState(false);
  const userId = user?.id;
  const onAccessDenied = useCallback(() => {
    if (access?.pass) {
      // A stale email link should not mask an independent member purchase.
      storePass(null);
      setStaleLink(true);
      setInitial({ session: null, pass: null });
      setAccess({ pass: null });
    } else {
      setDeniedUser(userId);
    }
  }, [access?.pass, userId]);
  useEffect(() => {
    if (getResourceReturn("") === LISTEN_PATH) clearResourceReturn();
  }, []);
  // Opening the emailed URL in a tab already on this path changes only the
  // fragment. The browser keeps this component mounted, even on the recovery form.
  useEffect(() => {
    function openPersonalLink() {
      if (location.pathname !== LISTEN_PATH || !location.hash.startsWith("#t=")) return;
      const next = readAccess();
      history.replaceState(history.state, "", location.pathname);
      if (!next.pass || next.session) return;
      setProblem("");
      setStaleLink(false);
      setDeniedUser(undefined);
      setAccess(null);
      setInitial(next);
    }
    window.addEventListener("hashchange", openPersonalLink);
    return () => window.removeEventListener("hashchange", openPersonalLink);
  }, []);
  useEffect(() => {
    if (location.hash || location.search) history.replaceState(history.state, "", location.pathname);
    if (loading) return;
    let cancelled = false;
    let timer: number;
    async function check(count: number) {
      try {
        if (initial.session) {
          const result = await verifyPurchase(initial.session);
          if (cancelled) return;
          if (result.pending) {
            if (count >= 6) throw new Error();
            timer = window.setTimeout(() => check(count + 1), 2500);
            return;
          }
          const pass = result.pass || null;
          storePass(pass);
          setAccess({ pass, receipt: result.receipt });
        } else if (!cancelled) {
          storePass(initial.pass);
          setAccess({ pass: initial.pass });
        }
      } catch {
        if (!cancelled)
          setProblem(
            "We couldn’t confirm your payment yet. Please don’t pay again. Check your email or try again.",
          );
      }
    }
    void check(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [initial, loading, attempt]);
  const receipt = !loading && !problem && (access?.pass || user) ? access?.receipt : null;
  return (
    <>
      <Helmet>
        <title>{receipt ? "Your guide is ready | Empowered DLD" : "Listen | While You’re on a Waiting List"}</title>
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <NoIndexHead />
      <Header purchaseFocused />
      <main className="wl">
        {receipt && access ? (
          <GuideReady {...receipt} onStart={() => {
            setInitial({ session: null, pass: access.pass });
            setAccess({ pass: access.pass });
          }} />
        ) : problem || (!loading && access && !access.pass && (!userId || deniedUser === userId)) ? (
          <Recovery
            signedIn={!!user}
            staleLink={staleLink}
            paymentProblem={problem}
            checkAgain={() => {
              setProblem("");
              retry((x) => x + 1);
            }}
          />
        ) : (
          <div id="listener">
            <h1>While You’re on a Waiting List</h1>
            {!access || loading ? (
              <p role="status">{initial.session ? "Confirming your payment…" : "Opening your guide…"}</p>
            ) : (
              <Player key={userId || "guest"} pass={access.pass} guestOnly={!user} onAccessDenied={onAccessDenied} />
            )}
          </div>
        )}
      </main>
    </>
  );
}
