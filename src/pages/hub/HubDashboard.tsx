import { useState, useCallback, useEffect } from "react";
import { motion } from "motion/react";
import { useAuth } from "@/contexts/AuthContext";
import HubLayout from "@/components/hub/HubLayout";
import ResourceCard from "@/components/hub/ResourceCard";
import { RESOURCE_LANGUAGES, RESOURCE_TYPES, resourceTypeLabel } from "@/lib/resourceOrganization";
import PurchaseModal from "@/components/hub/PurchaseModal";
import ResourceRequestModal from "@/components/hub/ResourceRequestModal";
import { useResources, type SortOption, type Resource } from "@/hooks/useResources";
import { useProducts, usePurchases } from "@/hooks/usePurchases";
import { useSavedResources } from "@/hooks/useSavedResources";
import { useResourceViews } from "@/hooks/useResourceViews";
import { supabase } from "@/integrations/supabase/client";
import { secureDownload } from "@/lib/secureDownload";
import { GUIDE_VISIBLE, LISTEN_PATH, WAITING_LIST_ID } from "@/lib/waitingList";
import { Headphones, Search, Plus, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Link, useSearchParams } from "react-router-dom";
import { HubNewsletterPrompt } from "@/components/NewsletterPrompt";

const AUDIENCE_PILLS = [
  { label: "All", value: "" },
  { label: "Parents", value: "parent" },
  { label: "Educators", value: "educator" },
  { label: "Therapists", value: "slp" },
];

