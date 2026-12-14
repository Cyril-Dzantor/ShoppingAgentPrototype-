"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import { saveUser } from "@/lib/store";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: typeof errors = {};
    if (!email) next.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Enter a valid email.";
    if (!password) next.password = "Password is required.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    // Mock auth — replace with real POST /api/auth/login in production
    await new Promise((r) => setTimeout(r, 600));
    saveUser({ email, tier: "signed-in" });
    router.push("/");
  };

  return (
    <div className="app-shell">
      <Header onToggleSidebar={() => {}} />
      <div className="auth-wrap">
        <div className="auth-card">
          <h1 className="auth-card__title">Sign in</h1>
          <p className="auth-card__subtitle">
            Higher search limits, synced comparisons, persistent history.
          </p>

          <form onSubmit={onSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className={`form-input ${errors.email ? "form-input--error" : ""}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              {errors.email && <div className="form-error">{errors.email}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className={`form-input ${errors.password ? "form-input--error" : ""}`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              {errors.password && <div className="form-error">{errors.password}</div>}
            </div>

            <button
              type="submit"
              className="btn btn--primary btn-block"
              disabled={submitting}
            >
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="auth-card__alt">
            New here?{" "}
            <Link href="/signup">Create an account</Link>
          </p>

          <ul className="auth-value-list">
            <li>Higher search limits per minute and per day</li>
            <li>Sync saved comparisons across devices</li>
            <li>Keep searchable history of past deals</li>
          </ul>

          <div className="auth-guest">
            <Link href="/">Continue as guest</Link>
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 4 }}>
              Guest mode has stricter rate limits and local-only history.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
