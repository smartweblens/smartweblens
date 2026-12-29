"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  Activity,
  AlertCircle,
  Sun,
  Moon,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { authenticateUser, setAdminTheme, useAdminTheme } from "@/lib/admin-store";
import { pingOtherActiveTab } from "@/lib/tab-guard";

const PARTICLES = [
  { top: "14%", left: "12%", delay: 0 },
  { top: "28%", left: "86%", delay: 0.4 },
  { top: "72%", left: "9%", delay: 0.9 },
  { top: "82%", left: "78%", delay: 0.2 },
  { top: "18%", left: "62%", delay: 1.1 },
  { top: "64%", left: "91%", delay: 0.6 },
  { top: "48%", left: "5%", delay: 1.4 },
  { top: "88%", left: "34%", delay: 0.7 },
];

export default function SwlAdminLoginPage() {
  const router = useRouter();
  const rootRef = useRef(null);
  const shellRef = useRef(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const theme = useAdminTheme();

  // If already logged in as Super Admin, go straight to dashboard (avoid showing login on Back)
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        if (!active) return;
        if (data?.session?.userType === "admin") {
          const busy = await pingOtherActiveTab(data.session.id);
          if (!active) return;
          if (busy) {
            setError(
              "This account is already open in another browser tab. Please close the existing tab first."
            );
            return;
          }
          const isSubdomain =
            typeof window !== "undefined" &&
            window.location.hostname.toLowerCase().startsWith("admin.");
          router.replace(isSubdomain ? "/dashboard" : "/swladmin/dashboard");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  const { contextSafe } = useGSAP(
    () => {
      // Master entrance timeline (fromTo + clearProps so StrictMode/HMR never leaves elements hidden)
      const tl = gsap.timeline({ defaults: { ease: "swlCinematic" } });

      tl.fromTo(
        ".swl-admin-shell",
        { y: 36, scale: 0.96, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.75, clearProps: "opacity" }
      )
        .fromTo(
          ".swl-draw-path",
          { drawSVG: "0%" },
          {
            drawSVG: "100%",
            duration: 1.0,
            stagger: 0.1,
            ease: "power2.inOut",
          },
          "-=0.4"
        )
        .fromTo(
          ".swl-reveal-left",
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.07,
            clearProps: "transform,opacity",
          },
          "-=0.75"
        )
        .fromTo(
          ".swl-reveal-right",
          { x: 16, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.06,
            clearProps: "transform,opacity",
          },
          "-=0.65"
        );

      // Ambient drifting glow orbs
      gsap.to(".swl-admin-orb-1", {
        x: 55,
        y: 40,
        scale: 1.12,
        duration: 9,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".swl-admin-orb-2", {
        x: -48,
        y: -36,
        scale: 1.08,
        duration: 11,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".swl-admin-orb-3", {
        x: -30,
        y: 28,
        opacity: 0.7,
        duration: 7.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Shield pulse rings & status beacon
      gsap.to(".swl-admin-pulse-ring-inner", {
        scale: 1.12,
        opacity: 0.15,
        duration: 2.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".swl-admin-pulse-ring-outer", {
        rotation: 360,
        duration: 28,
        repeat: -1,
        ease: "none",
      });

      gsap.to(".swl-admin-status-dot", {
        scale: 1.35,
        opacity: 0.55,
        duration: 1.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Floating micro particles
      gsap.utils.toArray(".swl-admin-dot").forEach((dot, i) => {
        gsap.to(dot, {
          y: i % 2 === 0 ? -22 : 22,
          x: i % 3 === 0 ? 12 : -10,
          opacity: 0.25,
          duration: 3.5 + (i % 4) * 0.9,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: PARTICLES[i]?.delay || 0,
        });
      });

      // Subtle desktop 3D tilt on the card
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
          rotateYTo(relX * 5.5);
          rotateXTo(-relY * 5.5);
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

  // Trigger shake feedback on validation error
  const triggerShake = contextSafe(() => {
    gsap.fromTo(
      ".swl-admin-form-panel",
      { x: 0 },
      {
        keyframes: [
          { x: -10, duration: 0.07 },
          { x: 10, duration: 0.07 },
          { x: -7, duration: 0.07 },
          { x: 7, duration: 0.07 },
          { x: -3, duration: 0.06 },
          { x: 0, duration: 0.06 },
        ],
        ease: "power2.out",
      }
    );
  });

  // Animate success/status panel entrance + check draw when submitted toggles true
  useGSAP(
    () => {
      if (!submitted) return;
      gsap.fromTo(
        ".swl-admin-success-view",
        { opacity: 0, y: 18, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "swlSnap" }
      );
      gsap.fromTo(
        ".swl-check-draw",
        { drawSVG: "0%" },
        { drawSVG: "100%", duration: 0.65, ease: "power2.out", delay: 0.15 }
      );
    },
    { scope: rootRef, dependencies: [submitted] }
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");

    const trimmedId = email.trim();
    if (!trimmedId) {
      setError("Please enter your Admin Email or Login ID.");
      triggerShake();
      return;
    }

    if (password.length < 4) {
      setError("Please enter your password.");
      triggerShake();
      return;
    }

    setLoading(true);
    authenticateUser(trimmedId, password, ["admin"]).then((result) => {
      setLoading(false);
      if (!result.ok) {
        setError(result.error || "Invalid credentials.");
        triggerShake();
        return;
      }
      setSubmitted(true);
      setTimeout(() => {
        const isSubdomain =
          typeof window !== "undefined" &&
          window.location.hostname.toLowerCase().startsWith("admin.");
        router.replace(isSubdomain ? "/dashboard" : "/swladmin/dashboard");
      }, 350);
    });
  };

  const toggleTheme = contextSafe(() => {
    const next = theme === "dark" ? "light" : "dark";
    setAdminTheme(next);
    gsap.fromTo(
      ".swl-admin-theme-icon",
      { rotation: -120, scale: 0.6 },
      { rotation: 0, scale: 1, duration: 0.45, ease: "back.out(1.7)" }
    );
  });

  const handleReset = () => {
    setSubmitted(false);
    setPassword("");
    setError("");
  };

  const isLight = theme === "light";

  return (
    <main className="swl-admin-root" data-theme={theme} ref={rootRef}>
      {/* Theme Switcher Pill */}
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
      {/* Clipped background effects layer so root can scroll on short screens */}
      <div className="swl-admin-bg-fx" aria-hidden="true">
        <div className="swl-admin-grid" />
        <div className="swl-admin-orb swl-admin-orb-1" />
        <div className="swl-admin-orb swl-admin-orb-2" />
        <div className="swl-admin-orb swl-admin-orb-3" />
        <div className="swl-admin-particles">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="swl-admin-dot"
              style={{ top: p.top, left: p.left }}
            />
          ))}
        </div>
      </div>

      {/* Split Glass Login Shell */}
      <section className="swl-admin-shell" ref={shellRef} aria-label="Admin Login Portal">
        {/* LEFT: Brand & Animated Security Shield */}
        <div className="swl-admin-brand-panel">
          <div className="swl-admin-brand-top swl-reveal-left">
            <div className="swl-admin-logo-pill">
              <img src="/swl2.PNG?v=3" alt="Smart Web Lens" />
            </div>
            <div className="swl-admin-status">
              <span className="swl-admin-status-dot" />
              Secure Gateway
            </div>
          </div>

          <div className="swl-admin-emblem-wrap" aria-hidden="true">
            <div className="swl-admin-pulse-ring swl-admin-pulse-ring-inner" />
            <div className="swl-admin-pulse-ring swl-admin-pulse-ring-outer" />
            <svg
              className="swl-admin-emblem-svg"
              viewBox="0 0 120 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Outer shield stroke drawn via GSAP DrawSVG */}
              <path
                className="swl-draw-path"
                d="M60 12L22 27V56C22 81.5 38.2 101.2 60 109C81.8 101.2 98 81.5 98 56V27L60 12Z"
                stroke={isLight ? "#00897b" : "#2dd4bf"}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={isLight ? "rgba(0, 159, 145, 0.1)" : "rgba(0, 159, 145, 0.08)"}
              />
              {/* Inner shield outline */}
              <path
                className="swl-draw-path"
                d="M60 22L31 33.5V56C31 75.5 43.2 90.8 60 97.6C76.8 90.8 89 75.5 89 56V33.5L60 22Z"
                stroke={isLight ? "rgba(7, 91, 98, 0.38)" : "rgba(153, 246, 228, 0.45)"}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Lock body & shackle */}
              <rect
                className="swl-draw-path"
                x="45"
                y="56"
                width="30"
                height="22"
                rx="4"
                stroke={isLight ? "#075b62" : "#5eead4"}
                strokeWidth="2.6"
                fill={isLight ? "rgba(0, 159, 145, 0.18)" : "rgba(7, 91, 98, 0.45)"}
              />
              <path
                className="swl-draw-path"
                d="M51 56V49C51 44.03 55.03 40 60 40C64.97 40 69 44.03 69 49V56"
                stroke={isLight ? "#075b62" : "#5eead4"}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <circle cx="60" cy="66" r="2.8" fill={isLight ? "#075b62" : "#99f6e4"} />
              <line
                className="swl-draw-path"
                x1="60"
                y1="68.8"
                x2="60"
                y2="72.5"
                stroke={isLight ? "#075b62" : "#99f6e4"}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="swl-admin-brand-copy">
            <div className="swl-admin-eyebrow swl-reveal-left">
              Private Administration Console
            </div>
            <h1 className="swl-admin-headline swl-reveal-left">
              SmartWebLens <span>Control Center</span>
            </h1>
            <p className="swl-admin-subcopy swl-reveal-left">
              Dedicated internal gateway for managing website content, blog posts,
              and client inquiries. Unlisted from public navigation.
            </p>
            <div className="swl-admin-feature-list swl-reveal-left">
              <span className="swl-admin-feature-chip">
                <ShieldCheck size={13} />
                Encrypted
              </span>
              <span className="swl-admin-feature-chip">
                <KeyRound size={13} />
                Authorized Only
              </span>
              <span className="swl-admin-feature-chip">
                <Activity size={13} />
                Noindex Route
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT: Login Form */}
        <div className="swl-admin-form-panel">
          {!submitted ? (
            <>
              <div className="swl-admin-form-header swl-reveal-right">
                <h2 className="swl-admin-form-title">Admin Sign In</h2>
                <p className="swl-admin-form-desc">
                  Enter your administrator credentials to continue.
                </p>
              </div>

              <form className="swl-admin-form" onSubmit={handleSubmit} noValidate>
                <div className="swl-admin-field swl-reveal-right">
                  <label htmlFor="admin-email" className="swl-admin-label">
                    Admin Email / Login ID
                  </label>
                  <div className="swl-admin-input-wrap">
                    <Mail size={17} className="swl-admin-input-icon" />
                    <input
                      id="admin-email"
                      name="email"
                      type="text"
                      autoComplete="username"
                      placeholder="admin@swl.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="swl-admin-input"
                      required
                    />
                  </div>
                </div>

                <div className="swl-admin-field swl-reveal-right">
                  <label htmlFor="admin-password" className="swl-admin-label">
                    Password
                  </label>
                  <div className="swl-admin-input-wrap">
                    <Lock size={17} className="swl-admin-input-icon" />
                    <input
                      id="admin-password"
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
                      onClick={() => setShowPassword((prev) => !prev)}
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
                </div>

                {error && (
                  <div className="swl-admin-alert swl-admin-alert-error" role="alert">
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="swl-admin-submit"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="swl-admin-spinner" />
                      <span>Verifying Access...</span>
                    </>
                  ) : (
                    <>
                      <span>Login to Console</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              <div className="swl-admin-note swl-reveal-right">
                <span>Authorized subdomain only</span>
                <code>admin.smartweblens.in</code>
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
              <h2 className="swl-admin-success-title">Access Granted</h2>
              <p className="swl-admin-success-desc">
                Welcome back,{" "}
                <span className="swl-admin-success-email">{email}</span>. Redirecting
                to your Control Center...
              </p>
              <button
                type="button"
                className="swl-admin-secondary-btn"
                onClick={handleReset}
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </section>

      <footer className="swl-admin-footer">
        © 2024 SmartWebLens · Restricted Administrative Route
      </footer>
    </main>
  );
}
