import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";

const AdminWaitlistGuide = () => {
  const { user } = useAuth();
  const [html, setHtml] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setHtml(""); setFailed(false);
    supabase.functions.invoke("get-admin-guide", { body: {} }).then(({ data, error }) => {
      if (cancelled) return;
      if (error || typeof data?.html !== "string") setFailed(true);
      else setHtml(data.html);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [user?.id, attempt]);

  return <AdminLayout>
    {failed ? <div className="text-center py-12"><p className="text-muted-foreground mb-4">Guide could not be loaded.</p><Button onClick={() => setAttempt(n => n + 1)}>Try again</Button></div> :
      !html ? <p className="text-muted-foreground">Loading...</p> :
      <div onClick={event => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("[data-guide-print]")) window.print();
        const section = target.closest("[data-guide-section]")?.getAttribute("data-guide-section");
        if (section) document.getElementById(section)?.scrollIntoView({ behavior: "smooth" });
        if (target.closest("[data-guide-sidebar]")) {
          const aside = target.closest("aside");
          const nav = aside?.querySelector("nav");
          if (nav) { nav.hidden = !nav.hidden; aside?.classList.toggle("w-64"); aside?.classList.toggle("w-16"); }
        }
      }} dangerouslySetInnerHTML={{ __html: html }} />}
  </AdminLayout>;
};
export default AdminWaitlistGuide;
