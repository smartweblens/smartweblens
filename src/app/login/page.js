"use client";

import React, { useEffect, useRef, useState } from "react";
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
  ShieldCheck,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { authenticateUser, setAdminTheme, useAdminTheme } from "@/lib/admin-store";
import { pingOtherActiveTab } from "@/lib/tab-guard";

export default function TeamLoginPage() {
  const router = useRouter();
  const rootRef = useRef(null);
  const shellRef = useRef(null);

  const [roleTab, setRoleTab] = useState("employee");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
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

  // If already signed in as Employee/Intern and not open in another tab, jump straight to /portal
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        if (!active) return;
        const type = data?.session?.userType;
        if (type === "employee" || type === "intern") {
          const busy = await pingOtherActiveTab(data.session.id);
          if (!active) return;
          if (busy) {
            setError(
              "This account is already open in another browser tab. Please close the existing tab first."
            );
            return;
          }
          router.replace("/portal");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  const { contextSafe } = useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "swlCinematic" } });
      tl.fromTo(
        ".swl-admin-shell",
        { y: 34, scale: 0.96, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.72, clearProps: "opacity" }
      )
        .fromTo(
          ".swl-draw-path",
          { drawSVG: "0%" },
          { drawSVG: "100%", duration: 0.9, stagger: 0.08, ease: "power2.inOut" },
          "-=0.4"
        )
        .fromTo(
          ".swl-reveal-left",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, clearProps: "transform,opacity" },
          "-=0.7"
        )
        .fromTo(
          ".swl-reveal-right",
          { x: 14, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.48, stagger: 0.055, clearProps: "transform,opacity" },
          "-=0.6"
        );

      gsap.to(".swl-admin-pulse-ring-inner", {
        scale: 1.1,
        opacity: 0.18,
        duration: 2.3,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".swl-admin-pulse-ring-outer", {
        rotation: 360,
        duration: 30,
        repeat: -1,
        ease: "none",
      });

      gsap.to(".swl-admin-status-dot", {
        scale: 1.25,
        opacity: 0.55,
        duration: 1.3,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Subtle desktop 3D tilt matching Admin Login
      const shell = shellRef.current;
      const root = rootRef.current;
      if (shell && root && window.matchMedia("(min-width: 900px)").matches) {
        const rotateXTo = gsap.quickTo(shell, "rotationX", {
          duration: 0.5,
          ease: "power3.out",
        });
        const rotateYTo = gsap.quickTo(shell, "rotationY", {
          duration: 0.5,
          ease: "power3.out",
        });

        const handleMouseMove = (e) => {
          const rect = root.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width - 0.5;
          const relY = (e.clientY - rect.top) / rect.height - 0.5;
          rotateYTo(relX * 5);
          rotateXTo(-relY * 5);
        };

        const handleMouseLeave = () => {
          rotateXTo(0);
          rotateYTo(0);
        };

        root.addEventListener("mousemove", handleMouseMove);
        root.addEventListener("mouseleave", handleMouseLeave);
        return () => {
          root.removeEventListener("mousemove", handleMouseMove);
          root.removeEventListener("mouseleave", handleMouseLeave);
        };
      }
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

  // Subtle emblem redraw when switching between Employee / Intern
  const handleRoleSwitch = contextSafe((nextRole) => {
    if (nextRole === roleTab) return;
    setRoleTab(nextRole);
    setError("");
    requestAnimationFrame(() => {
      gsap.fromTo(
        ".swl-role-emblem",
        { scale: 0.88, opacity: 0.35 },
        { scale: 1, opacity: 1, duration: 0.32, ease: "power2.out" }
      );
    });
  });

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
    authenticateUser(loginId.trim(), password, ["employee", "intern"]).then((result) => {
      setLoading(false);
      if (!result.ok) {
        setError(result.error || "Invalid credentials.");
        triggerShake();
        return;
      }
      setSubmitted(true);
      setTimeout(() => {
        router.replace("/portal");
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
  const strokePrimary = isLight ? "#111827" : "#f3f4f6";
  const strokeMuted = isLight ? "rgba(17, 24, 39, 0.35)" : "rgba(229, 231, 235, 0.35)";
  const fillSoft = isLight ? "rgba(17, 24, 39, 0.05)" : "rgba(255, 255, 255, 0.06)";

  return (
    <main className="swl-admin-root" data-theme={theme} ref={rootRef}>
      <button
        type="button"
        className="swl-admin-theme-toggle"
        onClick={toggleTheme}
        aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
        title={isLight ? "Dark Mode" : "Light Mode"}
      >
        <span className="swl-admin-theme-icon">
          {isLight ? <Moon size={15} /> : <Sun size={15} />}
        </span>
        <span>{isLight ? "Dark" : "Light"}</span>
      </button>

      <div className="swl-admin-bg-fx" aria-hidden="true">
        <div className="swl-admin-grid" />
      </div>

      <section className="swl-admin-shell" ref={shellRef} aria-label="Employee and Intern Login">
        {/* LEFT: Executive Brand & Animated Workspace Emblem */}
        <div className="swl-admin-brand-panel">
          <div className="swl-admin-brand-top swl-reveal-left">
            <Link href="/" className="swl-admin-logo-pill" aria-label="SmartWebLens Home">
              <img src="/swl2.PNG?v=3" alt="Smart Web Lens" />
            </Link>
            <div className="swl-admin-status">
              <span className="swl-admin-status-dot swl-dot-neutral" />
              Team Portal
            </div>
          </div>

          <div className="swl-admin-emblem-wrap" aria-hidden="true">
            <div className="swl-admin-pulse-ring swl-admin-pulse-ring-inner" />
            <div className="swl-admin-pulse-ring swl-admin-pulse-ring-outer" />
            <svg
              className="swl-admin-emblem-svg swl-role-emblem"
              viewBox="0 0 120 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {isInternTab ? (
                <>
                  {/* Outer minimal hex frame */}
                  <path
                    className="swl-draw-path"
                    d="M60 12L100 35V85L60 108L20 85V35L60 12Z"
                    stroke={strokeMuted}
                    strokeWidth="1.5"
                    fill={fillSoft}
                  />
                  {/* Graduation cap */}
                  <path
                    className="swl-draw-path"
                    d="M24 54L60 36L96 54L60 72L24 54Z"
                    stroke={strokePrimary}
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                    fill={fillSoft}
                  />
                  <path
                    className="swl-draw-path"
                    d="M38 62V77C38 83 48 88 60 88C72 88 82 83 82 77V62"
                    stroke={strokePrimary}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <line
                    className="swl-draw-path"
                    x1="90"
                    y1="57"
                    x2="90"
                    y2="78"
                    stroke={strokePrimary}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="90" cy="81" r="2.8" fill={strokePrimary} />
                </>
              ) : (
                <>
                  {/* Corporate ID card frame */}
                  <rect
                    className="swl-draw-path"
                    x="24"
                    y="22"
                    width="72"
                    height="78"
                    rx="12"
                    stroke={strokePrimary}
                    strokeWidth="2.6"
                    fill={fillSoft}
                  />
                  {/* Lanyard slot */}
                  <rect
                    className="swl-draw-path"
                    x="48"
                    y="15"
                    width="24"
                    height="12"
                    rx="4"
                    stroke={strokeMuted}
                    strokeWidth="2"
                    fill={isLight ? "#f9fafb" : "#0f1218"}
                  />
                  {/* Avatar ring */}
                  <circle
                    className="swl-draw-path"
                    cx="60"
                    cy="50"
                    r="11"
                    stroke={strokePrimary}
                    strokeWidth="2.3"
                  />
                  <path
                    className="swl-draw-path"
                    d="M42 74C42 66.8 50.1 62 60 62C69.9 62 78 66.8 78 74"
                    stroke={strokePrimary}
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                  {/* Clean credential lines */}
                  <line
                    className="swl-draw-path"
                    x1="40"
                    y1="84"
                    x2="80"
                    y2="84"
                    stroke={strokeMuted}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <line
                    className="swl-draw-path"
                    x1="47"
                    y1="91"
                    x2="73"
                    y2="91"
                    stroke={strokeMuted}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </>
              )}
            </svg>
          </div>

          <div className="swl-admin-brand-copy">
            <div className="swl-admin-eyebrow swl-reveal-left">
              {isInternTab ? "Internship Workspace" : "Employee Workspace"}
            </div>
            <h1 className="swl-admin-headline swl-reveal-left">
              {isInternTab ? (
                <>
                  Intern <span>Workspace</span>
                </>
              ) : (
                <>
                  SmartWebLens <span>Team Hub</span>
                </>
              )}
            </h1>
            <p className="swl-admin-subcopy swl-reveal-left">
              {isInternTab
                ? "Sign in with your Intern ID to track assigned tasks, view attendance, read company notices, and collaborate with your mentors."
                : "Sign in with your Employee ID to access assigned modules, view attendance and payslips, manage projects, and communicate securely."}
            </p>
            <div className="swl-admin-feature-list swl-reveal-left">
              <span className="swl-admin-feature-chip">
                <CalendarCheck size={13} />
                Attendance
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

            <Link href="/" className="swl-login-back-link swl-reveal-left">
              <ArrowLeft size={13} /> Back to smartweblens.in
            </Link>
          </div>
        </div>

        {/* RIGHT: Executive Sign-In Form */}
        <div className="swl-admin-form-panel">
          {!submitted ? (
            <>
              <div className="swl-admin-form-header swl-reveal-right">
                <h2 className="swl-admin-form-title">
                  {isInternTab ? "Intern Sign In" : "Employee Sign In"}
                </h2>
                <p className="swl-admin-form-desc">
                  Enter the credentials issued by HR / Administration.
                </p>
              </div>

              {/* Clean Segmented Role Switcher */}
              <div className="swl-role-switch swl-reveal-right" role="tablist" aria-label="Account type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isInternTab}
                  className={`swl-role-tab ${!isInternTab ? "active" : ""}`}
                  onClick={() => handleRoleSwitch("employee")}
                >
                  <Users size={14} /> Employee
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isInternTab}
                  className={`swl-role-tab ${isInternTab ? "active" : ""}`}
                  onClick={() => handleRoleSwitch("intern")}
                >
                  <GraduationCap size={14} /> Intern
                </button>
              </div>

              <form className="swl-admin-form" onSubmit={handleSubmit} noValidate>
                <div className="swl-admin-field swl-reveal-right">
                  <label htmlFor="team-login-id" className="swl-admin-label">
                    {isInternTab ? "Intern ID / Email" : "Employee ID / Email"}
                  </label>
                  <div className="swl-admin-input-wrap">
                    <User size={17} className="swl-admin-input-icon" />
                    <input
                      id="team-login-id"
                      name="username"
                      type="text"
                      autoComplete="username"
                      placeholder={isInternTab ? "e.g. name.int or email" : "e.g. name.swl or email"}
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      className="swl-admin-input"
                      required
                    />
                  </div>
                </div>

                <div className="swl-admin-field swl-reveal-right">
                  <label htmlFor="team-password" className="swl-admin-label">
                    Password
                  </label>
                  <div className="swl-admin-input-wrap">
                    <Lock size={17} className="swl-admin-input-icon" />
                    <input
                      id="team-password"
                      name="password"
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

                <div className="swl-admin-row swl-reveal-right">
                  <label className="swl-admin-check-label">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="swl-admin-checkbox"
                    />
                    <span>Remember this device</span>
                  </label>
                  <button
                    type="button"
                    className="swl-admin-hint-btn"
                    onClick={() => setShowHint((p) => !p)}
                  >
                    Need help?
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
                      Your Login ID and password are provided during onboarding. For password resets or access issues, contact HR / Admin at <strong>info@smartweblens.in</strong>.
                    </span>
                  </div>
                )}

                <button type="submit" className="swl-admin-submit" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="swl-admin-spinner" />
                      <span>Verifying Credentials...</span>
                    </>
                  ) : (
                    <>
                      <span>{isInternTab ? "Login as Intern" : "Login as Employee"}</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              <div className="swl-admin-note swl-reveal-right">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <ShieldCheck size={13} /> Protected Staff Portal
                </span>
                <code>smartweblens.in/login</code>
              </div>
            </>
          ) : (
            <div className="swl-admin-success-view">
              <div className="swl-admin-check-wrap">
                <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
                  <path
                    className="swl-check-draw"
                    d="M11 22L18 29L32 14"
                    stroke={isLight ? "#111827" : "#f3f4f6"}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h2 className="swl-admin-success-title">Welcome Back</h2>
              <p className="swl-admin-success-desc">
                Signed in as{" "}
                <span className="swl-admin-success-email">{loginId}</span>. Redirecting to your
                workspace...
              </p>
            </div>
          )}
        </div>
      </section>

      <footer className="swl-admin-footer">
        © 2026 SmartWebLens · Employee &amp; Intern Portal
      </footer>
    </main>
  );
}
