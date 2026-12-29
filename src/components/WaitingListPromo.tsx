import { Headphones } from "lucide-react";
import { Link } from "react-router-dom";
import listening from "@/assets/waiting-list/listening.webp";
import { GUIDE_PATH, GUIDE_VISIBLE } from "@/lib/waitingList";

type Props = {
  /** Overrides the section's own spacing, for when the card sits inside another section. */
  className?: string;
  /** Overrides the card's width container, for when it should match a narrower section. */
  innerClassName?: string;
};

export default function WaitingListPromo({
  className = "px-6 md:px-8 py-12 md:py-16",
  innerClassName = "max-w-[1236px] mx-auto",
}: Props = {}) {
  if (!GUIDE_VISIBLE) return null;

  return (
    <section id="audio-guide" className={`scroll-mt-24 ${className}`}>
      <div className={`${innerClassName} text-left rounded-2xl bg-[#fdf8f0] p-6 md:p-10 flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12`}>
        <img src={listening} alt="" loading="lazy" className="w-full max-w-[290px] md:w-1/3 mix-blend-multiply" />
        <div className="max-w-[570px]">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Headphones aria-hidden="true" className="h-4 w-4" /> Parent audio guide · Ages 6–12
          </p>
          <h2 className="text-[28px] md:text-[36px] font-black leading-tight mt-3 text-deep-purple">
            While You’re on a Waiting List
          </h2>
          <p className="mt-3 text-foreground leading-relaxed">
            Waiting for your child’s speech and language assessment? Listen to ten episodes about daily routines,
            talking with school and preparing for assessment day. A printable guide and workbook are included.
          </p>
          <Link to={GUIDE_PATH} className="mt-5 inline-flex items-center justify-center min-h-12 px-6 py-2 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90">
            {import.meta.env.VITE_WAITING_LIST_SAMPLE_URL ? "Hear a sample and explore the guide" : "Explore the audio guide"}
          </Link>
        </div>
      </div>
    </section>
  );
}
