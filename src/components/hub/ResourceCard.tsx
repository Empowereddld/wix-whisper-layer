import { Headphones, Download, Eye, FileText, Image, CheckSquare, BookOpen, Package, BarChart3, Lock, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { GUIDE_PATH, GUIDE_VISIBLE, LISTEN_PATH, WAITING_LIST_ID, waitingListPriceLabel } from "@/lib/waitingList";
import listening from "@/assets/waiting-list/listening.webp";
import SharePopover from "./SharePopover";
import type { Resource } from "@/hooks/useResources";
import { useLocalPrice } from "@/hooks/useLocalPrice";
import { resourcePreviewUrl } from "@/lib/resourcePreview";

const typeIcons: Record<string, React.ElementType> = {
  poster: Image,
  guide: BookOpen,
  checklist: CheckSquare,
  handout: FileText,
  activity: FileText,
  bundle: Package,
  infographic: BarChart3,
};

const audienceLabels: Record<string, string> = {
  parent: "Parents",
  slp: "Therapists",
  educator: "Educators",
  school_leader: "School Leaders",
};

interface ResourceCardProps {
  resource: Resource;
  onView: (resource: Resource) => void;
  onDownload: (resource: Resource) => void;
  onUnlock?: (resource: Resource) => void;
  viewMode?: "grid" | "list";
  price?: number | null;
  currency?: string;
  isPurchased?: boolean;
  isSaved?: boolean;
  onToggleSave?: (resource: Resource) => void;
  userId?: string;
  isNew?: boolean;
}

const ResourceCard = ({
  resource,
  onView,
  onDownload,
  onUnlock,
  viewMode = "grid",
  price,
  currency,
  isPurchased = false,
  isSaved = false,
  onToggleSave,
  userId,
  isNew = false,
}: ResourceCardProps) => {
  const isGuide = resource.id === WAITING_LIST_ID;
  const Icon = isGuide ? Headphones : typeIcons[resource.resource_type] || FileText;
  const localPrice = useLocalPrice();
  const navigate = useNavigate();
  const location = useLocation();
  const viewResource = () => {
    onView(resource);
    const back = location.pathname === "/hub" ? location.pathname + location.search : new URLSearchParams(location.search).get("back") || "/hub";
    navigate(`/hub/resource/${resource.id}?back=${encodeURIComponent(back)}`);
  };
  if (isGuide && !GUIDE_VISIBLE && !isPurchased) return null;
  // A missing or loading catalogue price must never expose a free file action.
  const isPaid = isGuide || (price != null && price > 0);
  const localLabel = price != null && price > 0 ? localPrice(price, currency).label : null;
  const priceLabel = isGuide ? (waitingListPriceLabel(price, currency) && localLabel) ?? "Audio guide" : localLabel;
  const isUnlocked = !isPaid || isPurchased;
  const share = (!isGuide || GUIDE_VISIBLE) && (
    <SharePopover resourceId={resource.id} resourceTitle={resource.title} userId={userId} />
  );

  const actions = isGuide ? (
    <Button asChild className="min-h-11 flex-1 bg-deep-purple text-white hover:bg-deep-purple/90">
      <Link to={isPurchased ? LISTEN_PATH : GUIDE_PATH} onClick={() => onView(resource)}>
        <Headphones className="h-4 w-4 mr-2" aria-hidden="true" />
        {isPurchased ? "Continue listening" : import.meta.env.VITE_WAITING_LIST_SAMPLE_URL ? "Hear a sample" : "Explore the audio guide"}
      </Link>
    </Button>
  ) : (
    <>
      <Button
        variant="outline"
        size="sm"
        className="flex-1 border-thistle hover:bg-thistle/30 hover:border-hub-lavender transition-all"
        onClick={viewResource}
      >
        <Eye className="h-4 w-4 mr-1.5" /> Preview
      </Button>
      <Button
        size="sm"
        className="flex-1 bg-midnight text-midnight-foreground hover:bg-midnight/90"
        onClick={() => isUnlocked ? onDownload(resource) : onUnlock?.(resource)}
      >
        {isUnlocked
          ? <><Download className="h-4 w-4 mr-1.5" /> Download</>
          : <><Lock className="h-4 w-4 mr-1.5" /> Unlock</>}
      </Button>
    </>
  );
  
  // Shorten "Developmental Language Disorder" to "DLD" for display
  const displayTitle = resource.title.replace(/Developmental Language Disorder/g, "DLD");

  // Show max 2 audience tags
  const audienceTags = (resource.roles ?? [])
    .filter((r) => audienceLabels[r])
    .slice(0, 2)
    .map((r) => audienceLabels[r]);

  if (viewMode === "list") {
    return (
      <div className="bg-card rounded-xl border border-thistle/60 p-4 premium-card flex items-center gap-4">
        <div className="h-16 w-16 rounded-lg bg-thistle/40 flex items-center justify-center flex-shrink-0">
          <Icon className="h-7 w-7 text-hub-lavender" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-midnight truncate">{displayTitle}</h3>
            {!isPaid && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium flex-shrink-0">Free</span>
            )}
            {isPaid && !isPurchased && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-deep-purple/15 text-deep-purple font-semibold flex-shrink-0">
                {priceLabel}
              </span>
            )}
            {isPaid && isPurchased && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium flex-shrink-0">Purchased</span>
            )}
            {isNew && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-deep-purple text-white font-medium flex-shrink-0">New</span>
            )}
          </div>
          <p className="text-sm text-stone-ui line-clamp-1">{resource.description}</p>
        </div>
        <div className="flex gap-2 flex-shrink-0 items-center">
          {onToggleSave && (
            <button onClick={() => onToggleSave(resource)} className="p-1.5 rounded-full hover:bg-thistle/40 transition-colors" aria-label="Save">
              <Heart className={`h-4 w-4 ${isSaved ? "fill-coral text-coral" : "text-stone-ui"}`} />
            </button>
          )}
          {share}
          {actions}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-thistle/60 premium-card flex flex-col h-full">
      {/* Thumbnail */}
      <div className="aspect-video rounded-t-xl bg-thistle/30 flex items-center justify-center relative overflow-hidden">
        {isGuide ? (
          <img src={listening} alt="" className="w-full h-full object-contain bg-[#fdf8f0] p-3 mix-blend-multiply" loading="lazy" />
        ) : resource.thumbnail_url ? (
          <img src={resourcePreviewUrl(resource.thumbnail_url)} alt={resource.title} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <Icon className="h-12 w-12 text-hub-lavender/60" />
        )}
        {/* Save heart */}
        {onToggleSave && (
          <button
            onClick={(e) => { e.stopPropagation(); onToggleSave(resource); }}
            className="absolute top-3 left-3 p-1.5 rounded-full bg-white/80 hover:bg-white transition-all shadow-sm z-10"
            aria-label={isSaved ? "Unsave" : "Save"}
          >
            <Heart className={`h-3.5 w-3.5 ${isSaved ? "fill-coral text-coral" : "text-midnight/40"}`} />
          </button>
        )}
        {/* Share */}
        <div className="absolute bottom-3 right-3 z-10">
          {share}
        </div>
        {/* Price / Free badge */}
        {isPaid && !isPurchased ? (
          <span className="absolute top-3 right-3 text-xs px-2.5 py-1 rounded-full bg-deep-purple text-white font-semibold shadow-sm">
            {priceLabel}
          </span>
        ) : isPaid && isPurchased ? (
          <span className="absolute top-3 right-3 text-xs px-2.5 py-1 rounded-full bg-emerald-500 text-white font-medium">
            Purchased
          </span>
        ) : (
          <span className="absolute top-3 right-3 text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">
            Free
          </span>
        )}
        {isNew && (
          <span className="absolute top-10 left-3 text-xs px-2.5 py-1 rounded-full bg-deep-purple text-white font-medium">New</span>
        )}
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-1">
        <h3 className="font-semibold text-midnight mb-1.5 line-clamp-2 leading-snug min-h-[2.75rem]">{displayTitle}</h3>
        <p className="text-sm text-stone-ui mb-3 line-clamp-3 min-h-[3.75rem]">{resource.description}</p>

        {/* Audience Tags — max 2 */}
        <div className="flex flex-wrap gap-1.5 mb-4 mt-auto">
          {audienceTags.map((tag) => (
            <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-pale-yellow text-deep-purple font-medium">
              {tag}
            </span>
          ))}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          {actions}
        </div>
      </div>
    </div>
  );
};

export default ResourceCard;
