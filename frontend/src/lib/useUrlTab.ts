import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";

/**
 * Drop-in replacement for `useState` holding a dashboard's active tab, but
 * stored in the URL (`/admin-dashboard/payments`): refresh, browser
 * back/forward, bookmarks and shared links all keep the right section.
 */
export function useUrlTab<T extends string>(base: string, fallback: T, valid: readonly T[]) {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const active = (tab && (valid as readonly string[]).includes(tab) ? tab : fallback) as T;
  const setActive = useCallback(
    (next: string) => {
      if (next === active) return;
      navigate(next === fallback ? base : `${base}/${next}`);
    },
    [active, base, fallback, navigate],
  );
  return [active, setActive] as const;
}
