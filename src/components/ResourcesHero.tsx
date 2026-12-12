import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const ResourcesHero = () => {
  return (
    <section className="dld-banner bg-deep-purple py-20 md:py-28 lg:py-32">
      <div className="container px-6 md:px-8 flex flex-col items-center text-center gap-6">
        <p className="text-[11px] md:text-[12px] font-bold uppercase tracking-[0.22em] text-white/60">
          RESOURCES
        </p>
        <h1 className="text-[32px] md:text-[48px] lg:text-[56px] font-black text-white leading-[1.1] max-w-[800px]">
          Practical Tools to Support Every Child With DLD
        </h1>
        <p className="text-[14px] md:text-[16px] text-white/80 leading-[1.7] max-w-[620px]">
          Podcasts, courses, and downloadables designed for parents, SLPs, and educators.
        </p>
        <Link
          to="/hub/preview"
          className="inline-flex items-center gap-2 h-12 px-8 bg-white text-deep-purple text-[13px] font-semibold tracking-[0.04em] rounded-md hover:bg-white/90 transition-all duration-200 mt-2"
        >
          Explore the Resource Library
          <ArrowRight className="w-4 h-4" />
        </Link>
        <p className="text-[13px] md:text-[14px] text-white/50 mt-2">
          Trusted by families and professionals
        </p>
      </div>
    </section>
  );
};

export default ResourcesHero;
