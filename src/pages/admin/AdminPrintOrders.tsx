import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Setup = { tokenConfigured: boolean; loginConfigured: boolean; regionConfigured: boolean; submissionEnabled: boolean; liveOrdersEnabled: boolean };
type Connection = { connection: "connected" | "credentials" | "not_configured" | "unavailable" | "rejected"; billingAddressReady: boolean; message: string | null };
type Address = { firstName: string; lastName: string; company?: string; line1: string; line2?: string; town: string; county: string; postcode: string; country: string; phoneNumber: string; emailAddress: string };
type Order = {
  id: string; product_label: string; mode: "test" | "live"; status: string; copies: number | null; universal_key: string | null;
  artwork: { name: string; url: string }[] | null; delivery_address: Address | null; provider_order_number: string | null;
  provider_status: string | null; provider_status_reason: string | null; provider_issues: { file: string; page: number | null; message: string }[] | null;
  tracking: { courier: string; number: string; url: string }[] | null; provider_checked_at: string | null; created_at: string;
};
type Preview = { ready: boolean; message?: string; paymentMethod?: string; billingAddress?: Address;
  specification?: { product: string; copies: number | null; components: { type: string; pages: number | null; binding: string | null; lamination: string | null }[] } };

class PrintError extends Error { fields?: Record<string, string>; outcome?: string; }

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("mixam-print", { body });
  if (error) {
    const failure = new PrintError("Unable to reach the print service. Please try again.");
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      if (details?.error) failure.message = details.error;
      failure.fields = details?.fields;
      if (details?.outcome === "failed" || details?.outcome === "needs_review") failure.outcome = details.outcome;
    }
    throw failure;
  }
  return data as T;
}

const STATUS: Record<string, { label: string; tone: string }> = {
  awaiting_setup: { label: "Waiting for setup", tone: "bg-muted text-muted-foreground" },
  queued: { label: "Queued", tone: "bg-muted text-muted-foreground" },
  awaiting_review: { label: "Awaiting your review", tone: "bg-primary/10 text-primary" },
  submitting: { label: "Sending to Mixam", tone: "bg-primary/10 text-primary" },
  submitted: { label: "Sent to Mixam", tone: "bg-primary text-primary-foreground" },
  needs_review: { label: "Unclear, check with Mixam", tone: "bg-destructive/10 text-destructive" },
  failed: { label: "Not accepted by Mixam", tone: "bg-destructive/10 text-destructive" },
  cancelled: { label: "Cancelled", tone: "bg-muted text-muted-foreground" },
};
const MIXAM_STATUS: Record<string, string> = {
  INIT: "Received by Mixam", PENDING: "Mixam is checking the print files", RIPE: "Ready to confirm", ONHOLD: "On hold at Mixam",
  LOCKED: "Being prepared", PROOF: "Proof ready to check in your Mixam account", CONFIRMED: "Confirmed", INPRODUCTION: "Printing",
  ACCEPTED: "Accepted by the printer", DISPATCHED: "Shipped", CLOSED: "Completed", CANCELED: "Cancelled at Mixam",
};
const words = (value: string) => value.toLowerCase().replace(/_/g, " ");

const EMPTY = { product_label: "", specification: "", copies: "1", cover_url: "", body_url: "", mode: "test",
  firstName: "", lastName: "", company: "", line1: "", line2: "", town: "", county: "", postcode: "", country: "CA", phoneNumber: "", emailAddress: "" };
const DELIVERY = ["firstName", "lastName", "company", "line1", "line2", "town", "county", "postcode", "country", "phoneNumber", "emailAddress"] as const;

function AddressLines({ address }: { address: Address }) {
  return <address className="not-italic text-sm leading-relaxed">
    {address.firstName} {address.lastName}<br />{address.company ? <>{address.company}<br /></> : null}
    {address.line1}<br />{address.line2 ? <>{address.line2}<br /></> : null}
    {address.town}, {address.county} {address.postcode}, {address.country}<br />{address.phoneNumber} · {address.emailAddress}
  </address>;
}

