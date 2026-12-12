import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";

interface StatBandProps {
  description?: string;
  hideButton?: boolean;
}

const StatBand = ({ description, hideButton }: StatBandProps = {}) => {
  return (
    <section className="dld-stat bg-foreground text-background">
      <div className="container flex flex-col md:flex-row md:items-center md:justify-between gap-4 py-10 md:py-12 px-6 md:px-8">
        <div>
          <div className="dld-people" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} />
            ))}
          </div>
          <h2 className="text-[22px] sm:text-[32px] md:text-[52px] font-bold leading-[1.1] max-w-[480px]">
            What affects 1 in 14 people?
          </h2>
        </div>
        <div className="max-w-md flex flex-col gap-6">
          <p className="text-[13px] md:text-[17px] text-background/85 leading-[1.65]">
            {description ||
              "Developmental Language Disorder (DLD) affects 1 in 14 people. It's 7x more common than autism, yet most people have never heard of it."}
          </p>
          <p className="text-[11px] text-background/55 leading-[1.5]">
            Source: Norbury et al. (2016); RADLD awareness campaign.
          </p>
          {!hideButton && (
            <div>
              <Button
                asChild
                variant="outline"
                className="border-background/60 text-background bg-transparent hover:bg-background/10 rounded-none uppercase text-[11px] tracking-[0.14em] font-bold px-6 h-[44px] gap-2"
              >
                <a href="/about-dld">
                  Learn More About DLD
                  <ChevronRight className="!size-4" />
                </a>
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default StatBand;
