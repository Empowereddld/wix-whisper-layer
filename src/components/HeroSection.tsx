import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import heroImage from "@/assets/hero-girls.webp";

const HeroSection = () => (
  <section className="dld-hero">
    <div className="dld-spread">
      <div className="dld-lead">
        <p className="dld-kicker">SUPPORTING CHILDREN WITH DLD</p>
        <h1>
          Every child with DLD deserves to{" "}
          <span className="ink-mark">
            feel seen.
            <svg aria-hidden="true" viewBox="0 0 310 28" fill="none">
              <path
                pathLength="1"
                strokeWidth="8"
                strokeLinecap="round"
                d="M6 19 Q121 -1 302 10 Q214 12 127 22"
              />
            </svg>
          </span>
        </h1>
        <p className="dld-deck">
          We partner with families, educators, clinicians, and organizations to bring clear, practical resources
          about Developmental Language Disorder into homes, schools, and communities.
        </p>
        <Link to="/who-we-serve" className="dld-action">
          CHOOSE YOUR PATH <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
      <div className="dld-portrait">
        <svg className="dld-bubble" viewBox="0 0 700 600" aria-hidden="true">
          <defs>
            <linearGradient id="bubble-light" x2="0" y2="1">
              <stop stopColor="#d5c2fc" />
              <stop offset="1" stopColor="#a485e3" />
            </linearGradient>
            <pattern id="bubble-print" patternUnits="userSpaceOnUse" width="15" height="15">
              <circle cx="3" cy="3" r="2" fill="#fff" opacity=".38" />
            </pattern>
          </defs>
          <path
            d="M82 443C-98 146 310 -12 526 66C761 151 695 481 461 543C368 568 265 551 193 510L44 547Z"
            fill="url(#bubble-light)"
          />
          <path d="M447 58C533 50 642 122 668 215L555 282Z" fill="url(#bubble-print)" />
          <path
            d="M36 306C71 22 590 -65 671 191"
            fill="none"
            stroke="#8058bb"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="3 10"
          />
        </svg>
        <img
          src={heroImage}
          alt="Two smiling girls representing children with Developmental Language Disorder"
          width={1620}
          height={1364}
          loading="eager"
          decoding="async"
        />
        <svg className="dld-rays" viewBox="0 0 120 120" aria-hidden="true" fill="none">
          <path
            d="M58 84 111 80 M42 59 77 17 M15 49 18 8"
            stroke="#ffba28"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </svg>
        <svg className="dld-star" viewBox="0 0 100 100" aria-hidden="true">
          <path
            d="M50 1Q53 45 96 50Q54 54 50 99Q45 56 3 50Q45 44 50 1Z"
            fill="#ffce48"
            stroke="#fff"
            strokeWidth="3"
          />
        </svg>
      </div>
    </div>
  </section>
);

export default HeroSection;
