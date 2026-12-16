import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface StoryProsLaunchSignupProps {
  tone?: "hero" | "light";
}

export function StoryProsLaunchSignup({ tone = "hero" }: StoryProsLaunchSignupProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const hero = tone === "hero";
  const fieldClass = hero
    ? "h-12 bg-white/10 border-white/25 text-white placeholder:text-white/55 rounded-md focus-visible:ring-primary"
    : "h-12 bg-white border-border rounded-md focus-visible:ring-primary";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !email.trim() || name.trim().includes("@")) {
      setError("Please enter your name and a valid email address.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        "storypros-launch-notify",
        { body: { name: name.trim(), email: email.trim() } },
      );
      if (invokeError || data?.success !== true) {
        throw new Error("We couldn't save your request just now. Please try again.");
      }
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError instanceof Error
        ? submitError.message
        : "We couldn't save your request just now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className={`w-full max-w-[520px] rounded-xl border p-5 text-left ${hero ? "border-white/25 bg-white/10 text-white" : "border-primary/20 bg-white text-foreground"}`} role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${hero ? "text-emerald-200" : "text-emerald-600"}`} aria-hidden="true" />
          <div>
            <p className="font-bold">You're on the Story Pros launch update list!</p>
            <p className={`mt-1 text-sm leading-relaxed ${hero ? "text-white/80" : "text-muted-foreground"}`}>
              We'll be in touch when we have official launch news to share.
            </p>
          </div>
        </div>
      <p className={`mt-4 border-t pt-4 text-sm ${hero ? "border-white/15 text-white/75" : "border-border text-muted-foreground"}`}>
        Already a founding member?{" "}
        <Link to="/storypros/dashboard" className={`font-semibold underline underline-offset-2 ${hero ? "text-white hover:text-white/80" : "text-primary hover:text-primary/80"}`}>
          Access your dashboard
        </Link>
        .
      </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[520px]">
      <form onSubmit={submit} className="flex w-full flex-col gap-3" aria-label="Story Pros launch updates signup">
        <div className="flex w-full flex-col gap-3 sm:flex-row">
          <input
            autoComplete="name"
            aria-label="Your name"
            placeholder="Your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className={`min-w-0 flex-1 px-3 text-sm outline-none ${fieldClass}`}
          />
          <input
            type="email"
            autoComplete="email"
            aria-label="Email address"
            placeholder="Email address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className={`min-w-0 flex-1 px-3 text-sm outline-none ${fieldClass}`}
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-md bg-primary px-7 text-sm font-bold text-primary-foreground shadow-[var(--shadow-button)] transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-70"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {submitting ? "Saving…" : "Keep me updated!"}
          {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </button>
      </form>
      <p className={`mt-3 text-xs leading-relaxed ${hero ? "text-white/65" : "text-muted-foreground"}`}>
        We'll use your details to share official Story Pros launch news.
      </p>
      {error ? <p className="mt-2 text-sm text-red-200" role="alert">{error}</p> : null}
      <p className={`mt-4 border-t pt-4 text-sm ${hero ? "border-white/15 text-white/75" : "border-border text-muted-foreground"}`}>
        Already a founding member?{" "}
        <Link to="/storypros/dashboard" className={`font-semibold underline underline-offset-2 ${hero ? "text-white hover:text-white/80" : "text-primary hover:text-primary/80"}`}>
          Access your dashboard
        </Link>
        .
      </p>
    </div>
  );
}
