"use client";

import { AlertCircle, CheckCircle2, Info, LoaderCircle } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type FeedbackTone = "success" | "error" | "info" | "loading";

interface Toast {
  readonly id: string;
  readonly message: string;
  readonly tone: FeedbackTone;
}

interface FeedbackApi {
  success: (message: string) => string;
  error: (message: string) => string;
  info: (message: string) => string;
  loading: (message: string) => string;
  dismiss: (id: string) => void;
}

const TOAST_LIMIT = 4;
const AUTO_DISMISS_MS = 3000;
const FeedbackContext = createContext<FeedbackApi | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (tone: FeedbackTone, message: string) => {
      const id = crypto.randomUUID();
      setToasts((items) => [{ id, tone, message }, ...items].slice(0, TOAST_LIMIT));
      if (tone !== "loading") {
        window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      }
      return id;
    },
    [dismiss],
  );

  const api = useMemo<FeedbackApi>(
    () => ({
      dismiss,
      error: (message) => show("error", message),
      info: (message) => show("info", message),
      loading: (message) => show("loading", message),
      success: (message) => show("success", message),
    }),
    [dismiss, show],
  );

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const api = useContext(FeedbackContext);
  if (!api) throw new Error("useFeedback must be used inside FeedbackProvider.");
  return api;
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: readonly Toast[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-4 z-[100] flex flex-col items-center gap-2 md:left-auto md:right-5 md:bottom-5 md:items-end">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => onDismiss(toast.id)}
          className={`motion-toast pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-2.5 text-left text-sm font-medium shadow-[var(--glass-shadow-popover)] ${toneClass(toast.tone)}`}
          role="status"
        >
          <span className="flex items-center gap-2.5">
            <ToastIcon tone={toast.tone} />
            <span className="min-w-0 flex-1 break-words">{toast.message}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function ToastIcon({ tone }: { tone: FeedbackTone }) {
  if (tone === "success") {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />;
  }
  if (tone === "error") {
    return <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />;
  }
  if (tone === "loading") {
    return <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />;
  }
  return <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />;
}

function toneClass(tone: FeedbackTone) {
  if (tone === "success") {
    return "border-success/35 bg-surface-raised/90 text-foreground";
  }
  if (tone === "error") {
    return "border-danger/40 bg-surface-raised/92 text-foreground";
  }
  if (tone === "loading") {
    return "border-primary/35 bg-surface-raised/90 text-foreground";
  }
  return "border-[var(--glass-border)] bg-surface-raised/90 text-foreground";
}
