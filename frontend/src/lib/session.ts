// What the sign-in endpoints return, and where each role lands afterwards.
export interface SignedIn {
  access: string;
  user: { id: number; username: string; email: string; full_name: string; role: string; is_approved: boolean };
}

export function storeSession(data: SignedIn) {
  localStorage.setItem("access_token", data.access);
  localStorage.setItem("user_role", data.user.role);
}

export function homeForRole(role: string, next?: string | null): string {
  if (role === "admin") return "/admin-dashboard";
  if (role === "manager" || role === "confirmatrice") return "/crm";
  // Only same-site paths are accepted as a "next" destination.
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/student-dashboard";
}
