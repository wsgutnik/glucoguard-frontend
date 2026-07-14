"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

const API = "/api/glucacon";

type Locale = "en" | "pt";

interface AuthLabels {
  title: string;
  subtitle: string;
  placeholder: string;
  submit: string;
  submitting: string;
  error: string;
}

const LABELS: Record<Locale, AuthLabels> = {
  en: {
    title: "Glicemia",
    subtitle: "Enter the password to continue",
    placeholder: "Password",
    submit: "Enter",
    submitting: "Entering…",
    error: "Wrong password",
  },
  pt: {
    title: "Glicemia",
    subtitle: "Digite a senha para continuar",
    placeholder: "Senha",
    submit: "Entrar",
    submitting: "Entrando…",
    error: "Senha incorreta",
  },
};

// Small local i18n instead of useI18n(): this component wraps the whole
// app (including I18nProvider), so it must render correctly before any
// provider is guaranteed to be mounted underneath it.
function detectLocale(): Locale {
  if (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("pt")) {
    return "pt";
  }
  return "en";
}

type Status = "loading" | "authed" | "unauthed";

export function AuthGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locale, setLocale] = useState<Locale>("en");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocale(detectLocale());

    let cancelled = false;
    async function checkStatus() {
      try {
        const res = await fetch(`${API}/auth/status`);
        const data = await res.json().catch(() => null);
        if (!cancelled) setStatus(data?.authed ? "authed" : "unauthed");
      } catch {
        if (!cancelled) setStatus("unauthed");
      }
    }
    checkStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (status === "unauthed") inputRef.current?.focus();
  }, [status]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || !password) return;
    setSubmitting(true);
    setError(false);
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setPassword("");
        setStatus("authed");
        return;
      }
      setError(true);
      setPassword("");
      inputRef.current?.focus();
    } catch {
      setError(true);
      setPassword("");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          background: "var(--bg)",
        }}
      >
        <span className="gl-connection-spinner" aria-label="Loading" />
      </div>
    );
  }

  if (status === "authed") {
    return <>{children}</>;
  }

  const l = LABELS[locale];

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: "var(--bg)",
        padding: 16,
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="gl-card"
        style={{
          width: "100%",
          maxWidth: 360,
          padding: 32,
          display: "flex",
          flexDirection: "column",
          gap: 20,
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "var(--primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontWeight: 700,
              fontSize: "1.375rem",
            }}
          >
            G
          </div>
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 800,
                fontSize: "1.375rem",
                color: "var(--fg)",
                letterSpacing: "-0.02em",
              }}
            >
              {l.title}
            </div>
            <div className="gl-body" style={{ marginTop: 4 }}>
              {l.subtitle}
            </div>
          </div>
        </div>

        <div className="gl-field" style={{ width: "100%" }}>
          <input
            ref={inputRef}
            type="password"
            className="gl-input"
            placeholder={l.placeholder}
            value={password}
            autoFocus
            autoComplete="current-password"
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(false);
            }}
            disabled={submitting}
          />
          {error && (
            <span role="alert" style={{ color: "var(--gluc-urgent-low)", fontSize: "0.8125rem", fontWeight: 500 }}>
              {l.error}
            </span>
          )}
        </div>

        <button
          type="submit"
          className="gl-btn gl-btn-primary"
          style={{ width: "100%", padding: "12px 16px", fontSize: "0.9375rem", fontWeight: 600 }}
          disabled={submitting || !password}
        >
          {submitting ? l.submitting : l.submit}
        </button>
      </form>
    </div>
  );
}
