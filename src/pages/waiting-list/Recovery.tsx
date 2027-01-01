import { useState } from "react";
import { BookOpen, Headphones, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { authPath } from "@/lib/resourceReturn";
import { LISTEN_PATH } from "@/lib/waitingList";
import { supabase } from "@/integrations/supabase/client";

type Props = {
  signedIn: boolean;
  staleLink: boolean;
  paymentProblem: string;
  checkAgain: () => void;
};

export default function Recovery({ signedIn, staleLink, paymentProblem, checkAgain }: Props) {
  const [status, setStatus] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  const [email, setEmail] = useState("");
  return (
    <div className="return-page">
      <section className="recovery" aria-labelledby="return-heading">
        <div className="return-cover">
          <div className="landscape" aria-hidden="true" />
          <h1><Headphones aria-hidden="true" /> While You’re on a Waiting List</h1>
        </div>
        <div className="return-body">
          {paymentProblem ? (
            <>
              <h2 id="return-heading">Checking your purchase</h2>
              <p role="alert">{paymentProblem}</p>
              <button className="cta" onClick={checkAgain}>Check again</button>
            </>
          ) : (
            <>
              <h2 id="return-heading">Let’s get you back to your guide</h2>
              <p>
                {staleLink && "This link is no longer valid. "}
                {signedIn
                  ? "We couldn’t find the guide in this account. Used a different email? Open My Library and log out from your profile to switch accounts."
                  : "Sign in with the email you used at checkout. We’ll take you straight to your guide."}
              </p>
              <Link className="cta" to={signedIn ? "/hub" : authPath("/hub/login", LISTEN_PATH)}>
                <BookOpen aria-hidden="true" /> Open My Library
              </Link>
            </>
          )}
          <div className="return-divider">Checked out as a guest?</div>
          {status === "sent" ? (
            <div className="return-sent">
              <p role="status">
                If there’s a guest purchase for <strong>{email.trim()}</strong>, we’ll email a new listening link.
                Check your spam folder too.
              </p>
              <button type="button" onClick={() => setStatus("idle")}>Use a different email</button>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (status === "busy") return;
                setStatus("busy");
                try {
                  const { error } = await supabase.functions.invoke("recover-audio-guide", {
                    body: { email: email.trim() },
                  });
                  setStatus(error ? "failed" : "sent");
                } catch {
                  setStatus("failed");
                }
              }}
            >
              <label>
                Email used at checkout
                <input type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none"
                  value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
                  maxLength={254} required disabled={status === "busy"} />
              </label>
              <button disabled={status === "busy"} className="cta request-link">
                <Mail aria-hidden="true" /> {status === "busy" ? "Requesting…" : "Email me a listening link"}
              </button>
              {status === "failed" && <p role="alert">We couldn’t send your request. Please try again in a moment.</p>}
            </form>
          )}
          <p className="return-help">Need help? <a href="mailto:hello@empowereddld.com">Contact Empowered DLD</a></p>
        </div>
      </section>
    </div>
  );
}
