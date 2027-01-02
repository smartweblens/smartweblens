"use client";

import React, { useState } from "react";
import Link from "next/link";

const SERVICE_LINKS = [
  { href: "/website-development-company-patna", label: "Website Development (Patna)" },
  { href: "/website-development-company-india", label: "Website Development (India)" },
  { href: "/mobile-app-development-company-patna", label: "Mobile App Development" },
  { href: "/web-design-company-patna", label: "Web Design" },
  { href: "/ecommerce-website-development-company-patna", label: "E-Commerce Development" },
  { href: "/software-development-company-patna", label: "Software Development" },
];

export function SiteHeader({ active = "", onContactClick = undefined }) {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isServicesOpen, setIsServicesOpen] = useState(false);

  return (
    <header className="swl-header-fixed">
      <nav className="swl-nav-pill" aria-label="Primary Navigation">
        {/* Left: SWL Logo */}
        <Link href="/" className="swl-logo-wrap">
          <img src="/swl2.PNG?v=3" alt="Smart Web Lens" className="swl-logo-img" />
        </Link>

        {/* Center: Desktop Navigation Links */}
        <ul className="swl-nav-links">
          <li>
            <Link
              href="/"
              className={active === "home" ? "swl-nav-link-active" : "swl-nav-link"}
            >
              Home
            </Link>
          </li>
          <li
            style={{ position: "relative" }}
            onMouseEnter={() => setIsServicesOpen(true)}
            onMouseLeave={() => setIsServicesOpen(false)}
          >
            <button
              type="button"
              className={active === "services" ? "swl-nav-link-active" : "swl-nav-link"}
              onClick={() => setIsServicesOpen((v) => !v)}
              style={{
                background: active === "services" ? undefined : "transparent",
                border: "none",
                cursor: "pointer",
                fontFamily: "inherit",
              }}
              aria-expanded={isServicesOpen}
            >
              Services
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                style={{
                  transform: isServicesOpen ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.2s ease",
                }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {isServicesOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  left: "50%",
                  transform: "translateX(-50%)",
                  paddingTop: "10px",
                  zIndex: 60,
                  minWidth: "240px",
                }}
              >
                <div
                  style={{
                    background: "#ffffff",
                    borderRadius: "16px",
                    boxShadow: "0 18px 40px rgba(7, 91, 98, 0.14)",
                    border: "1px solid rgba(15, 23, 42, 0.08)",
                    padding: "8px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  {SERVICE_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsServicesOpen(false)}
                      style={{
                        display: "block",
                        padding: "9px 14px",
                        borderRadius: "10px",
                        fontSize: "13.5px",
                        fontWeight: 600,
                        color: "#102033",
                        textDecoration: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </li>
          <li>
            <Link href="/#about" className="swl-nav-link">
              About
            </Link>
          </li>
          <li>
            <Link href="/#pricing" className="swl-nav-link">
              Pricing
            </Link>
          </li>
          <li>
            <Link
              href="/blog"
              className={active === "blog" ? "swl-nav-link-active" : "swl-nav-link"}
            >
              Blog
            </Link>
          </li>
        </ul>

        {/* Right: Actions */}
        <div className="swl-nav-actions">
          <a
            href="tel:+917070174487"
            className="swl-btn-phone"
            aria-label="Call us"
            title="Call +91 70701 74487"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
          </a>

          {onContactClick ? (
            <button
              type="button"
              className="swl-btn-contact-nav"
              onClick={onContactClick}
            >
              <span>Contact Us</span>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          ) : (
            <Link
              href="/contact"
              className="swl-btn-contact-nav"
              style={{ textDecoration: "none" }}
            >
              <span>Contact Us</span>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
          )}

          <button
            type="button"
            className="swl-hamburger"
            onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
            aria-label="Toggle Menu"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>
      </nav>

      {/* Mobile Nav Drawer */}
      <div
        className={`mobile-nav ${isMobileNavOpen ? "open" : ""}`}
        id="mobileNav"
        style={{ pointerEvents: "auto" }}
      >
        <Link href="/" onClick={() => setIsMobileNavOpen(false)}>
          Home
        </Link>
        {SERVICE_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setIsMobileNavOpen(false)}
          >
            {item.label}
          </Link>
        ))}
        <Link href="/#about" onClick={() => setIsMobileNavOpen(false)}>
          About Us
        </Link>
        <Link href="/#pricing" onClick={() => setIsMobileNavOpen(false)}>
          Pricing
        </Link>
        <Link href="/blog" onClick={() => setIsMobileNavOpen(false)}>
          Blog
        </Link>
        <a href="tel:+917070174487" onClick={() => setIsMobileNavOpen(false)}>
          Call: +91 70701 74487
        </a>
        {onContactClick ? (
          <button
            type="button"
            className="swl-btn-contact-drawer"
            style={{ marginTop: "12px" }}
            onClick={() => {
              setIsMobileNavOpen(false);
              onContactClick();
            }}
          >
            <span>Contact Us</span>
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        ) : (
          <Link
            href="/contact"
            className="swl-btn-contact-drawer"
            style={{ textDecoration: "none", marginTop: "12px" }}
            onClick={() => setIsMobileNavOpen(false)}
          >
            <span>Contact Us</span>
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </Link>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <img
              src="/swl2.PNG?v=3"
              alt="Smart Web Lens"
              style={{ height: "44px", width: "auto" }}
            />
            <p>
              SmartWebLens builds fast, modern, and affordable websites and Android apps. Get your business online in just 5 days.
            </p>
          </div>
          <div className="footer-col">
            <h5>Quick Links</h5>
            <ul>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/#about">About</Link>
              </li>
              <li>
                <Link href="/#pricing">Pricing</Link>
              </li>
              <li>
                <Link href="/blog">Blog</Link>
              </li>
              <li>
                <Link href="/contact">Contact Us</Link>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h5>Services</h5>
            <ul>
              {SERVICE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="footer-col footer-contact">
            <h5>Contact Us</h5>
            <ul>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 0 6.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <a href="tel:+917070174487">+91 70701 74487</a>
                  <a href="tel:+918084326917">+91 80843 26917</a>
                </div>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                <a href="mailto:info@smartweblens.in">info@smartweblens.in</a>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                Patna, Bihar, India
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                <a href="https://www.justdial.com/Patna/Smart-Web-Lens-Murlichack/0612PX612-X612-260531184105-I2X9_BZDET" target="_blank" rel="noopener noreferrer">
                  Verified on Justdial
                </a>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                <a href="https://www.sulekha.com/business/smart-web-lens-bailey-road-patna-contact-address" target="_blank" rel="noopener noreferrer">
                  Listed on Sulekha
                </a>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                <a href="https://share.google/lUIM6SiB2vrMMcDC8" target="_blank" rel="noopener noreferrer">
                  Google Business Profile
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2027 SmartWebLens. All rights reserved.</span>
          <div className="social-links">
            <a href="https://wa.me/917070174487" className="social-link" aria-label="WhatsApp">
              <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: "15px", height: "15px" }}>
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
            </a>
            <a
              href="https://www.facebook.com/p/Smart-Web-Lens-61594070811110/"
              target="_blank"
              rel="noopener noreferrer"
              className="social-link"
              aria-label="Facebook"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: "15px", height: "15px" }}>
                <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" />
              </svg>
            </a>
            <a
              href="https://www.instagram.com/smartweblens/"
              target="_blank"
              rel="noopener noreferrer"
              className="social-link"
              aria-label="Instagram"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: "15px", height: "15px" }}>
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
            </a>
            <a
              href="https://www.linkedin.com/company/smartweblens/"
              target="_blank"
              rel="noopener noreferrer"
              className="social-link"
              aria-label="LinkedIn"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: "15px", height: "15px" }}>
                <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z" />
                <circle cx="4" cy="4" r="2" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
