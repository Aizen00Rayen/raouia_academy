export const STATUSES = ["new", "no_answer", "callback", "interested", "confirmed", "not_fit"] as const;
export type Status = (typeof STATUSES)[number];

/** Column accents: a calm ramp from porcelain to bordeaux, sage for confirmed, grey for not fit. */
export const STATUS_TONE: Record<Status, { dot: string; pill: string }> = {
  new: { dot: "bg-[#C9A46A]", pill: "bg-[#F6EBD6] text-[#7A5517]" },
  no_answer: { dot: "bg-[#B4786C]", pill: "bg-[#F3E2DD] text-[#7C3F33]" },
  callback: { dot: "bg-[#8E5A9B]", pill: "bg-[#EFE4F2] text-[#5B2F66]" },
  interested: { dot: "bg-[#5A1A2B]", pill: "bg-[#F1DEE3] text-[#5A1A2B]" },
  confirmed: { dot: "bg-[#3F7350]", pill: "bg-[#E3EFE6] text-[#2F5D3A]" },
  not_fit: { dot: "bg-[#9A8F92]", pill: "bg-[#EEEAEB] text-[#5E5558]" },
};

export interface Person { id: number; name: string }

export interface Lead {
  id: number; code: string; full_name: string; phone: string; whatsapp: string; email: string;
  wilaya: string; level: string; goal: string; best_time: string; offer: string; message: string;
  status: Status; position: number; assigned_to: Person | null; next_call_at: string | null;
  not_fit_reason: string; source: string; utm_source: string; utm_campaign: string; course_id: number | null;
  paid: boolean; paid_at: string | null; first_contacted_at: string | null; created_at: string; updated_at: string;
}

export interface Activity {
  id: number; kind: string; text: string; from_status: string; to_status: string; actor: string; created_at: string;
}

export interface LeadDetail extends Lead {
  utm_medium: string; utm_content: string; referrer: string; confirmed_at: string | null;
  converted_user: Person | null; checkout_link: string; activities: Activity[];
}

export interface Me {
  id: number; name: string; role: string; supervisor: boolean; admin: boolean;
  new_leads: number; callbacks_due: number; pool: number;
}

export interface Bucket {
  leads: number; contacted: number; confirmed: number; paid: number; not_fit: number; open: number;
  confirm_rate: number; pay_rate: number; revenue: number; avg_first_contact_minutes: number | null;
}
export interface AgentRow extends Bucket { id: number | null; name: string; is_active: boolean }
export interface Stats {
  from: string; to: string; totals: Bucket; by_status: Partial<Record<Status, number>>;
  daily: { date: string; leads: number; confirmed: number; paid: number }[];
  callbacks_due: number; pool: number; agents: AgentRow[];
  by_source?: { utm_source: string; n: number }[]; by_wilaya?: { wilaya: string; n: number }[];
  by_level?: Record<string, number>;
}

export interface Member {
  id: number; name: string; full_name: string; email: string; phone: string; username: string;
  is_active: boolean; open_leads: number; last_login: string | null; date_joined: string;
}

export interface CrmSettings { auto_assign: boolean; whatsapp_template: string }
