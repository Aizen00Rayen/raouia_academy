import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api } from "@/admin/api";
import type { LeadDetail } from "./types";

const field = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const SOURCES = ["instagram", "tiktok", "facebook", "whatsapp", "salon", "other"];

const NewLeadDialog = ({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: number) => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [l, setL] = useState({ full_name: "", phone: "", wilaya: "", utm_source: "instagram", message: "" });
  const create = useMutation({
    mutationFn: () => api<LeadDetail>("/api/crm/leads/", "POST", { json: l }),
    onSuccess: (lead) => { qc.invalidateQueries({ queryKey: ["crm"] }); onOpenChange(false); setL({ full_name: "", phone: "", wilaya: "", utm_source: "instagram", message: "" }); onCreated(lead.id); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("crm.error"), description: e.message }),
  });
  const set = (k: keyof typeof l) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setL({ ...l, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("crm.newLead.title")}</DialogTitle>
          <DialogDescription>{t("crm.newLead.help")}</DialogDescription>
        </DialogHeader>
        <form id="new-lead" className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <label className="col-span-2 text-sm font-medium">{t("crm.fields.name")}<input className={cn(field, "mt-1")} value={l.full_name} onChange={set("full_name")} required dir="auto" /></label>
          <label className="text-sm font-medium">{t("crm.fields.phone")}<input className={cn(field, "mt-1")} value={l.phone} onChange={set("phone")} required inputMode="tel" placeholder="06…" dir="ltr" /></label>
          <label className="text-sm font-medium">{t("crm.fields.wilaya")}<input className={cn(field, "mt-1")} value={l.wilaya} onChange={set("wilaya")} dir="auto" /></label>
          <label className="col-span-2 text-sm font-medium">{t("crm.fields.source")}
            <select className={cn(field, "mt-1")} value={l.utm_source} onChange={set("utm_source")}>
              {SOURCES.map((s) => <option key={s} value={s}>{t(`crm.newLead.sources.${s}`)}</option>)}
            </select>
          </label>
          <label className="col-span-2 text-sm font-medium">{t("crm.fields.message")}<textarea rows={2} className={cn(field, "mt-1")} value={l.message} onChange={set("message")} dir="auto" /></label>
        </form>
        <DialogFooter><Button type="submit" form="new-lead" className="rounded-full" disabled={create.isPending}>{t("crm.newLead.create")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default NewLeadDialog;