const HubDashboard = () => {
  const { profile, user, refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    resources,
    allResources,
    setFilterValues,
    loading,
    filters,
    sort,
    setSort,
    setSearch,
    setAudienceTab,
    clearFilters,
  } = useResources(profile?.role);

  const { priceMap } = useProducts();
  const { purchasedResourceIds, refetch: refetchPurchases } = usePurchases(user?.id);
  const ownsGuide = purchasedResourceIds.has(WAITING_LIST_ID);
  const filtered = resources.filter((r) => r.id !== WAITING_LIST_ID || GUIDE_VISIBLE || ownsGuide);
  const { savedIds, toggle: toggleSave } = useSavedResources(user?.id);
  const { viewedIds, markViewed } = useResourceViews(user?.id);

  const [purchaseResource, setPurchaseResource] = useState<Resource | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const showSavedOnly = searchParams.get("saved") === "1";
  const setShowSavedOnly = (value: boolean | ((previous: boolean) => boolean)) => setSearchParams((previous) => {
    const next = new URLSearchParams(previous);
    const enabled = typeof value === "function" ? value(previous.get("saved") === "1") : value;
    if (enabled) next.set("saved", "1"); else next.delete("saved");
    return next;
  }, { replace: true });

  // Handle purchase success URL param
  useEffect(() => {
    if (searchParams.get("purchase") === "success") {
      toast.success("Purchase complete! Your resource is now unlocked.");
      refetchPurchases();
    }
  }, [searchParams, refetchPurchases]);

  // Determine if returning user (welcome_dismissed = true means they've visited before)
  useEffect(() => {
    if (profile) {
      setIsReturning(profile.welcome_dismissed === true);
      // Mark as visited for next time
      if (profile.welcome_dismissed === false && user) {
        supabase.from("profiles").update({ welcome_dismissed: true }).eq("id", user.id).then(() => {
          refreshProfile();
        });
      }
    }
  }, [profile, user, refreshProfile]);

  const handleDownload = useCallback(async (resource: Resource) => {
    if (!user) return;
    markViewed(resource.id);
    // Fire-and-forget tracking
    supabase.from("user_downloads").insert({ user_id: user.id, resource_id: resource.id }).then(() => {});
    supabase.rpc("increment_download_count", { resource_id: resource.id }).then(() => {});
    await secureDownload(resource.id, resource);
  }, [user, markViewed]);

  const handleView = useCallback((resource: Resource) => {
    markViewed(resource.id);
  }, [markViewed]);

  const isResourceNew = useCallback((resource: Resource) => {
    if (!profile) return false;
    const resourceDate = new Date(resource.created_at).getTime();
    const accountDate = new Date(profile.created_at).getTime();
    if (resourceDate <= accountDate) return false;
    return !viewedIds.has(resource.id);
  }, [profile, viewedIds]);

  const handleUnlock = useCallback((resource: Resource) => {
    setPurchaseResource(resource);
  }, []);

  const handleToggleSave = useCallback((resource: Resource) => {
    toggleSave(resource.id);
  }, [toggleSave]);

  // Treat email-looking first names (e.g. "camesha.russell03") as missing —
  // these come from auto-provisioned profiles where we never captured a real name.
  const rawFirstName = profile?.first_name?.trim() || "";
  const looksLikeEmailHandle = /[@.]/.test(rawFirstName);
  const firstName = rawFirstName && !looksLikeEmailHandle ? rawFirstName : "there";
  const welcomeHeading = isReturning
    ? `Welcome back, ${firstName}!`
    : `Welcome, ${firstName}, to the DLD Resource Library`;

  return (
    <HubLayout activeAudience={filters.audienceTab} onAudienceChange={setAudienceTab}>
      {/* Welcome Header */}
      <div className="bg-midnight text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-xl sm:text-2xl font-bold mb-1">{welcomeHeading}</h1>
          <p className="text-sm sm:text-base text-white/80">
            Browse practical tools designed to support children with Developmental Language Disorder.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* A direct return stays above search and survives library filters. */}
        {ownsGuide && (
          <Link to={LISTEN_PATH} className="mb-6 flex max-w-2xl items-center gap-4 rounded-2xl bg-thistle/30 p-4 text-midnight hover:bg-thistle/50">
            <span className="rounded-full bg-deep-purple p-3 text-white"><Headphones aria-hidden="true" className="h-5 w-5" /></span>
            <span className="font-semibold">While You’re on a Waiting List
              <span className="block text-sm text-deep-purple underline underline-offset-4">Continue listening</span>
            </span>
          </Link>
        )}

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative max-w-2xl">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-ui" />
            <input
              type="text" value={filters.search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by topic, keyword, or audience…"
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-thistle bg-card text-sm placeholder:text-stone-ui focus:outline-none focus:ring-2 focus:ring-hub-lavender"
            />
          </div>
        </div>

        {/* Audience Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {AUDIENCE_PILLS.map((pill) => (
            <button
              key={pill.value}
              onClick={() => setAudienceTab(pill.value)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
                !showSavedOnly && filters.audienceTab === pill.value
                  ? "bg-midnight text-white border-midnight"
                  : "bg-card text-midnight border-thistle hover:border-hub-lavender hover:text-hub-lavender"
              }`}
            >
              {pill.label}
            </button>
          ))}

          {/* Divider */}
          <div className="w-px h-6 bg-thistle mx-1" />

          {/* Saved pill */}
          <button
            onClick={() => setShowSavedOnly((prev) => !prev)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all inline-flex items-center gap-1.5 ${
              showSavedOnly
                ? "bg-midnight text-white border-midnight"
                : "bg-card text-midnight border-thistle hover:border-hub-lavender hover:text-hub-lavender"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${showSavedOnly ? "fill-white" : ""}`} />
            Saved
            {savedIds.size > 0 && (
              <span className={`text-xs ml-0.5 ${showSavedOnly ? "text-white/70" : "text-stone-ui"}`}>
                ({savedIds.size})
              </span>
            )}
          </button>
        </div>

        {/* Subtext */}
        <p className="text-left text-sm text-stone-ui mt-2 mb-8">
          Supporting a child with DLD is a team effort. Many of these resources are useful across all roles.
        </p>

        <div className="flex flex-wrap gap-3 mb-6">
          <Select value={filters.languages[0] || "all"} onValueChange={(value) => setFilterValues("languages", value === "all" ? [] : [value])}>
            <SelectTrigger aria-label="Language" className="w-full sm:w-52 border-border"><SelectValue placeholder="Language" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Languages</SelectItem>
              {[...new Set([...RESOURCE_LANGUAGES, ...allResources.flatMap((resource) => resource.languages || [])])].map((language) => <SelectItem key={language} value={language}>{language}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filters.resourceTypes[0] || "all"} onValueChange={(value) => setFilterValues("resourceTypes", value === "all" ? [] : [value])}>
            <SelectTrigger aria-label="Resource type" className="w-full sm:w-56 border-border"><SelectValue placeholder="Resource type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Resource Types</SelectItem>
              {RESOURCE_TYPES.map((type) => <SelectItem key={type} value={type}>{resourceTypeLabel(type)}</SelectItem>)}
            </SelectContent>
          </Select>
          {(filters.languages.length > 0 || filters.resourceTypes.length > 0 || filters.search) && <Button variant="outline" onClick={clearFilters}>Clear Filters</Button>}
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
          <h2 className="text-xl font-bold text-midnight">
            Resource Library
            <span className="text-sm font-normal text-stone-ui ml-2">({filtered.length})</span>
          </h2>
          <Select value={sort || undefined} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="w-44 border-thistle"><SelectValue placeholder="Sort by" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="most_downloaded">Most Downloaded</SelectItem>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="a_z">A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Loading */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
          </div>
        )}

        {/* Empty – Saved filter active but nothing saved */}
        {!loading && showSavedOnly && filtered.filter((r) => savedIds.has(r.id)).length === 0 && (
          <div className="text-center py-20">
            <Heart className="h-10 w-10 mx-auto mb-4 text-stone-ui" />
            <p className="text-midnight font-semibold text-lg mb-1">No saved resources yet</p>
            <p className="text-stone-ui">Click the heart icon on any resource to save it here.</p>
          </div>
        )}

        {/* Empty – regular filters */}
        {!loading && !showSavedOnly && filtered.length === 0 && (
          <div className="text-center py-20">
            <p className="text-4xl mb-4">🔍</p>
            <p className="text-midnight font-semibold text-lg mb-1">No resources found</p>
            <p className="text-stone-ui mb-6">Try a different search term or filter.</p>
            <Button variant="outline" onClick={() => { clearFilters(); setSearch(""); }} className="border-thistle">Clear Filters</Button>
          </div>
        )}

        {/* Grid */}
        {!loading && (() => {
          const displayResources = showSavedOnly ? filtered.filter((r) => savedIds.has(r.id)) : filtered;
          if (displayResources.length === 0) return null;
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayResources.map((r, i) => (
                <motion.div key={r.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.05, 0.4), duration: 0.4 }}>
                  <ResourceCard
                    resource={r} onView={handleView} onDownload={handleDownload} onUnlock={handleUnlock}
                    price={priceMap[r.id]?.price} currency={priceMap[r.id]?.currency}
                    isPurchased={purchasedResourceIds.has(r.id)}
                    isSaved={savedIds.has(r.id)} onToggleSave={handleToggleSave} userId={user?.id}
                    isNew={isResourceNew(r)}
                  />
                </motion.div>
              ))}
            </div>
          );
        })()}
      </div>


      {/* Purchase Modal */}
      <PurchaseModal
        resource={purchaseResource}
        product={purchaseResource ? priceMap[purchaseResource.id] ?? null : null}
        open={!!purchaseResource}
        onClose={() => setPurchaseResource(null)}
        onPurchased={refetchPurchases}
        userId={user?.id}
      />

      {/* Resource Request Modal */}
      <ResourceRequestModal open={requestModalOpen} onClose={() => setRequestModalOpen(false)} userId={user?.id} />

      {/* Floating Request Button */}
      <button
        onClick={() => setRequestModalOpen(true)}
        className="fixed bottom-6 right-6 z-40 bg-deep-purple text-white rounded-full p-4 shadow-lg hover:bg-deep-purple/90 transition-all hover:scale-105"
        aria-label="Request a Resource"
      >
        <Plus className="h-5 w-5" />
      </button>
      <HubNewsletterPrompt userId={user?.id} />
    </HubLayout>
  );
};

export default HubDashboard;
