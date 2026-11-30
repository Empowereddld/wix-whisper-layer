import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import HubLayout from "@/components/hub/HubLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Lock, ArrowLeft, Check, Copy, ChevronDown, ChevronUp, Search } from "lucide-react";

// ─── Resource ID for purchase gating ──────────────────────────────────────────
const IEP_RESOURCE_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
const PREVIEW_LIMIT = 4; // show first N goals unlocked for non-purchasers

// ─── Category config ──────────────────────────────────────────────────────────
const CAT_CONFIG: Record<string, { bg: string; border: string; text: string; numBg: string }> = {
  Vocabulary:           { bg: "bg-[#F0EAF9]", border: "border-[#C4A8E8]", text: "text-[#3C1878]", numBg: "bg-[#3C1878]" },
  Grammar:              { bg: "bg-[#E6F5F4]", border: "border-[#9DDDD6]", text: "text-[#1A5C5C]", numBg: "bg-[#1A5C5C]" },
  Narrative:            { bg: "bg-[#F8EEF8]", border: "border-[#D8A8D8]", text: "text-[#6B2D6B]", numBg: "bg-[#6B2D6B]" },
  Reading:              { bg: "bg-[#E8F0FA]", border: "border-[#A8C4E8]", text: "text-[#1A3A5C]", numBg: "bg-[#1A3A5C]" },
  Writing:              { bg: "bg-[#FAF0E6]", border: "border-[#E8C8A0]", text: "text-[#5C3A1A]", numBg: "bg-[#5C3A1A]" },
  "Executive Function": { bg: "bg-muted",     border: "border-border",    text: "text-foreground", numBg: "bg-foreground" },
};

const CAT_LABELS: Record<string, string> = {
  Vocabulary: "Vocabulary",
  Grammar: "Grammar and Sentence Structure",
  Narrative: "Narrative Language",
  Reading: "Reading Comprehension",
  Writing: "Writing",
  "Executive Function": "Executive Function",
};

const FIELD_LABELS: Record<string, string> = {
  date: "Target date", name: "Student name", prompts: "# prompts", sessions: "# sessions",
  measure: "Measured by", correct: "# correct", total: "# total", instances: "# instances",
  wordCount: "# words", features: "# features", material: "Material type", activity: "Activity",
  storyElements: "# story elements", details: "# details", expansionType: "Expansion type",
  strategy: "Strategy", topic: "Topic/skill", rating: "Rating descriptor",
  solutions: "# solutions", redirections: "# redirections", time: "Time limit",
};

