"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Users,
  GraduationCap,
  CalendarCheck,
  MessageSquare,
  CheckSquare,
  AlertCircle,
  Info,
  Sun,
  Moon,
  ArrowLeft,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { authenticateUser, setAdminTheme, useAdminTheme } from "@/lib/admin-store";

export default function TeamLoginPage() {
  const router = useRouter();
  const rootRef = useRef(null);

  const [roleTab, setRoleTab] = useState("employee");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");
    const reason = params.get("reason");
    if (status === "Suspended") {
      return reason
        ? `You have been logged out. Your account has been suspended. Reason: ${reason}`
        : "You have been logged out. Your account has been suspended. Please contact the administrator.";
    }
    if (status === "Blocked") {
      return reason
        ? `You have been logged out. Your account has been blocked. Reason: ${reason}`
        : "You have been logged out. Your account has been blocked. Please contact the administrator.";
    }
    if (status === "Blacklisted") {
      return reason
        ? `You have been logged out. Your account has been blacklisted. Reason: ${reason}`
        : "You have been logged out. Your account has been blacklisted. Please contact the administrator.";
    }
    if (status === "Ex-Employee") {
      return reason
        ? `You have been logged out. This account is marked as Ex-Employee. Reason: ${reason}`
        : "You have been logged out. This account is marked as Ex-Employee.";
    }
    if (status === "Removed" || status === "Inactive" || status === "Dropped") {
      return reason
        ? `You have been logged out. Your account is inactive. Reason: ${reason}`
        : "You have been logged out. Your account is currently inactive. Please contact the administrator.";
    }
    return "";
  });
  const [showHint, setShowHint] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const theme = useAdminTheme();

  const { contextSafe } = useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "swlCinematic" } });
      tl.fromTo(
        ".swl-admin-shell",
        { y: 32, scale: 0.96, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.7, clearProps: "opacity" }
      )
        .fromTo(
          ".swl-reveal-left",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, clearProps: "transform,opacity" },
          "-=0.45"
        );

      gsap.to(".swl-admin-orb-1", {
        x: 45,
        y: 35,
        duration: 9,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".swl-admin-orb-2", {
        x: -40,
        y: -30,
        duration: 11,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    },
    { scope: rootRef }
  );

  const triggerShake = contextSafe(() => {
    gsap.fromTo(
      ".swl-admin-form-panel",
      { x: 0 },
      {
        keyframes: [
          { x: -10, duration: 0.07 },
          { x: 10, duration: 0.07 },
          { x: -6, duration: 0.07 },
          { x: 6, duration: 0.07 },
          { x: 0, duration: 0.06 },
        ],
        ease: "power2.out",
      }
    );
  });

  useGSAP(
    () => {
      if (!submitted) return;
      gsap.fromTo(
        ".swl-admin-success-view",
        { opacity: 0, y: 16, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "swlSnap" }
      );
      gsap.fromTo(
        ".swl-check-draw",
        { drawSVG: "0%" },
        { drawSVG: "100%", duration: 0.6, ease: "power2.out", delay: 0.1 }
      );
    },
    { scope: rootRef, dependencies: [submitted] }
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setShowHint(false);

    if (!loginId.trim() || !password) {
      setError("Please enter your Login ID / Email and password.");
      triggerShake();
      return;
    }

    setLoading(true);
    // Strictly allow only Employee or Intern accounts on /login
    authenticateUser(loginId.trim(), password, ["employee", "intern"]).then((result) => {
      setLoading(false);
      if (!result.ok) {
        setError(result.error || "Invalid credentials.");
        triggerShake();
        return;
      }
      setSubmitted(true);
      setTimeout(() => {
        router.push("/portal");
      }, 350);
    });
  };

  const toggleTheme = contextSafe(() => {
    setAdminTheme(theme === "dark" ? "light" : "dark");
    gsap.fromTo(
      ".swl-admin-theme-icon",
      { rotation: -120, scale: 0.6 },
      { rotation: 0, scale: 1, duration: 0.45, ease: "back.out(1.7)" }
    );
  });

  const isLight = theme === "light";
  const isInternTab = roleTab === "intern";

  return (
    <main className="swl-admin-root" data-theme={theme} ref={rootRef}>
      <button
        type="button"
        className="swl-admin-theme-toggle"
        onClick={toggleTheme}
        aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      >
        <span className="swl-admin-theme-icon">
          {isLight ? <Moon size={15} /> : <Sun size={15} />}
        </span>
        <span>{isLight ? "Dark" : "Light"}</span>
      </button>

      <div className="swl-admin-bg-fx" aria-hidden="true">
        <div className="swl-admin-grid" />
        <div className="swl-admin-orb swl-admin-orb-1" />
        <div className="swl-admin-orb swl-admin-orb-2" />
      </div>

      <section className="swl-admin-shell" aria-label="Employee and Intern Login">
        {/* Left Brand Panel */}
        <div className="swl-admin-brand-panel">
          <div className="swl-admin-brand-top swl-reveal-left">
            <Link href="/" className="swl-admin-logo-pill">
              <img src="/swl2.PNG?v=3" alt="Smart Web Lens" />
            </Link>
            <div className="swl-admin-status">
              <span className="swl-admin-status-dot" />
              Team Portal
            </div>
          </div>

          <div style={{ margin: "34px 0 24px" }} className="swl-reveal-left">
            <div
              style={{
                width: 82,
                height: 82,
                borderRadius: 22,
                background: isLight ? "rgba(0, 159, 145, 0.14)" : "rgba(0, 184, 156, 0.15)",
                border: "1px solid rgba(45, 212, 191, 0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: isLight ? "#075b62" : "#5eead4",
                marginBottom: 22,
              }}
            >
              {isInternTab ? <GraduationCap size={40} /> : <Users size={40} />}
            </div>

            <div className="swl-admin-eyebrow">
              {isInternTab ? "Internship Workspace" : "Employee Workspace"}
            </div>
            <h1 className="swl-admin-headline">
              {isInternTab ? (
                <>
                  Welcome, <span>Intern</span>
                </>
              ) : (
                <>
                  SmartWebLens <span>Team Hub</span>
                </>
              )}
            </h1>
            <p className="swl-admin-subcopy">
              {isInternTab
                ? "Sign in with your Intern ID to check your tasks, mark daily attendance, read notices, and collaborate in team groups."
                : "Sign in with your Employee ID to access assigned modules, track your own attendance, manage tasks, and chat with your team."}
            </p>
            <div className="swl-admin-feature-list">
              <span className="swl-admin-feature-chip">
                <CalendarCheck size={13} />
                My Attendance
              </span>
              <span className="swl-admin-feature-chip">
                <CheckSquare size={13} />
                Work Board
              </span>
              <span className="swl-admin-feature-chip">
                <MessageSquare size={13} />
                Team Chat
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="swl-reveal-left"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--adm-hint-color)",
              textDecoration: "none",
              width: "fit-content",
            }}
          >
            <ArrowLeft size={14} /> Back to SmartWebLens Website
          </Link>
        </div>

        {/* Right Login Form Panel */}
        <div className="swl-admin-form-panel">
          {!submitted ? (
            <>
              <div className="swl-admin-form-header">
                <h2 className="swl-admin-form-title">
                  {isInternTab ? "Intern Sign In" : "Employee Sign In"}
                </h2>
                <p className="swl-admin-form-desc">
                  Use the Login ID & password provided by your HR / Admin.
                </p>
              </div>

              {/* Role Switcher Tabs */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 6,
                  padding: 5,
                  borderRadius: 13,
                  background: isLight ? "rgba(7, 91, 98, 0.08)" : "rgba(15, 23, 42, 0.72)",
                  border: `1px solid ${isLight ? "rgba(7, 91, 98, 0.14)" : "rgba(148, 163, 184, 0.16)"}`,
                  marginBottom: 22,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setRoleTab("employee");
                    setError("");
                  }}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 9,
                    border: "none",
                    cursor: "pointer",
                    fontFamily: "var(--font-head)",
                    fontSize: 13,
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 7,
                    background:
                      roleTab === "employee"
                        ? "linear-gradient(135deg, #009f91 0%, #075b62 100%)"
                        : "transparent",
                    color: roleTab === "employee" ? "#ffffff" : "var(--adm-muted)",
                    transition: "all 0.2s ease",
                  }}
                >
                  <Users size={14} /> Employee
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoleTab("intern");
                    setError("");
                  }}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 9,
                    border: "none",
                    cursor: "pointer",
                    fontFamily: "var(--font-head)",
                    fontSize: 13,
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 7,
                    background:
                      roleTab === "intern"
                        ? "linear-gradient(135deg, #009f91 0%, #075b62 100%)"
                        : "transparent",
                    color: roleTab === "intern" ? "#ffffff" : "var(--adm-muted)",
                    transition: "all 0.2s ease",
                  }}
                >
                  <GraduationCap size={14} /> Intern
                </button>
              </div>

              <form className="swl-admin-form" onSubmit={handleSubmit} noValidate>
                <div className="swl-admin-field">
                  <label htmlFor="team-login-id" className="swl-admin-label">
                    {isInternTab ? "Intern ID / Email" : "Employee ID / Email"}
                  </label>
                  <div className="swl-admin-input-wrap">
                    <User size={17} className="swl-admin-input-icon" />
                    <input
                      id="team-login-id"
                      type="text"
                      autoComplete="username"
                      placeholder={isInternTab ? "e.g. sneha.int" : "e.g. arjun.swl"}
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      className="swl-admin-input"
                      required
                    />
                  </div>
                </div>

                <div className="swl-admin-field">
                  <label htmlFor="team-password" className="swl-admin-label">
                    Password
                  </label>
                  <div className="swl-admin-input-wrap">
                    <Lock size={17} className="swl-admin-input-icon" />
                    <input
                      id="team-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="swl-admin-input"
                      required
                    />
                    <button
                      type="button"
                      className="swl-admin-eye-btn"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div className="swl-admin-row" style={{ justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="swl-admin-hint-btn"
                    onClick={() => setShowHint((p) => !p)}
                  >
                    Need help / Demo ID?
                  </button>
                </div>

                {error && (
                  <div className="swl-admin-alert swl-admin-alert-error" role="alert">
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{error}</span>
                  </div>
                )}

                {showHint && (
                  <div className="swl-admin-alert swl-admin-alert-info">
                    <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>
                      {isInternTab ? (
                        <>Demo Intern: <strong>sneha.int</strong> / <strong>Sneha@123</strong></>
                      ) : (
                        <>Demo Employee: <strong>arjun.swl</strong> / <strong>Arjun@123</strong></>
                      )}
                      <br />
                      Contact HR / Admin to reset your password.
                    </span>
                  </div>
                )}

                <button type="submit" className="swl-admin-submit" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="swl-admin-spinner" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>{isInternTab ? "Login as Intern" : "Login as Employee"}</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              <div className="swl-admin-note">
                <span>SmartWebLens Staff & Intern Access</span>
                <code>/login</code>
              </div>
            </>
          ) : (
            <div className="swl-admin-success-view">
              <div className="swl-admin-check-wrap">
                <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
                  <path
                    className="swl-check-draw"
                    d="M11 22L18 29L32 14"
                    stroke={isLight ? "#00897b" : "#2dd4bf"}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h2 className="swl-admin-success-title">Welcome Back!</h2>
              <p className="swl-admin-success-desc">
                Signed in as{" "}
                <span className="swl-admin-success-email">{loginId}</span>. Opening your
                workspace...
              </p>
            </div>
          )}
        </div>
      </section>

      <footer className="swl-admin-footer">
        © 2024 SmartWebLens · Employee & Intern Portal
      </footer>
    </main>
  );
}

