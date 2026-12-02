import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, useApi } from "@/admin/api";
import type { CrmSettings, Lead, LeadDetail, Me, Member, Stats } from "./types";

export const crmKeys = {
  all: ["crm"] as const,
  leads: (qs: string) => ["crm", "leads", qs] as const,
  lead: (id: number) => ["crm", "lead", id] as const,
};

export const useMe = () => useApi<Me>(["crm", "me"], "/api/crm/me/", { refetchInterval: 30_000 });
export const useLeads = (qs = "") => useApi<Lead[]>(crmKeys.leads(qs), `/api/crm/leads/${qs ? `?${qs}` : ""}`, { refetchInterval: 20_000 });
export const useLead = (id: number | null) =>
  useApi<LeadDetail>(crmKeys.lead(id ?? 0), `/api/crm/leads/${id}/`, { enabled: id !== null });
export const useStats = (qs: string) => useApi<Stats>(["crm", "stats", qs], `/api/crm/stats/?${qs}`);
export const useTeam = (enabled = true) => useApi<Member[]>(["crm", "team"], "/api/crm/team/", { enabled });
export const useCrmSettings = () => useApi<CrmSettings>(["crm", "settings"], "/api/crm/settings/", { staleTime: 300_000 });

/** PATCH a lead and refresh every CRM view that shows it. */
export function useUpdateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & Record<string, unknown>) => api<LeadDetail>(`/api/crm/leads/${id}/`, "PATCH", { json: body }),
    onSuccess: (lead) => {
      qc.setQueryData(crmKeys.lead(lead.id), lead);
      qc.invalidateQueries({ queryKey: ["crm", "leads"] });
      qc.invalidateQueries({ queryKey: ["crm", "me"] });
      qc.invalidateQueries({ queryKey: ["crm", "stats"] });
    },
  });
}

/** Fill Raouia's WhatsApp template. */
export function fillTemplate(template: string, lead: { full_name: string }, agent: string, link: string) {
  return template
    .split("{name}").join(lead.full_name.split(" ")[0] || lead.full_name)
    .split("{agent}").join(agent)
    .split("{link}").join(link);
}

export const waLink = (number: string, text?: string) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
