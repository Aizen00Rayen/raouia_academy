import { useTranslation } from "react-i18next";
import { BadgeCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Empty, Panel, useFormat } from "@/admin/ui";
import { STATUS_TONE, type Lead } from "./types";

const LeadsTable = ({ leads, showOwner, onOpen }: { leads: Lead[]; showOwner: boolean; onOpen: (l: Lead) => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  if (leads.length === 0) return <Panel><Empty icon={<Users className="h-6 w-6" />} title={t("crm.list.empty")} text={t("crm.list.emptyText")} /></Panel>;
  return (
    <Panel flush>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted-foreground">
              {["name", "phone", "wilaya", "status", ...(showOwner ? ["owner"] : []), "source", "date"].map((c) => (
                <th key={c} className="px-4 sm:px-6 py-3 text-start font-normal whitespace-nowrap">{t(`crm.list.col.${c}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id} onClick={() => onOpen(l)} className="border-t border-[#F0E4DF] cursor-pointer hover:bg-[#FBF7F5]">
                <td className="px-4 sm:px-6 py-3">
                  <button type="button" className="font-medium text-start hover:underline underline-offset-4" onClick={(e) => { e.stopPropagation(); onOpen(l); }} dir="auto">{l.full_name}</button>
                  {l.paid && <BadgeCheck className="inline h-4 w-4 ms-1 text-[#C9A46A]" aria-label={t("crm.paid")} />}
                </td>
                <td className="px-4 sm:px-6 py-3 tabular-nums whitespace-nowrap" dir="ltr">{l.phone}</td>
                <td className="px-4 sm:px-6 py-3">{l.wilaya || "—"}</td>
                <td className="px-4 sm:px-6 py-3"><span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap", STATUS_TONE[l.status].pill)}>{t(`crm.status.${l.status}`)}</span></td>
                {showOwner && <td className="px-4 sm:px-6 py-3 whitespace-nowrap">{l.assigned_to?.name ?? <span className="text-[#7A5517]">{t("crm.pool")}</span>}</td>}
                <td className="px-4 sm:px-6 py-3 text-muted-foreground">{l.utm_source || t(`crm.source.${l.source}`)}</td>
                <td className="px-4 sm:px-6 py-3 text-muted-foreground whitespace-nowrap">{f.dateTime(l.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
};

export default LeadsTable;
