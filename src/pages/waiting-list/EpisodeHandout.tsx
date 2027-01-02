import { ClipboardList, ExternalLink } from "lucide-react";
import { episodes } from "./episodes";

export default function EpisodeHandout({ index }: { index: number }) {
  const handout = episodes[index].handout;
  if (!handout) return null;

  return (
    <a className="episode-handout" href={handout.href} target="_blank" rel="noopener noreferrer">
      <ClipboardList aria-hidden="true" />
      <span>
        <strong>{handout.title}</strong>
        {handout.subtitle}
      </span>
      <ExternalLink aria-hidden="true" />
      <span className="sr-only">Opens in a new tab</span>
    </a>
  );
}
