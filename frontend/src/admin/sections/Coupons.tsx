import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgePercent, Copy, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api, useApi } from "../api";
import { Empty, SectionHeader, Skeleton, useFormat } from "../ui";

interface Coupon {
  id: number; code: string; description: string; discount_percent: number; valid_from: string; valid_until: string;
  max_uses: number; used_count: number; is_active: boolean; is_expired: boolean; uses_left: number | null;
}
const field = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const NewCoupon = ({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [c, setC] = useState({ code: "", description: "", discount: "10", from: today(), until: inDays(30), maxUses: "0" });
  const create = useMutation({
    mutationFn: () => api("/api/payment/coupons/", "POST", { json: {
      code: c.code.trim().toUpperCase(), description: c.description.trim(), discount_percent: Number(c.discount),
      scope: "all", valid_from: `${c.from}T00:00:00`, valid_until: `${c.until}T23:59:59`, max_uses: Number(c.maxUses || 0), is_active: true,
    } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "coupons"] }); toast({ title: t("admin.coupons.created", { code: c.code.toUpperCase() }) }); onOpenChange(false);
      setC({ code: "", description: "", discount: "10", from: today(), until: inDays(30), maxUses: "0" }); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message }),
  });
  const set = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("admin.coupons.newTitle")}</DialogTitle></DialogHeader>
        <form id="coupon" className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <div className="col-span-2">
            <label className="text-sm font-medium" htmlFor="cp-code">{t("admin.coupons.code")}</label>
            <input id="cp-code" className={cn(field, "mt-1.5 font-mono uppercase tracking-wider")} value={c.code} onChange={set("code")} required maxLength={50} placeholder="MARIEE20" dir="ltr" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="cp-disc">{t("admin.coupons.discount")}</label>
            <input id="cp-disc" type="number" min={1} max={100} className={cn(field, "mt-1.5")} value={c.discount} onChange={set("discount")} required dir="ltr" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="cp-max">{t("admin.coupons.maxUses")}</label>
            <input id="cp-max" type="number" min={0} className={cn(field, "mt-1.5")} value={c.maxUses} onChange={set("maxUses")} dir="ltr" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="cp-from">{t("admin.coupons.from")}</label>
            <input id="cp-from" type="date" className={cn(field, "mt-1.5")} value={c.from} onChange={set("from")} required />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="cp-until">{t("admin.coupons.until")}</label>
            <input id="cp-until" type="date" className={cn(field, "mt-1.5")} value={c.until} onChange={set("until")} required />
          </div>
          <div className="col-span-2">
            <label className="text-sm font-medium" htmlFor="cp-desc">{t("admin.coupons.note")}</label>
            <input id="cp-desc" className={cn(field, "mt-1.5")} value={c.description} onChange={set("description")} maxLength={255} placeholder={t("admin.coupons.notePlaceholder")} dir="auto" />
          </div>
          <p className="col-span-2 text-xs text-muted-foreground">{t("admin.coupons.maxUsesHint")}</p>
        </form>
        <DialogFooter><Button type="submit" form="coupon" className="rounded-full" disabled={create.isPending}>{t("admin.coupons.create")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Coupons = () => {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const { data, isLoading } = useApi<Coupon[]>(["admin", "coupons"], "/api/payment/coupons/");
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "coupons"] });
  const fail = (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message });
  const toggle = useMutation({ mutationFn: (c: Coupon) => api(`/api/payment/coupons/${c.id}/`, "PATCH", { json: { is_active: !c.is_active } }), onSuccess: refresh, onError: fail });
  const remove = useMutation({ mutationFn: (c: Coupon) => api(`/api/payment/coupons/${c.id}/`, "DELETE"), onSuccess: () => { refresh(); toast({ title: t("admin.coupons.deleted") }); }, onError: fail });

  return (
    <div>
      <SectionHeader title={t("admin.coupons.title")} help={t("admin.coupons.help")}
        actions={<Button onClick={() => setCreating(true)} className="rounded-full gap-2"><Plus className="h-4 w-4" />{t("admin.coupons.new")}</Button>} />
      {isLoading ? <Skeleton className="h-40" /> : !data?.length ? (
        <div className="rounded-[1.25rem] bg-card ring-1 ring-[#E7D9D3]">
          <Empty icon={<BadgePercent className="h-6 w-6" />} title={t("admin.coupons.emptyTitle")} text={t("admin.coupons.emptyText")}
            action={<Button onClick={() => setCreating(true)} className="rounded-full">{t("admin.coupons.new")}</Button>} />
        </div>
      ) : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.map((c) => {
            const live = c.is_active && !c.is_expired;
            return (
              <li key={c.id} className={cn("relative rounded-[1.25rem] bg-card ring-1 ring-[#E7D9D3] p-5 overflow-hidden", !live && "opacity-70")}>
                {/* ticket notch */}
                <span aria-hidden="true" className="absolute top-1/2 -start-3 h-6 w-6 -translate-y-1/2 rounded-full bg-[#F7F1EE] ring-1 ring-[#E7D9D3]" />
                <span aria-hidden="true" className="absolute top-1/2 -end-3 h-6 w-6 -translate-y-1/2 rounded-full bg-[#F7F1EE] ring-1 ring-[#E7D9D3]" />
                <div className="flex items-start justify-between gap-3">
                  <button type="button" onClick={() => { navigator.clipboard?.writeText(c.code); toast({ title: t("admin.coupons.copied") }); }}
                    className="inline-flex items-center gap-2 font-mono text-lg tracking-wider text-primary" dir="ltr" title={t("admin.coupons.copy")}>
                    {c.code}<Copy className="h-3.5 w-3.5 opacity-60" />
                  </button>
                  <span className="font-display text-3xl text-[#B4786C]" dir="ltr">-{c.discount_percent}%</span>
                </div>
                {c.description && <p className="mt-1 text-sm text-muted-foreground" dir="auto">{c.description}</p>}
                <div className="mt-4 border-t border-dashed border-[#E7D9D3] pt-3 text-sm text-muted-foreground space-y-1">
                  <p>{t("admin.coupons.validity", { from: f.date(c.valid_from), until: f.date(c.valid_until) })}</p>
                  <p>{c.max_uses ? t("admin.coupons.usesOf", { used: c.used_count, max: c.max_uses }) : t("admin.coupons.usesUnlimited", { used: c.used_count })}</p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className={cn("text-sm", live ? "text-[#2F5D3A]" : "text-muted-foreground")}>
                    {c.is_expired ? t("admin.coupons.expired") : c.is_active ? t("admin.coupons.active") : t("admin.coupons.paused")}
                  </span>
                  <div className="flex gap-1">
                    {!c.is_expired && (
                      <Button size="sm" variant="ghost" className="rounded-full" onClick={() => toggle.mutate(c)}>{c.is_active ? t("admin.coupons.pause") : t("admin.coupons.resume")}</Button>
                    )}
                    <Button size="icon" variant="ghost" className="rounded-full h-9 w-9 text-muted-foreground hover:text-destructive" aria-label={t("admin.coupons.delete")}
                      onClick={() => window.confirm(t("admin.coupons.confirmDelete", { code: c.code })) && remove.mutate(c)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <NewCoupon open={creating} onOpenChange={setCreating} />
    </div>
  );
};

export default Coupons;
