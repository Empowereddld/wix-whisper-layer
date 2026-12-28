import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import NoIndexHead from "@/components/NoIndexHead";
import { authPath } from "@/lib/resourceReturn";
import { LISTEN_PATH, WAITING_LIST_ID } from "@/lib/waitingList";
import { readAccess, storePass, verifyPurchase } from "./access";
import Player from "./Player";
import GuideReady from "./GuideReady";
import "./waiting.css";

function Recovery() {
  const [status, setStatus] = useState("idle");
  return (
    <section className="recovery">
      <h2>Find your audio guide</h2>
      <p>
        Open the link in your purchase email or <Link to={authPath("/hub/login", "/hub/resource/" + WAITING_LIST_ID)}>sign in to the Resource Library</Link> if
        you bought the guide as a member.
      </p>
      {status === "sent" ? (
        <p role="status">
          If we find a guest purchase, we’ll send a link to the checkout email. Please check your spam folder,
          too.
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const email = new FormData(e.currentTarget).get("email");
            setStatus("busy");
            try {
              const { error } = await supabase.functions.invoke("recover-audio-guide", { body: { email } });
              setStatus(error ? "failed" : "sent");
            } catch {
              setStatus("failed");
            }
          }}
        >
          <label>
            Guest checkout email
            <input type="email" name="email" autoComplete="email" maxLength={254} required />
          </label>
          <button disabled={status === "busy"} className="cta">
            {status === "busy" ? "Requesting…" : "Email my link"}
          </button>
          {status === "failed" && <p role="alert">We couldn’t send the request. Please try again.</p>}
        </form>
      )}
      <p>
        Need help? <a href="mailto:hello@empowereddld.com">Contact Empowered DLD</a>
      </p>
    </section>
  );
}

export default function Listen() {
  const { loading, user } = useAuth();
  const [initial, setInitial] = useState(readAccess);
  const [access, setAccess] = useState<{
    pass: string | null;
    receipt?: { emailSent: boolean; recipient?: string };
  } | null>(null);
  const [attempt, retry] = useState(0);
  const [problem, setProblem] = useState("");
  // Opening the emailed URL in a tab already on this path changes only the
  // fragment. The browser keeps this component mounted, even on the recovery form.
  useEffect(() => {
    function openPersonalLink() {
      if (location.pathname !== LISTEN_PATH || !location.hash.startsWith("#t=")) return;
      const next = readAccess();
      history.replaceState(history.state, "", location.pathname);
      if (!next.pass || next.session) return;
      setProblem("");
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
        ) : (
          <div id="listener">
            <h1>While You’re on a Waiting List</h1>
            {problem ? (
              <>
                <p role="alert">{problem}</p>
                <button
                  className="cta"
                  onClick={() => {
                    setProblem("");
                    retry((x) => x + 1);
                  }}
                >
                  Check again
                </button>
                <Recovery />
              </>
            ) : !access || loading ? (
              <p role="status">{initial.session ? "Confirming your payment…" : "Opening your guide…"}</p>
            ) : access.pass || user ? (
              <Player key={user?.id || "guest"} pass={access.pass} recovery={<Recovery />} />
            ) : (
              <Recovery />
            )}
          </div>
        )}
      </main>
    </>
  );
}
