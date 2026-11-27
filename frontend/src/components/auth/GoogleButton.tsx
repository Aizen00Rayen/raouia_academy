import { useGoogleLogin } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { GOOGLE_CLIENT_ID } from "@/lib/google";
import type { SignedIn } from "@/lib/session";

interface Props {
  onSignedIn: (data: SignedIn) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

const GoogleIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
);

// The hook needs a configured client id, so it lives in its own component that
// is only mounted when Google sign-in is enabled.
const GoogleButtonInner = ({ onSignedIn, onError, disabled }: Props) => {
  const { t } = useTranslation();
  const login = useGoogleLogin({
    flow: "auth-code",
    onSuccess: async ({ code }) => {
      try {
        const r = await fetch("/api/auth/google/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.access) onSignedIn(data);
        else onError(data.detail || t("auth.login.googleError"));
      } catch {
        onError(t("auth.networkError"));
      }
    },
    onError: () => onError(t("auth.login.googleError")),
  });
  return (
    <Button type="button" variant="outline" className="w-full h-11 gap-2 rounded-full" onClick={() => login()} disabled={disabled}>
      <GoogleIcon /> {t("auth.login.googleBtn")}
    </Button>
  );
};

/** "Continue with Google", plus an "or" divider. Renders nothing if Google isn't configured. */
const GoogleButton = (props: Props) => {
  const { t } = useTranslation();
  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <>
      <GoogleButtonInner {...props} />
      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
        <span className="h-px flex-1 bg-border" /> {t("auth.or")} <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
};

export default GoogleButton;
