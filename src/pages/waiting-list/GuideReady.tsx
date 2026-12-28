import { Check, Headphones, Mail } from "lucide-react";
import "./guide-ready.css";

type Props = {
  recipient?: string;
  emailSent: boolean;
  onStart: () => void;
};

// Only mount after the checkout exchange. Returning listeners skip this step.
export default function GuideReady({ recipient, emailSent, onStart }: Props) {
  return (
    <section className="guide-receipt" aria-labelledby="guide-ready">
      <div className="guide-receipt-card">
        <div className="guide-check" aria-hidden="true">
          <Check strokeWidth={2.6} />
          <svg className="guide-rays" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
            <path d="M5 12 8 3 M15 17 24 8 M20 26 29 24" />
          </svg>
        </div>
        <div role="status"><h1 id="guide-ready">Your guide is ready</h1></div>
        <p className="guide-receipt-name">While You’re on a Waiting List</p>
        <button className="cta" type="button" onClick={onStart}>
          <Headphones aria-hidden="true" /> Start listening
        </button>
        <div className="guide-email" aria-live="polite">
          <Mail aria-hidden="true" />
          <p>
            {recipient ? (
              <>
                {emailSent ? "Listening link sent to" : "Your link will go to"}
                <strong>{recipient}</strong>
              </>
            ) : emailSent ? (
              "We’ve emailed you a link to come back anytime."
            ) : (
              "You can listen now, even if your email hasn’t arrived yet."
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
