import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Saved = { sha256: string; pageCount: number | null; proof: string | null; confirmedAt: string | null; pausedAt: string | null; outdated: boolean };
type Option = { id: string; product: string; option: string; template: string | null; blocked: string | null; open: boolean; saved: Saved | null };
type Check = { sha256: string; matches: boolean; pageCount: number | null; problems: string[]; viewUrl: string | null };
const BUCKET = "merch-print-files";

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("merch-artwork", { body });
  if (!error) return data as T;
  const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
  throw new Error(details?.error || "That did not work. Please try again.");
}
const fingerprint = async (file: File) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join("");
const nameOf = (o: Option) => /default title/i.test(o.option) ? o.product : `${o.product}: ${o.option}`;
const stateOf = (o: Option) => o.open ? "Open on this site" : o.saved?.outdated ? "Needs new artwork" : o.saved?.pausedAt ? "Paused" : o.blocked ? "Not available yet" : "Needs artwork";

const OptionEditor = ({ option, onDone }: { option: Option; onDone: () => void }) => {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [proof, setProof] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const reset = () => { setCheck(null); setConfirmed(false); };
  const fail = (error: Error) => toast.error(error.message);

  const inspect = useMutation({
    mutationFn: async (chosen: File | null) => {
      let sha256 = option.saved?.sha256 ?? "";
      if (chosen) {
        sha256 = await fingerprint(chosen);
        const target = await call<{ stored: boolean; path?: string; token?: string }>({ action: "upload", variant_id: option.id, sha256, bytes: chosen.size, content_type: chosen.type });
        if (!target.stored) {
          const { error } = await supabase.storage.from(BUCKET).uploadToSignedUrl(target.path!, target.token!, chosen, { contentType: chosen.type });
          if (error) throw new Error("The file could not be uploaded. Please try again.");
        }
      }
      return { ...(await call<Omit<Check, "sha256">>({ action: "inspect", variant_id: option.id, sha256 })), sha256 };
    },
    onMutate: reset, onSuccess: setCheck, onError: fail,
  });
  const enable = useMutation({
    mutationFn: () => call({ action: "enable", variant_id: option.id, sha256: check!.sha256, proof_reference: proof.trim(), confirmed }),
    onSuccess: () => { toast.success("Artwork saved. This option is now paid for on this site."); reset(); setFile(null); setProof(""); if (input.current) input.current.value = ""; onDone(); }, onError: fail,
  });
  const pause = useMutation({ mutationFn: () => call({ action: "pause", variant_id: option.id }), onSuccess: () => { toast.success("Checkout on this site is paused for this option."); onDone(); }, onError: fail });
  const busy = inspect.isPending || enable.isPending || pause.isPending;

  return <div className="space-y-4 border-t border-border p-4">
    {option.saved && <p className="text-sm text-muted-foreground">Saved artwork: {option.saved.pageCount ? `${option.saved.pageCount} inner pages, ` : ""}proof {option.saved.proof}, confirmed {option.saved.confirmedAt ? new Date(option.saved.confirmedAt).toLocaleDateString() : "never"}.</p>}
    <div className="flex flex-wrap gap-3">
      {option.open && <Button type="button" variant="outline" className="min-h-[44px]" disabled={busy} onClick={() => pause.mutate()}>Pause checkout</Button>}
      {option.saved && !option.blocked && <Button type="button" variant="outline" className="min-h-[44px]" disabled={busy} onClick={() => { setFile(null); inspect.mutate(null); }}>Check saved artwork</Button>}
    </div>
    {option.blocked ? <p className="text-sm">{option.blocked}</p> : <>
      <p className="text-sm text-muted-foreground">{option.template}. One PDF up to 50 MB: the full cover spread, a blank page, 28 to 200 inner pages (an even number), then a blank page. Files are kept private and never replace an earlier one.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div><Label htmlFor={`file-${option.id}`}>{option.saved ? "Replacement PDF" : "Print PDF"}</Label>
          <Input ref={input} id={`file-${option.id}`} type="file" accept="application/pdf" className="mt-1.5 h-11" disabled={busy} onChange={(e) => { setFile(e.target.files?.[0] ?? null); reset(); }} /></div>
        <Button type="button" className="min-h-[44px]" disabled={!file || busy} onClick={() => inspect.mutate(file)}>{inspect.isPending ? "Checking…" : "Upload and check"}</Button>
      </div>
    </>}
    {check && <div role="status" className="space-y-3 rounded-lg bg-muted p-4 text-sm">
      {check.matches ? <p className="font-semibold">The file matches Gelato's template with {check.pageCount} inner pages.</p>
        : <><p className="font-semibold text-destructive">This file cannot be used.</p><ul className="list-disc pl-5">{check.problems.map((p) => <li key={p}>{p}</li>)}</ul></>}
      {check.viewUrl && <a href={check.viewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center font-medium text-primary underline">Open the file (link works for 5 minutes)</a>}
      {check.matches && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); enable.mutate(); }}>
        <div><Label htmlFor={`proof-${option.id}`}>Proof or test order reference</Label>
          <Input id={`proof-${option.id}`} value={proof} maxLength={200} required className="mt-1.5 h-11 bg-background" onChange={(e) => setProof(e.target.value)} /></div>
        <div className="flex items-start gap-3"><Checkbox id={`ok-${option.id}`} checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />
          <Label htmlFor={`ok-${option.id}`} className="leading-relaxed">I checked the printed proof or test. It is the right book, language and format, and the two endpapers are blank.</Label></div>
        <p>Saving opens real checkout for this option on this site.</p>
        <Button type="submit" className="min-h-[44px]" disabled={!confirmed || proof.trim().length < 3 || busy}>{enable.isPending ? "Saving…" : "Save artwork and open checkout"}</Button>
      </form>}
    </div>}
  </div>;
};

/** Staff tool: check print files against Gelato's template, then open or pause checkout on this site for each option. */
const MerchArtworkPanel = () => {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["gelato", "artwork"], queryFn: () => call<{ options: Option[] }>({ action: "list" }).then((r) => r.options) });
  const done = () => { queryClient.invalidateQueries({ queryKey: ["gelato", "artwork"] }); queryClient.invalidateQueries({ queryKey: ["merch-products"] }); };

  return <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-labelledby="artwork-title">
    <h2 id="artwork-title" className="text-lg font-semibold">Print artwork</h2>
    <p className="text-sm text-muted-foreground">An option is paid for on this site only after its artwork is checked here. Until then it keeps using the earlier shop checkout.</p>
    {list.isLoading ? <p>Loading options…</p> : list.error ? <p role="alert" className="text-destructive">{list.error.message}</p>
      : <ul className="divide-y divide-border rounded-lg border border-border">{list.data?.map((o) => <li key={o.id}>
        <button type="button" aria-expanded={selected === o.id} onClick={() => setSelected(selected === o.id ? null : o.id)} className="flex min-h-[44px] w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-left text-sm hover:bg-muted">
          <span className="font-medium">{nameOf(o)}</span><span className="rounded-full bg-muted px-2 py-1 text-xs">{stateOf(o)}</span>
        </button>
        {selected === o.id && <OptionEditor option={o} onDone={done} />}
      </li>)}</ul>}
  </section>;
};

export default MerchArtworkPanel;