export default function AdminPrintOrders() {
  const client = useQueryClient();
  const setup = useQuery({ queryKey: ["mixam-print", "status"], queryFn: () => invoke<Setup>({ action: "status" }), retry: false });
  const connection = useQuery({ queryKey: ["mixam-print", "check"], queryFn: () => invoke<Connection>({ action: "check" }), retry: false });
  const orders = useQuery({ queryKey: ["mixam-print", "orders"], queryFn: () => invoke<{ orders: Order[] }>({ action: "orders" }), retry: false });
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const reviewing = orders.data?.orders.find(order => order.id === reviewId) || null;
  const preview = useQuery({ queryKey: ["mixam-print", "preview", reviewId], queryFn: () => invoke<Preview>({ action: "preview", id: reviewId }), enabled: Boolean(reviewId), retry: false, gcTime: 0 });
  const reload = () => client.invalidateQueries({ queryKey: ["mixam-print", "orders"] });

  const create = useMutation({
    mutationFn: () => invoke<{ id: string }>({ action: "create_draft", draft: {
      product_label: form.product_label, specification: form.specification, copies: Number(form.copies), cover_url: form.cover_url, body_url: form.body_url, mode: form.mode,
      delivery: Object.fromEntries(DELIVERY.map(key => [key, form[key]])),
    } }),
    onSuccess: async () => {
      window.__lovableEvents?.track?.("project.print_order_created", { mode: form.mode === "live" ? "live" : "test" });
      setFormOpen(false); setForm(EMPTY); setFields({}); await reload(); toast.success("Print order saved. Review it before sending it to Mixam."); },
    onError: (error: PrintError) => { setFields(error.fields || {}); toast.error(error.message); },
  });
  const send = useMutation({
    mutationFn: (id: string) => invoke<{ outcome: string }>({ action: "send", id, confirmed: true }),
    onSuccess: () => {
      window.__lovableEvents?.track?.("project.print_order_submitted", { mode: reviewing?.mode === "live" ? "live" : "test", outcome: "submitted" });
      toast.success("Order sent to Mixam.");
    },
    onError: (error: PrintError) => {
      // Counted only when Mixam was actually contacted; refusals before sending carry no outcome.
      if (error.outcome) window.__lovableEvents?.track?.("project.print_order_submitted", { mode: reviewing?.mode === "live" ? "live" : "test", outcome: error.outcome });
      toast.error(error.message);
    },
    onSettled: async () => { setReviewId(null); await reload(); },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => invoke({ action: "cancel", id }),
    onSuccess: () => toast.success("Print order cancelled. Nothing was sent to Mixam."),
    onError: (error: PrintError) => toast.error(error.message), onSettled: reload,
  });
  const refresh = useMutation({
    mutationFn: (id: string) => invoke<{ outcome: string; message?: string }>({ action: "refresh", id }),
    onSuccess: result => {
      if (["updated", "found", "waiting", "not_received"].includes(result.outcome)) window.__lovableEvents?.track?.("project.print_order_status_updated", { outcome: result.outcome });
      toast.success(result.message || (result.outcome === "not_received" ? "Mixam has no record of this order. You can review and send it again." : "Status updated from Mixam."));
    },
    onError: (error: PrintError) => toast.error(error.message), onSettled: reload,
  });

  const field = (key: keyof typeof EMPTY, label: string, options: { errorKey?: string; type?: string; hint?: string; required?: boolean } = {}) => {
    const errorKey = options.errorKey || key, id = `print-${key}`;
    return <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={options.type || "text"} value={form[key]} required={options.required !== false} aria-invalid={Boolean(fields[errorKey])}
        aria-describedby={fields[errorKey] ? `${id}-error` : undefined} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} />
      {options.hint ? <p className="text-xs text-muted-foreground">{options.hint}</p> : null}
      {fields[errorKey] ? <p id={`${id}-error`} className="text-xs text-destructive">{fields[errorKey]}</p> : null}
    </div>;
  };
  const connected = connection.data?.connection === "connected";

  return <AdminLayout><div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold text-foreground">Print Orders</h1>
        <p className="text-sm text-muted-foreground">Mixam printing for Dan &amp; Daria books. Every order is reviewed by an administrator before it is sent.</p></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={setup.isFetching || orders.isFetching || connection.isFetching} onClick={() => { void setup.refetch(); void connection.refetch(); void orders.refetch(); }}>Refresh</Button>
        <Button onClick={() => { setFields({}); setFormOpen(true); }}>New print order</Button>
      </div>
    </div>

    <section className="rounded-lg border border-border bg-background p-5 space-y-2" aria-label="Mixam setup">
      <h2 className="text-lg font-semibold">Mixam connection</h2>
      {setup.isLoading || connection.isLoading ? <p className="text-sm">Checking Mixam…</p> : setup.error || connection.error ? <p role="alert" className="text-sm text-destructive">{(setup.error || connection.error)?.message}</p> : <>
        <p className="text-sm">Connection: <strong>{connected ? "Connected" : "Not connected"}</strong></p>
        {!connected && connection.data?.message ? <p role="alert" className="text-sm text-destructive">{connection.data.message}</p> : null}
        {connected && !connection.data?.billingAddressReady ? <p role="alert" className="text-sm text-destructive">Your Mixam account has no complete default billing address yet. Add one in your Mixam account before sending orders.</p> : null}
        <p className="text-sm">Sign-in details: {setup.data?.loginConfigured ? "Account email and password saved" : setup.data?.tokenConfigured ? "One-hour token saved" : "Not saved"}</p>
        <p className="text-sm">Paid printing: {setup.data?.liveOrdersEnabled ? "On" : "Off. Only test orders can be sent, so nothing is printed or charged."}</p>
      </>}
      <p className="text-sm text-muted-foreground">Amazon book links, digital purchases and shop orders are unchanged.</p>
    </section>

    <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-label="Print order tracking">
      <h2 className="text-lg font-semibold">Orders</h2>
      {orders.isLoading ? <p>Loading print orders…</p> : orders.error ? <p role="alert" className="text-destructive">{orders.error.message}</p> : !orders.data?.orders.length ? <p className="text-sm text-muted-foreground">No print orders yet. Choose New print order to prepare one for review.</p> :
        <ul className="space-y-3">{orders.data.orders.map(order => {
          const status = STATUS[order.status] || { label: words(order.status), tone: "bg-muted text-muted-foreground" };
          const busy = send.isPending || cancel.isPending || refresh.isPending;
          return <li key={order.id} className="rounded-lg border border-border p-4 space-y-2" data-testid={`print-order-${order.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold">{order.product_label}</p>
                <p className="text-sm text-muted-foreground">{order.copies ? `${order.copies} ${order.copies === 1 ? "copy" : "copies"} · ` : ""}{order.mode === "live" ? "Paid order" : "Test order"} · Prepared {new Date(order.created_at).toLocaleDateString()}</p></div>
              <span className={`rounded-full px-3 py-1 text-xs font-medium ${status.tone}`}>{status.label}</span>
            </div>
            {order.provider_order_number ? <p className="text-sm">Mixam order number: {order.provider_order_number}</p> : null}
            {order.provider_status ? <p className="text-sm">Mixam status: <strong>{MIXAM_STATUS[order.provider_status] || words(order.provider_status)}</strong>{order.provider_checked_at ? ` (checked ${new Date(order.provider_checked_at).toLocaleString()})` : ""}</p> : null}
            {order.provider_status_reason ? <p className="text-sm text-muted-foreground">{order.provider_status_reason}</p> : null}
            {order.provider_issues?.length ? <div className="rounded-lg bg-destructive/5 p-3 text-sm"><p className="font-medium">Print file problems reported by Mixam</p>
              <ul className="list-disc pl-5">{order.provider_issues.map((issue, index) => <li key={index}>{issue.file}{issue.page ? `, page ${issue.page}` : ""}: {issue.message}</li>)}</ul></div> : null}
            {order.tracking?.length ? <ul className="text-sm">{order.tracking.map((shipment, index) => <li key={index}>Shipped with {shipment.courier || "courier"}{shipment.number ? `, tracking ${shipment.number}` : ""}{shipment.url ? <> · <a className="text-primary underline" href={shipment.url} target="_blank" rel="noopener noreferrer">Track shipment</a></> : null}</li>)}</ul> : null}
            <div className="flex flex-wrap gap-2 pt-1">
              {["awaiting_review", "failed"].includes(order.status) && order.delivery_address ? <>
                <Button size="sm" disabled={busy} onClick={() => {
                  window.__lovableEvents?.track?.("project.print_order_review_opened", { mode: order.mode === "live" ? "live" : "test", after_refusal: order.status === "failed" });
                  setConfirmed(false); setReviewId(order.id);
                }}>Review and send</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => cancel.mutate(order.id)}>Cancel order</Button></> : null}
              {order.status === "submitted" ? <Button size="sm" variant="outline" disabled={busy} onClick={() => refresh.mutate(order.id)}>Update status</Button> : null}
              {["needs_review", "submitting"].includes(order.status) ? <Button size="sm" variant="outline" disabled={busy} onClick={() => refresh.mutate(order.id)}>Check with Mixam</Button> : null}
            </div>
          </li>;
        })}</ul>}
    </section>

    <Dialog open={formOpen} onOpenChange={setFormOpen}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>New print order</DialogTitle>
          <DialogDescription>This saves the order for review. Nothing is sent to Mixam until you review and approve it.</DialogDescription></DialogHeader>
        <form className="space-y-4" noValidate onSubmit={event => { event.preventDefault(); create.mutate(); }}>
          {field("product_label", "Book title")}
          {field("specification", "Mixam specification key or quote link", { hint: "Set up the book in a quote on your Mixam account, then paste its link or key here. It looks like 100~1-bd{…}." })}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("copies", "Copies", { type: "number" })}
            {setup.data?.liveOrdersEnabled ? <div className="space-y-1"><Label htmlFor="print-mode">Order type</Label>
              <select id="print-mode" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.mode} onChange={event => setForm(current => ({ ...current, mode: event.target.value }))}>
                <option value="test">Test order (not printed or charged)</option><option value="live">Paid order</option></select></div> : null}
          </div>
          {field("cover_url", "Link to cover PDF", { type: "url", hint: "A secure https link Mixam can download." })}
          {field("body_url", "Link to inside pages PDF", { type: "url" })}
          <fieldset className="space-y-4"><legend className="font-semibold">Deliver to</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {field("firstName", "First name", { errorKey: "delivery.firstName" })}{field("lastName", "Last name", { errorKey: "delivery.lastName" })}
            </div>
            {field("company", "Company or school (optional)", { errorKey: "delivery.company", required: false })}
            {field("line1", "Address", { errorKey: "delivery.line1" })}
            {field("line2", "Apartment or unit (optional)", { errorKey: "delivery.line2", required: false })}
            <div className="grid gap-4 sm:grid-cols-2">
              {field("town", "Town or city", { errorKey: "delivery.town" })}{field("county", "Province or state", { errorKey: "delivery.county" })}
              {field("postcode", "Postal code", { errorKey: "delivery.postcode" })}{field("country", "Country code", { errorKey: "delivery.country", hint: "Two letters, such as CA or US." })}
              {field("phoneNumber", "Phone", { errorKey: "delivery.phoneNumber", type: "tel", hint: "Include the country code, such as +1." })}{field("emailAddress", "Email", { errorKey: "delivery.emailAddress", type: "email" })}
            </div>
          </fieldset>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Close</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending ? "Saving…" : "Save for review"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={Boolean(reviewing)} onOpenChange={open => { if (!open && !send.isPending) setReviewId(null); }}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Review before sending to Mixam</DialogTitle>
          <DialogDescription>{reviewing?.mode === "live" ? "This is a paid order. Mixam will charge your account and print it." : "This is a test order. Mixam checks the files but does not print or charge."}</DialogDescription></DialogHeader>
        {reviewing ? <div className="space-y-4 text-sm">
          <div><p className="font-semibold">{reviewing.product_label}</p><p>{reviewing.copies} {reviewing.copies === 1 ? "copy" : "copies"}</p>
            <p className="break-all text-muted-foreground">Specification: {reviewing.universal_key}</p></div>
          <div><p className="font-semibold">Print files</p><ul>{reviewing.artwork?.map(file => <li key={file.name} className="break-all">{file.name === "cover.pdf" ? "Cover" : "Inside pages"}: <a className="text-primary underline" href={file.url} target="_blank" rel="noopener noreferrer">{file.url}</a></li>)}</ul></div>
          <div><p className="font-semibold">Deliver to</p>{reviewing.delivery_address ? <AddressLines address={reviewing.delivery_address} /> : null}</div>
          <div className="rounded-lg bg-primary/5 p-3 space-y-2" aria-live="polite">
            <p className="font-semibold">What Mixam will receive</p>
            {preview.isFetching ? <p>Checking this order with Mixam…</p> : preview.error ? <p role="alert" className="text-destructive">{preview.error.message}</p> : !preview.data?.ready ? <p role="alert" className="text-destructive">{preview.data?.message}</p> : <>
              <p>Product: {words(preview.data.specification?.product || "")}{preview.data.specification?.components.map(part => ` · ${words(part.type)}${part.pages ? ` ${part.pages} pages` : ""}${part.binding ? `, ${words(part.binding)} binding` : ""}${part.lamination && part.lamination !== "NONE" ? `, ${words(part.lamination)} lamination` : ""}`).join("")}</p>
              <p>Payment: {preview.data.paymentMethod === "TEST_ORDER" ? "None (test order)" : preview.data.paymentMethod === "CARD_ON_FILE" ? "Card saved at Mixam" : "Mixam credit account"}</p>
              {preview.data.billingAddress ? <div><p className="font-medium">Billing address from your Mixam account</p><AddressLines address={preview.data.billingAddress} /></div> : null}
            </>}
          </div>
          <div className="flex items-start gap-2">
            <Checkbox id="print-confirm" checked={confirmed} onCheckedChange={value => setConfirmed(value === true)} />
            <Label htmlFor="print-confirm" className="leading-snug">I have checked the book, the print files, the number of copies and the delivery address.</Label>
          </div>
        </div> : null}
        <DialogFooter><Button variant="outline" disabled={send.isPending} onClick={() => setReviewId(null)}>Not yet</Button>
          <Button disabled={!confirmed || !preview.data?.ready || preview.isFetching || send.isPending} onClick={() => reviewing && send.mutate(reviewing.id)}>{send.isPending ? "Sending…" : "Send to Mixam"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div></AdminLayout>;
}