interface Goal {
  id: number; cat: string; sub: string | null; preview: string;
  tpl: string; fields: string[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function buildGoalText(goal: Goal, values: Record<string, string>) {
  let t = goal.tpl;
  goal.fields.forEach((f) => {
    t = t.split(`{${f}}`).join(values[f] || `[${f}]`);
  });
  return t;
}

function buildGoalParts(goal: Goal, values: Record<string, string>) {
  const parts: React.ReactNode[] = [];
  let remaining = goal.tpl;
  let key = 0;
  goal.fields.forEach((f) => {
    const ph = `{${f}}`;
    const idx = remaining.indexOf(ph);
    if (idx === -1) return;
    if (idx > 0) parts.push(<span key={key++}>{remaining.slice(0, idx)}</span>);
    const filled = values[f] || "";
    if (filled) {
      parts.push(<span key={key++}>{filled}</span>);
    } else {
      parts.push(<strong key={key++} className="font-bold text-deep-purple">[{f}]</strong>);
    }
    remaining = remaining.slice(idx + ph.length);
  });
  if (remaining) parts.push(<span key={key++}>{remaining}</span>);
  return parts;
}

// ─── GoalCard ─────────────────────────────────────────────────────────────────
function GoalCard({ goal, isOpen, onToggle, fieldValues, onFieldChange, locked }: {
  goal: Goal; isOpen: boolean; onToggle: () => void;
  fieldValues: Record<string, string>; onFieldChange: (f: string, v: string) => void;
  locked: boolean;
}) {
  const cfg = CAT_CONFIG[goal.cat];
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(buildGoalText(goal, fieldValues)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={`bg-card border border-border rounded-xl mb-2 overflow-hidden ${locked ? "opacity-50 pointer-events-none select-none" : ""}`}>
      {/* Header */}
      <button
        onClick={locked ? undefined : onToggle}
        className="flex items-center gap-2.5 w-full px-3.5 py-2.5 text-left bg-muted/50 hover:bg-muted transition-colors"
      >
        <div className={`w-6 h-6 rounded-full ${cfg.numBg} flex items-center justify-center flex-shrink-0`}>
          <span className="text-[10px] font-semibold text-white">{goal.id}</span>
        </div>
        <span className="text-sm text-foreground flex-1 truncate">{goal.preview}</span>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text} border ${cfg.border} flex-shrink-0`}>
          {goal.cat === "Grammar" ? "Grammar" : goal.cat === "Reading" ? "Reading" : goal.cat === "Narrative" ? "Narrative" : goal.cat}
        </span>
        {locked ? (
          <Lock className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
        ) : isOpen ? (
          <ChevronUp className="h-3.5 w-3.5 text-deep-purple flex-shrink-0" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-deep-purple flex-shrink-0" />
        )}
      </button>

      {/* Expanded body */}
      {isOpen && !locked && (
        <div className="px-3.5 py-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-3">
            {goal.fields.map((f) => (
              <div key={f}>
                <label className="block text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                  {FIELD_LABELS[f] || f}
                </label>
                <Input
                  placeholder={FIELD_LABELS[f] || f}
                  value={fieldValues[f] || ""}
                  onChange={(e) => onFieldChange(f, e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
            ))}
          </div>

          {/* Live preview */}
          <div className="bg-thistle/20 border border-thistle/40 rounded-lg p-3 text-sm leading-relaxed text-deep-purple mb-3">
            {buildGoalParts(goal, fieldValues)}
          </div>

          {/* Copy button */}
          <Button
            size="sm"
            onClick={handleCopy}
            className={`${copied ? "bg-emerald-600 hover:bg-emerald-700" : "bg-deep-purple hover:bg-deep-purple/90"} text-white`}
          >
            {copied ? <><Check className="h-3.5 w-3.5 mr-1" /> Copied!</> : <><Copy className="h-3.5 w-3.5 mr-1" /> Copy goal</>}
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
const IEPGoalBuilder = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setGoals([]); setHasPurchased(false); setLoading(true); setFailed(false);
    supabase.functions.invoke("get-goal-templates", { body: {} }).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !Array.isArray(data?.goals)) setFailed(true);
      else { setGoals(data.goals); setHasPurchased(data.hasPurchased === true); }
      setLoading(false);
    }).catch(() => { if (!cancelled) { setFailed(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [user?.id, attempt]);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [openCards, setOpenCards] = useState<Record<number, boolean>>({});
  const [allFieldValues, setAllFieldValues] = useState<Record<number, Record<string, string>>>({});

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return goals.filter((g) => {
      const matchQ = !q || g.preview.toLowerCase().includes(q) || g.cat.toLowerCase().includes(q) || (g.sub && g.sub.toLowerCase().includes(q));
      const matchC = !catFilter || g.cat === catFilter;
      return matchQ && matchC;
    });
  }, [search, catFilter, goals]);

  const grouped = useMemo(() => {
    const result: Array<{ type: "cat"; cat: string } | { type: "sub"; label: string } | { type: "goal"; goal: Goal; index: number }> = [];
    let lastCat: string | null = null;
    let lastSub: string | null = null;
    let idx = 0;
    filtered.forEach((g) => {
      if (g.cat !== lastCat) { result.push({ type: "cat", cat: g.cat }); lastCat = g.cat; lastSub = null; }
      if (g.sub && g.sub !== lastSub) { result.push({ type: "sub", label: g.sub }); lastSub = g.sub; }
      result.push({ type: "goal", goal: g, index: idx++ });
    });
    return result;
  }, [filtered]);

  if (loading) {
    return <HubLayout><div className="max-w-4xl mx-auto px-4 py-12 text-center text-muted-foreground">Loading...</div></HubLayout>;
  }

  if (failed) return <HubLayout><div className="max-w-4xl mx-auto px-4 py-12 text-center">
    <p className="text-muted-foreground mb-4">Goals could not be loaded.</p>
    <Button onClick={() => setAttempt(n => n + 1)}>Try again</Button>
  </div></HubLayout>;

  return (
    <HubLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Back */}
        <button onClick={() => navigate("/hub")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6 text-sm font-medium">
          <ArrowLeft className="h-4 w-4" /> Back to Resource Library
        </button>

        {/* Header */}
        <div className="bg-deep-purple rounded-xl p-5 mb-4">
          <h1 className="text-xl font-semibold text-white mb-1">Interactive IEP Goal Builder — DLD Edition</h1>
          <p className="text-sm text-thistle">Empowered DLD · 50 goals across 6 domains · Fill in the fields, copy your goal</p>
        </div>

        {/* Disclaimer */}
        <div className="bg-muted border border-thistle/40 rounded-lg px-3.5 py-2.5 text-xs text-muted-foreground mb-4">
          <strong>Note:</strong> These goals are to get you started. Please personalize them for your individual students.
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search goals..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">All domains</option>
            <option value="Vocabulary">Vocabulary</option>
            <option value="Grammar">Grammar &amp; Sentence Structure</option>
            <option value="Narrative">Narrative Language</option>
            <option value="Reading">Reading Comprehension</option>
            <option value="Writing">Writing</option>
            <option value="Executive Function">Executive Function</option>
          </select>
        </div>

        <p className="text-xs text-muted-foreground mb-3">Showing {filtered.length} of {goals.length} goals</p>

        {/* Unlock CTA for non-purchasers */}
        {!hasPurchased && (
          <div className="bg-thistle/20 border border-thistle/50 rounded-xl p-5 mb-6 text-center">
            <Lock className="h-8 w-8 text-deep-purple mx-auto mb-2" />
            <h2 className="text-lg font-semibold text-foreground mb-1">Preview Mode</h2>
            <p className="text-sm text-muted-foreground mb-3">
              You can preview the first {PREVIEW_LIMIT} goals. Unlock all 50 goals by purchasing the IEP Goal Builder Bundle.
            </p>
            <Button onClick={() => navigate(`/hub/resource/${IEP_RESOURCE_ID}`)} className="bg-deep-purple text-white hover:bg-deep-purple/90">
              <Lock className="h-4 w-4 mr-2" /> Unlock All Goals
            </Button>
          </div>
        )}

        {/* Goal list */}
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">No goals match your search.</div>
        ) : (
          grouped.map((item, idx) => {
            if (item.type === "cat") {
              return (
                <div key={`cat-${item.cat}-${idx}`} className="text-sm font-semibold text-foreground pt-4 pb-1.5 border-b border-border mb-2">
                  {CAT_LABELS[item.cat]}
                </div>
              );
            }
            if (item.type === "sub") {
              return (
                <div key={`sub-${item.label}-${idx}`} className="text-[11px] font-semibold text-deep-purple uppercase tracking-wider pt-2.5 pb-1.5 border-b border-thistle/40 mb-2">
                  {item.label}
                </div>
              );
            }
            const g = item.goal;
            const isLocked = !g.tpl;
            return (
              <GoalCard
                key={g.id}
                goal={g}
                isOpen={!!openCards[g.id]}
                onToggle={() => setOpenCards((prev) => ({ ...prev, [g.id]: !prev[g.id] }))}
                fieldValues={allFieldValues[g.id] || {}}
                onFieldChange={(field, value) => setAllFieldValues((prev) => ({ ...prev, [g.id]: { ...(prev[g.id] || {}), [field]: value } }))}
                locked={isLocked}
              />
            );
          })
        )}
      </div>
    </HubLayout>
  );
};

export default IEPGoalBuilder;
