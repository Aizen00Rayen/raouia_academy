import { Component, type ErrorInfo, type ReactNode } from "react";
import i18n from "@/i18n";

/** Keeps a crash in one page from blanking the whole site. Reset by changing `resetKey` (the route). */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page crashed:", error, info.componentStack);
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const t = i18n.t.bind(i18n);
    return (
      <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-background">
        <h1 className="text-2xl font-bold text-foreground">{t("errors.crashTitle")}</h1>
        <p className="text-muted-foreground max-w-md">{t("errors.crashDesc")}</p>
        <div className="flex gap-3">
          <button className="rounded-lg bg-primary px-5 py-2.5 text-primary-foreground font-medium" onClick={() => window.location.reload()}>
            {t("errors.reload")}
          </button>
          <a className="rounded-lg border border-border px-5 py-2.5 font-medium text-foreground" href="/">{t("errors.home")}</a>
        </div>
      </div>
    );
  }
}
