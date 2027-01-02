import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import { Clock, Files, Headphones, ShieldCheck, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLocalPrice } from "@/hooks/useLocalPrice";
import { useProducts, usePurchases } from "@/hooks/usePurchases";
import { useRegionStore } from "@/stores/regionStore";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { GUIDE_PATH, LISTEN_PATH, WAITING_LIST_ID, waitingListPriceLabel } from "@/lib/waitingList";
import listening from "@/assets/waiting-list/listening.webp";
import guide from "@/assets/waiting-list/guide.webp";
import workbook from "@/assets/waiting-list/workbook.webp";
import founders from "@/assets/founders-circle.webp";
import SamplePlayer from "./SamplePlayer";
import { readAccess } from "./access";
import { episodes, time, number } from "./episodes";
import "./waiting.css";
import "./landing-details.css";

export default function AudioGuide() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  // A previously opened link is a shortcut, never proof of access. The player
  // validates the pass again and clears it if the link is no longer valid.
  const [returningGuest] = useState(() => !location.hash && !!readAccess().pass);
  const { priceMap, loading: pricing } = useProducts();
  const { purchasedResourceIds, loading: checking, guideCheckFailed, refetch } = usePurchases(user?.id);
  const localPrice = useLocalPrice();
  const region = useRegionStore((s) => s.countryCode);
  const product = priceMap[WAITING_LIST_ID];
  const canReturn = returningGuest || purchasedResourceIds.has(WAITING_LIST_ID);
  const [redirecting, setRedirecting] = useState(false);
  async function checkout() {
    setRedirecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { resource_id: WAITING_LIST_ID, region },
      });
      if (error?.context?.status === 400 && (await error.context.json()).error === "Already purchased") {
        navigate(LISTEN_PATH);
        return;
      }
      if (error || !data?.url || new URL(data.url).origin !== "https://checkout.stripe.com")
        throw new Error();
      window.location.assign(data.url);
    } catch {
      toast.error("Checkout isn’t available right now. Please try again later.");
      setRedirecting(false);
    }
  }
  const priceLabel = waitingListPriceLabel(product?.price, product?.currency) && localPrice(product.price, product.currency).label;
  const ready = !!priceLabel && product.stripe_price_id?.startsWith("price_");
  const buy = canReturn ? (
    <Link className="cta" to={LISTEN_PATH}>
      Continue listening <ArrowRight />
    </Link>
  ) : guideCheckFailed ? (
    <button className="cta" onClick={() => void refetch()}>Check my access again</button>
  ) : (
    <button
      className="cta"
      onClick={checkout}
      disabled={redirecting || loading || pricing || checking || !ready}
    >
      {redirecting ? (
        "Opening Stripe…"
      ) : loading || pricing || checking ? (
        "Checking availability…"
      ) : ready ? (
        <>
          Get the guide · {priceLabel} <ArrowRight />
        </>
      ) : (
        "Coming soon"
      )}
    </button>
  );
  return (
    <>
      <SEOHead
        title="While You’re on a Waiting List | Empowered DLD"
        description="Ten audio episodes, a printable guide and a workbook for parents of children aged 6 to 12 waiting for a speech and language assessment."
        path={GUIDE_PATH}
        ogImage="https://www.empowereddld.com/while-youre-on-a-waiting-list.png"
      />
      <Header purchaseFocused />
      <main className="wl" id="landing">
        <section className="hero">
          <div className="eyebrow">
            <Headphones />
            Parent audio guide <span>•</span> Ages 6–12
          </div>
          <h1>
            While You’re
            <br />
            on a{" "}
            <em>
              Waiting List
              <svg aria-hidden="true" viewBox="0 0 220 14">
                <path d="M3 10 Q97 -3 216 7 Q220 8 216 10 Q108 4 4 14Z" fill="#ffbb44" />
              </svg>
            </em>
          </h1>
          <p>Support while you wait for your child’s speech and language assessment.</p>
          <img
            className="art"
            width="1536"
            height="1024"
            src={listening}
            alt="A parent in headphones listening while folding laundry."
          />
          <div className="facts">
            <span>
              <Headphones />
              10 episodes
            </span>
            <span>
              <Clock />
              85 min
            </span>
            <span>
              <Files />2 PDFs
            </span>
          </div>
          <SamplePlayer src={import.meta.env.VITE_WAITING_LIST_SAMPLE_URL} />
          {buy}
          {!canReturn && guideCheckFailed && <p role="alert">We couldn’t check your library. Please try again before buying.</p>}
          {!canReturn && ready && !guideCheckFailed && (
            <div className="assurance">
              <ShieldCheck />
              One-time purchase <span>·</span> Instant access
            </div>
          )}
          {!canReturn && (
            <div className="owned">
              Already purchased? <Link to={LISTEN_PATH}>Open my guide</Link>
            </div>
          )}
        </section>
        <section className="copy overview">
          <div className="kicker">School Years Edition</div>
          <h2>A Parent’s Guide for Families Exploring DLD</h2>
          <p>
            You’ve made the call. Your child’s name is on the list. And you’re wondering what you can do while
            you wait.
          </p>
          <p>
            Listen on the way to work or while you fold the laundry. Start with the first nine minutes, or
            skip to a question you have today. You don’t need a diagnosis to begin.
          </p>
          <h3>Inside the audio guide</h3>
          {episodes.map((e, i) => (
            <details key={e.title}>
              <summary>
                <span>{number(i)}</span>
                {e.title}
              </summary>
              <p>
                {e.summary} · {time(e.duration)}
              </p>
            </details>
          ))}
        </section>
        <section className="copy printshow">
          <div className="kicker">Included with your audio</div>
          <h2>Read or print what you need</h2>
          <div className="previews">
            <img src={guide} alt="Parent guide cover" />
            <img src={workbook} alt="Workbook cover" />
          </div>
          <p>Read along with the 67-page guide as you listen.</p>
          <p>
            The workbook includes a note you can fill in for your child’s teacher and space to jot down
            questions for assessment day.
          </p>
        </section>
        <section className="copy author">
          <div className="portrait">
            <img src={founders} alt="The two co-founders of Empowered DLD" />
          </div>
          <h2>Meet your authors</h2>
          <p>
            Jinean Cheng, a speech-language pathologist, and Camesha Russell, an educator, are the co-founders
            of Empowered DLD.
          </p>
        </section>
        <section className="copy guide-faq" aria-labelledby="guide-faq-title">
          <h2 id="guide-faq-title">Before you start</h2>
          <details>
            <summary>How will I listen?</summary>
            <p>
              Open your guide in a browser on your phone or computer. You can also save individual episodes as
              MP3s for offline listening.
            </p>
          </details>
          <details>
            <summary>Do I need an account?</summary>
            <p>
              No. If you check out as a guest, use the link in your email on any device.
              Want the guide in My Library? Sign in or create a free account and verify the email
              you used at checkout. Your listening position stays in the browser you used.
            </p>
          </details>
          <details>
            <summary>Do I have to print the workbook?</summary>
            <p>No. You can listen on its own and come back to the workbook whenever you like.</p>
          </details>
          <details>
            <summary>Does my child need a DLD diagnosis?</summary>
            <p>
              No. This guide is for parents of children ages 6 to 12 awaiting a speech and language
              assessment. It’s educational and does not replace individual clinical advice.
            </p>
          </details>
          {buy}
        </section>
      </main>
      <Footer />
    </>
  );
}
