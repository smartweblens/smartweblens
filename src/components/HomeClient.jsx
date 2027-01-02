"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { savePublicLead } from "@/lib/admin-store";

export default function Home() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState("Website Development");
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [activeFaqIndex, setActiveFaqIndex] = useState(null);
  const [formStatus, setFormStatus] = useState({ submitting: false, error: "", success: false });

  const openContactModal = (service = "Website Development") => {
    if (service && typeof service === "string") {
      setSelectedService(service);
    }
    setFormStatus({ submitting: false, error: "", success: false });
    setIsModalOpen(true);
  };

  useEffect(() => {
    window.openModal = (service = "Website Development") => {
      openContactModal(service);
    };
    window.closeModal = () => setIsModalOpen(false);
  }, []);

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const name = formEl.name ? formEl.name.value.trim() : "";
    const phone = formEl.phone ? formEl.phone.value.trim() : "";
    const email = formEl.email ? formEl.email.value.trim() : "";
    const service = formEl.service ? formEl.service.value : selectedService;
    const message = formEl.message ? formEl.message.value.trim() : "I need a website/app in 5 days.";

    setFormStatus({ submitting: true, error: "", success: false });
    const result = await savePublicLead({
      name,
      email,
      phone,
      service,
      message,
      source: "Home Page Modal",
    });

    if (!result.ok) {
      setFormStatus({
        submitting: false,
        error: result.error || "Could not submit your inquiry. Please try again.",
        success: false,
      });
      return;
    }

    formEl.reset();
    setFormStatus({ submitting: false, error: "", success: true });
    setTimeout(() => {
      setIsModalOpen(false);
      setFormStatus({ submitting: false, error: "", success: false });
    }, 1600);
  };

  // Structured Schema Injections for Brand Authority
  const jsonLdOrg = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "SmartWebLens",
    "url": "https://smartweblens.in/",
    "logo": "https://smartweblens.in/swl2.PNG",
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+917070174487",
      "contactType": "customer service",
      "areaServed": "IN",
      "availableLanguage": ["English", "Hindi"]
    },
    "sameAs": [
      "https://wa.me/917070174487",
      "https://github.com/smartweblens",
      "https://www.facebook.com/p/Smart-Web-Lens-61594070811110/",
      "https://www.instagram.com/smartweblens/",
      "https://www.linkedin.com/company/smartweblens/",
      "https://www.justdial.com/Patna/Smart-Web-Lens-Murlichack/0612PX612-X612-260531184105-I2X9_BZDET",
      "https://www.sulekha.com/business/smart-web-lens-bailey-road-patna-contact-address",
      "https://share.google/lUIM6SiB2vrMMcDC8"
    ]
  };

  const jsonLdWebSite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "SmartWebLens",
    "url": "https://smartweblens.in/",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://smartweblens.in/blog?q={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  };

  const jsonLdLocalBusiness = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "name": "SmartWebLens",
    "image": "https://smartweblens.in/swl2.PNG",
    "@id": "https://smartweblens.in/#localbusiness",
    "url": "https://smartweblens.in/",
    "telephone": "+917070174487",
    "email": "info@smartweblens.in",
    "description": "SmartWebLens is a web development, mobile app, e-commerce, and custom software company based in Patna, Bihar serving businesses across India.",
    "priceRange": "INR",
    "hasMap": "https://share.google/lUIM6SiB2vrMMcDC8",
    "sameAs": [
      "https://www.facebook.com/p/Smart-Web-Lens-61594070811110/",
      "https://www.instagram.com/smartweblens/",
      "https://www.linkedin.com/company/smartweblens/",
      "https://www.justdial.com/Patna/Smart-Web-Lens-Murlichack/0612PX612-X612-260531184105-I2X9_BZDET",
      "https://www.sulekha.com/business/smart-web-lens-bailey-road-patna-contact-address",
      "https://share.google/lUIM6SiB2vrMMcDC8"
    ],
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Murlichack, Bailey Road",
      "addressLocality": "Patna",
      "addressRegion": "Bihar",
      "postalCode": "800014",
      "addressCountry": "IN"
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": 25.6127,
      "longitude": 85.1376
    },
    "openingHoursSpecification": {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": [
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
      ],
      "opens": "00:00",
      "closes": "23:59"
    },
    "areaServed": [
      { "@type": "AdministrativeArea", "name": "Patna" },
      { "@type": "AdministrativeArea", "name": "Bihar" },
      { "@type": "Country", "name": "India" }
    ]
  };

  const faqItems = [
    {
      q: "Which is the best website development company in Patna?",
      a: "Smart Web Lens is recognized as the best website development company in Patna, Bihar, offering high-performance custom website development, mobile app design, and software solutions under 5 business days."
    },
    {
      q: "What is the cost of website development services in Patna?",
      a: "Our corporate web layouts at Smart Web Lens start at an affordable price of ₹9,999. This covers responsive layout design, free domain registration, free premium hosting for 1 year, SSL certificate bindings, and standard local SEO setup."
    },
    {
      q: "Do you design custom Android and iOS mobile applications in Patna?",
      a: "Yes, Smart Web Lens is a premier mobile app development company in Patna, specializing in custom Android and iOS apps using Flutter and React Native toolkits."
    },
    {
      q: "How long does it take to deploy a custom business website?",
      a: "At Smart Web Lens, our signature delivery time is 5 days for standard business websites. Custom software development and complex enterprise e-commerce portals are scoped individually and deployed in stages."
    },
    {
      q: "Are your custom software development architectures secure?",
      a: "Yes, we implement modern cloud database architectures and state-of-the-art encrypted backend codes (Node.js, PostgreSQL) to ensure all proprietary business systems are safe."
    },
    {
      q: "Do you provide post-delivery website maintenance in Bihar?",
      a: "Yes, Smart Web Lens provides 1 month of free maintenance support, which covers daily database backups, minor feature changes, and vital weekly security updates."
    }
  ];

  return (
    <>
      {/* Structured Schema Injections for Brand Authority */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebSite) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdLocalBusiness) }}
      />

      {/* ═══════════ EXACT SWL FLOATING NAVBAR ═══════════ */}
      <header className="swl-header-fixed">
        <nav className="swl-nav-pill">
          {/* Left: SWL Logo */}
          <a href="#" className="swl-logo-wrap">
            <img src="/swl2.PNG?v=3" alt="Smart Web Lens" className="swl-logo-img" />
          </a>

          {/* Center: Desktop Navigation Links */}
          <ul className="swl-nav-links">
            <li>
              <a href="#" className="swl-nav-link-active">Home</a>
            </li>
            <li>
              <a href="#services" className="swl-nav-link">
                Services
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </a>
            </li>
            <li>
              <a href="#about" className="swl-nav-link">About</a>
            </li>
            <li>
              <a href="#pricing" className="swl-nav-link">Pricing</a>
            </li>
            <li>
              <Link href="/blog" className="swl-nav-link">Blog</Link>
            </li>
          </ul>

          {/* Right: Actions */}
          <div className="swl-nav-actions">
            {/* Circular phone icon button */}
            <a href="tel:+917070174487" className="swl-btn-phone" aria-label="Call us" title="Call +91 70701 74487">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </a>

            {/* Dark teal Contact Us button */}
            <button className="swl-btn-contact-nav" onClick={() => openContactModal("General Inquiry")}>
              <span>Contact Us</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>

            {/* Hamburger button */}
            <button
              className="swl-hamburger"
              onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
              aria-label="Toggle Menu"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </nav>

        {/* Mobile Nav Drawer */}
        <div className={`mobile-nav ${isMobileNavOpen ? "open" : ""}`} id="mobileNav" style={{ pointerEvents: "auto" }}>
          <a href="#" onClick={() => setIsMobileNavOpen(false)}>Home</a>
          <a href="#services" onClick={() => setIsMobileNavOpen(false)}>Services</a>
          <a href="#about" onClick={() => setIsMobileNavOpen(false)}>About Us</a>
          <a href="#pricing" onClick={() => setIsMobileNavOpen(false)}>Pricing</a>
          <Link href="/blog" onClick={() => setIsMobileNavOpen(false)}>Blog</Link>
          <a href="tel:+917070174487" onClick={() => setIsMobileNavOpen(false)}>📞 Call: +91 70701 74487</a>
          <button
            className="swl-btn-contact-drawer"
            onClick={() => {
              setIsMobileNavOpen(false);
              openContactModal("General Inquiry");
            }}
          >
            <span>Contact Us</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      </header>

      {/* ═══════════ TOP FOLD WRAPPER (HERO, STATS & SERVICES) ═══════════ */}
      <div className="swl-top-fold-container">
        {/* EXACT SWL HERO SECTION */}
        <section className="swl-hero-wrap">
        <div className="swl-ambient-blob-1" />
        <div className="swl-ambient-blob-2" />

        <div className="swl-hero-grid">
          {/* LEFT COLUMN */}
          <div className="swl-hero-left">
            {/* Limited Time Offer badge */}
            <div className="swl-badge">
              <span style={{ color: "#f59e0b", fontSize: "14px" }}>⚡</span>
              <span>Limited Time Offer</span>
            </div>

            {/* Main Heading */}
            <h1 className="swl-hero-title">
              Smart Web Lens<br />
              Website Ready in <span className="swl-highlight-5days">
                5 Days
                <svg className="swl-underline-svg" height="8" viewBox="0 0 100 8" fill="none">
                  <path d="M2 6C32 1.5 68 1.5 98 6" stroke="#00B89C" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </span><br />
              That Grows Your Business
            </h1>

            {/* Description */}
            <p className="swl-hero-desc">
              We build fast, modern, and affordable websites and Android apps that give your business a premium digital presence and real growth — at an unbeatable price.
            </p>

            {/* Pricing */}
            <div className="swl-pricing-row">
              <span className="swl-old-price">₹12,999</span>
              <div className="swl-new-price-wrap">
                <div className="swl-sparkles">
                  <span className="swl-sparkle-1" />
                  <span className="swl-sparkle-2" />
                </div>
                <div className="swl-new-price-badge">₹9,999</div>
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="swl-cta-group">
              <a href="tel:+917070174487" className="swl-btn-call">
                <img src="/swl-assets/rocket-icon.png" alt="" style={{ width: "16px", height: "16px", filter: "brightness(0) invert(1)" }} />
                <span>Call to Get Started</span>
              </a>
              <button className="swl-btn-contact-now" onClick={() => openContactModal("Website Development")}>
                <span>Contact Now</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </button>
            </div>

            {/* Trust Indicators */}
            <div className="swl-trust-row">
              <div className="swl-trust-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00B89C" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="16 10 11 15 8 12" />
                </svg>
                <span>10+ Businesses Launched</span>
              </div>
              <span className="swl-trust-sep">|</span>
              <div className="swl-trust-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00B89C" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="16 10 11 15 8 12" />
                </svg>
                <span>100% Money-Back Guarantee</span>
              </div>
              <span className="swl-trust-sep">|</span>
              <div className="swl-trust-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00B89C" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="16 10 11 15 8 12" />
                </svg>
                <span>Start Tomorrow</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Realistic Device Showcase */}
          <div className="swl-showcase-box">
            {/* Showcase Stage */}
            <div className="swl-stage">
              <img
                src="/swl-assets/hero-showcase-final.png"
                alt="Smart Web Lens Website on Laptop and Smartphone with Indoor Plant"
                className="swl-showcase-img"
              />
            </div>

            {/* Floating Statistics Card */}
            <div className="swl-stats-card">
              <div className="swl-stat-item">
                <div className="swl-stat-icon-wrap">
                  <img src="/swl-assets/users-icon.png" alt="Clients" />
                </div>
                <div className="swl-stat-content">
                  <span className="swl-stat-val">10+</span>
                  <span className="swl-stat-label">Happy Clients</span>
                </div>
              </div>

              <div className="swl-stat-divider" />

              <div className="swl-stat-item">
                <div className="swl-stat-icon-wrap">
                  <img src="/swl-assets/stack-icon.png" alt="Projects" />
                </div>
                <div className="swl-stat-content">
                  <span className="swl-stat-val">20+</span>
                  <span className="swl-stat-label">Projects Delivered</span>
                </div>
              </div>

              <div className="swl-stat-divider" />

              <div className="swl-stat-item">
                <div className="swl-stat-icon-wrap">
                  <img src="/swl-assets/shield-icon.png" alt="Satisfaction" />
                </div>
                <div className="swl-stat-content">
                  <span className="swl-stat-val">100%</span>
                  <span className="swl-stat-label">Satisfaction</span>
                </div>
              </div>

              <div className="swl-stat-divider" />

              <div className="swl-stat-item">
                <div className="swl-stat-icon-wrap">
                  <img src="/swl-assets/bolt-icon.png" alt="Delivery" />
                </div>
                <div className="swl-stat-content">
                  <span className="swl-stat-val">5 Days</span>
                  <span className="swl-stat-label">Delivery</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ EXACT SWL SERVICES SECTION ═══════════ */}
      <section className="swl-services-section" id="services">
        <div className="swl-services-container">
          {/* Header */}
          <div className="swl-services-header">
            <div className="swl-tag-row">
              <span className="swl-tag-line" />
              <span>OUR SERVICES</span>
              <span className="swl-tag-line" />
            </div>
            <h2 className="swl-services-title">
              Complete Digital Solutions for Your Business
            </h2>
            <p className="swl-services-sub">
              From websites to mobile apps and digital growth, we provide everything you need to go online and scale.
            </p>
          </div>

          {/* 4 Service Cards */}
          <div className="swl-services-grid">
            {/* Card 1: Website Development */}
            <div
              className="swl-service-card"
              style={{ cursor: "pointer" }}
              onClick={() => openContactModal("Website Development")}
            >
              <div className="swl-service-left">
                <div className="swl-service-icon-box">
                  <img src="/swl-assets/laptop-service-icon.png" alt="Website Development" />
                </div>
                <div className="swl-service-text">
                  <h3 className="swl-service-name">Website Development</h3>
                  <p className="swl-service-desc">Modern, responsive and high-performance websites.</p>
                </div>
              </div>
              <div className="swl-service-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </div>
            </div>

            {/* Card 2: Android App Development */}
            <div
              className="swl-service-card"
              style={{ cursor: "pointer" }}
              onClick={() => openContactModal("Android App Development")}
            >
              <div className="swl-service-left">
                <div className="swl-service-icon-box">
                  <img src="/swl-assets/mobile-service-icon.png" alt="Android App Development" />
                </div>
                <div className="swl-service-text">
                  <h3 className="swl-service-name">Android App Development</h3>
                  <p className="swl-service-desc">Custom Android apps for your business or idea.</p>
                </div>
              </div>
              <div className="swl-service-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </div>
            </div>

            {/* Card 3: SEO & Digital Growth */}
            <div
              className="swl-service-card"
              style={{ cursor: "pointer" }}
              onClick={() => openContactModal("SEO & Digital Growth")}
            >
              <div className="swl-service-left">
                <div className="swl-service-icon-box">
                  <img src="/swl-assets/growth-service-icon.png" alt="SEO & Digital Growth" />
                </div>
                <div className="swl-service-text">
                  <h3 className="swl-service-name">SEO & Digital Growth</h3>
                  <p className="swl-service-desc">Improve your online visibility and get more customers.</p>
                </div>
              </div>
              <div className="swl-service-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </div>
            </div>

            {/* Card 4: Business Branding */}
            <div
              className="swl-service-card"
              style={{ cursor: "pointer" }}
              onClick={() => openContactModal("Business Branding")}
            >
              <div className="swl-service-left">
                <div className="swl-service-icon-box">
                  <img src="/swl-assets/layers-service-icon.png" alt="Business Branding" />
                </div>
                <div className="swl-service-text">
                  <h3 className="swl-service-name">Business Branding</h3>
                  <p className="swl-service-desc">Logo, UI/UX and complete digital branding solutions.</p>
                </div>
              </div>
              <div className="swl-service-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

      {/* ═══════════ WHY PATNA BUSINESSES CHOOSE US & EVERYTHING INCLUDED ═══════════ */}
      <section className="section" style={{ background: "var(--white)", padding: "70px 0" }}>
        <div className="container">
          {/* Why Patna Businesses Choose Smart Web Lens (with image collage) */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "40px", alignItems: "center", marginBottom: "45px" }}>
            <div style={{ borderRadius: "16px", overflow: "hidden", border: "1px solid var(--border)", boxShadow: "var(--shadow)" }}>
              <img 
                src="/smart-web-lens-services.webp" 
                alt="Sleek e-commerce, mobile app, and software services illustration by Smart Web Lens" 
                title="Smart Web Lens Services Ecosystem"
                style={{ width: "100%", height: "auto", display: "block" }} 
              />
            </div>
            <div>
              <h3 style={{ fontFamily: "var(--font-head)", fontSize: "24px", color: "var(--text-dark)", marginBottom: "16px", fontWeight: "800" }}>
                Why Patna Businesses Choose Smart Web Lens
              </h3>
              <p style={{ color: "var(--text-mid)", lineHeight: "1.75", marginBottom: "16px" }}>
                As the leading <strong>Website Development Company in Patna</strong>, <strong>Smart Web Lens</strong> bridges the gap between premium design aesthetics and robust cloud engineering. We specialize in building responsive architectures tailored for high conversion rates.
              </p>
              <p style={{ color: "var(--text-mid)", lineHeight: "1.75" }}>
                Whether you need a custom corporate platform or an interactive e-commerce store with unified UPI gateway systems, our experienced local developers deliver top-tier platforms. We write clean code using React, Next.js, and secure backend servers (PostgreSQL, MongoDB).
              </p>
            </div>
          </div>
          <div className="section-header center">
            <div className="section-tag">Everything Included</div>
            <h2 className="section-title">What You Get in the ₹9,999 Package</h2>
            <p className="section-sub">Every feature listed below is included — no hidden charges, no surprises.</p>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon-wrap">🌐</div>
              <h4>5 Professional Pages</h4>
              <p>Home, About, Services, Gallery, Contact — fully customized for your brand.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon-wrap">📱</div>
              <h4>Android App (₹5,000 value)</h4>
              <p>Your business installed on customers&apos; phones. Boost repeat visits by 3×.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon-wrap">🌍</div>
              <h4>Free Domain + Hosting</h4>
              <p>www.yourbusiness.com — 1 year FREE, 99.9% uptime guaranteed.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon-wrap">⚡</div>
              <h4>Super Fast Loading (&lt;2 sec)</h4>
              <p>Google loves fast sites — rank higher and convert more customers.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon-wrap">🔒</div>
              <h4>Free SSL Security</h4>
              <p>Secure padlock on your site — build trust and protect customer data.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon-wrap">📧</div>
              <h4>5 Business Emails</h4>
              <p>info@yourbusiness.com — look professional and trustworthy from day one.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ ABOUT SMART WEB LENS SECTION (Expanded & Rich) ═══════════ */}
      <section className="section" id="about" style={{ background: "var(--bg-light)", padding: "88px 0" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "48px", alignItems: "center" }}>
            <div>
              <div className="section-tag">About Smart Web Lens</div>
              <h2 style={{ fontFamily: "var(--font-head)", fontSize: "clamp(26px, 4vw, 36px)", color: "var(--text-dark)", fontWeight: "800", marginBottom: "20px", lineHeight: "1.2" }}>
                Who We Are & What We Do
              </h2>
              <p style={{ color: "var(--text-mid)", lineHeight: "1.8", marginBottom: "20px" }}>
                <strong>Smart Web Lens</strong> is proud to act as the primary technological cornerstone for forward-thinking brands in Eastern India. Our team of experienced local engineers operates from Bailey Road, Patna, delivering robust web design and applications across the business hubs of Patna and Bihar.
              </p>
              <p style={{ color: "var(--text-mid)", lineHeight: "1.8", marginBottom: "24px" }}>
                We believe that a professional website should generate continuous revenue, not just look static. That is why <strong>Smart Web Lens</strong> integrates frictionless WhatsApp call-to-actions, unified UPI local payment options, and secure database connections to turn cold web traffic into warm customer leads.
              </p>
              
              {/* REQUIREMENT 8: Internal Linking Strategy blueprint */}
              <div style={{ padding: "16px 20px", background: "var(--white)", borderRadius: "12px", border: "1px solid var(--border)", marginBottom: "24px" }}>
                <h5 style={{ fontFamily: "var(--font-head)", fontSize: "14px", fontWeight: "700", color: "var(--text-dark)", margin: "0 0 8px 0" }}>🔗 Contextual Search Authority Links:</h5>
                <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "13px", color: "var(--text-mid)" }}>
                  <li style={{ marginBottom: "6px" }}><Link href="/website-development-company-patna" style={{ color: "var(--teal)", fontWeight: "600", textDecoration: "none" }}>Website Development Company in Patna</Link></li>
                  <li style={{ marginBottom: "6px" }}><Link href="/mobile-app-development-company-patna" style={{ color: "var(--teal)", fontWeight: "600", textDecoration: "none" }}>Mobile App Development Company in Patna</Link></li>
                  <li style={{ marginBottom: "6px" }}><Link href="/web-design-company-patna" style={{ color: "var(--teal)", fontWeight: "600", textDecoration: "none" }}>Web Design Company in Patna</Link></li>
                  <li><Link href="/software-development-company-patna" style={{ color: "var(--teal)", fontWeight: "600", textDecoration: "none" }}>Software Development Company in Patna</Link></li>
                </ul>
              </div>

              <button className="btn-cta-call" onClick={() => openContactModal("General Inquiry")} style={{ border: "none", cursor: "pointer" }}>
                Get Free Consultation
              </button>
            </div>

            {/* REQUIREMENT 9: smart-web-lens-team.webp Image SEO */}
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              <div style={{ borderRadius: "22px", overflow: "hidden", border: "1px solid var(--border)", boxShadow: "var(--shadow)" }}>
                <img 
                  src="/smart-web-lens-team.webp" 
                  alt="Professional web designers and software engineers collaborating at Smart Web Lens office in Patna Bihar" 
                  title="Smart Web Lens Tech Team"
                  style={{ width: "100%", height: "auto", display: "block" }} 
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div style={{ background: "var(--white)", padding: "16px", borderRadius: "12px", border: "1px solid var(--border)", textAlign: "center" }}>
                  <h3 style={{ margin: "0 0 4px 0", fontSize: "24px", color: "var(--teal)" }}>10+</h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--text-mid)" }}>Websites Delivered</p>
                </div>
                <div style={{ background: "var(--white)", padding: "16px", borderRadius: "12px", border: "1px solid var(--border)", textAlign: "center" }}>
                  <h3 style={{ margin: "0 0 4px 0", fontSize: "24px", color: "var(--teal)" }}>4.9★</h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--text-mid)" }}>Client Rating</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ INDUSTRIES ═══════════ */}
      <section className="section" style={{ background: "var(--bg)" }}>
        <div className="container">
          <div className="section-header center">
            <div className="section-tag">Industries We Serve</div>
            <h2 className="section-title">We&apos;ve Worked Across Multiple Industries</h2>
          </div>
          <div className="industries-grid">
            <div className="industry-chip"><span>🏠</span><span>Real Estate</span></div>
            <div className="industry-chip"><span>🎓</span><span>Education</span></div>
            <div className="industry-chip"><span>🏥</span><span>Healthcare</span></div>
            <div className="industry-chip"><span>🏨</span><span>Hospitality</span></div>
            <div className="industry-chip"><span>💰</span><span>Finance</span></div>
            <div className="industry-chip"><span>🚗</span><span>Transport</span></div>
            <div className="industry-chip"><span>🛍️</span><span>eCommerce</span></div>
            <div className="industry-chip"><span>🎉</span><span>Events</span></div>
            <div className="industry-chip"><span>🍽️</span><span>Food & Dining</span></div>
            <div className="industry-chip"><span>🛠️</span><span>Services</span></div>
          </div>
        </div>
      </section>

      {/* ═══════════ TECH STACK ═══════════ */}
      <section className="section tech-section">
        <div className="container">
          <div className="section-header center">
            <div className="section-tag">Technology Stack</div>
            <h2 className="section-title">Powered by Modern Tech</h2>
            <p className="section-sub">We use cutting-edge technologies to build scalable, fast, and maintainable websites and apps.</p>
          </div>
          <div className="tech-row">
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" alt="React" />React</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" alt="Node.js" />Node.js</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mongodb/mongodb-original.svg" alt="MongoDB" />MongoDB</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/php/php-original.svg" alt="PHP" />PHP</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg" alt="MySQL" />MySQL</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg" alt="Tailwind" />Tailwind</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg" alt="Next.js" className="dark:invert" />Next.js</div>
            <div className="tech-chip"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/laravel/laravel-original.svg" alt="Laravel" />Laravel</div>
          </div>
        </div>
      </section>

      {/* ═══════════ PRICING ═══════════ */}
      <section className="section pricing-section" id="pricing">
        <div className="container">
          <div className="section-header center">
            <div className="section-tag">Simple Pricing</div>
            <h2 className="section-title">Simple Packages — Made for Growth</h2>
            <p className="section-sub">Clear pricing, no hidden fees. Call us to get started instantly.</p>
          </div>

          <div className="pricing-grid">
            {/* Basic */}
            <div className="pricing-card">
              <div className="plan-name">Basic Plan</div>
              <div className="plan-price"><s>₹12,999</s> ₹9,999</div>
              <div className="plan-desc">Perfect for new businesses going online fast.</div>
              <ul className="plan-features">
                <li>Android App (basic)</li>
                <li>Unlimited pages</li>
                <li>Responsive (mobile-friendly)</li>
                <li>Free Domain & Hosting (1 year)</li>
                <li>SSL Certificate</li>
                <li>Payment Gateway</li>
                <li>Basic SEO Setup</li>
                <li>24/7 Support</li>
              </ul>
              <a href="tel:+917070174487" className="btn-plan">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                Call to Start
              </a>
            </div>

            {/* Standard (featured) */}
            <div className="pricing-card featured">
              <div className="featured-badge">⭐ Most Popular — 3 Slots Left</div>
              <div className="plan-name">Standard Plan</div>
              <div className="plan-price"><s>₹15,999</s> ₹14,999</div>
              <div className="plan-desc">Built for growing businesses and online stores.</div>
              <ul className="plan-features">
                <li>Advanced Android App</li>
                <li>Unlimited pages</li>
                <li>Speed & SEO optimization</li>
                <li>Free Domain & Hosting (1 year)</li>
                <li>Advanced Security</li>
                <li>Contact Forms & Analytics</li>
                <li>Social Media Integration</li>
                <li>COD Order Option</li>
                <li>Payment Gateway</li>
                <li>SSL Certificate</li>
                <li>24/7 Support</li>
              </ul>
              <a href="tel:+917070174487" className="btn-plan">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                Call to Start
              </a>
            </div>

            {/* Premium */}
            <div className="pricing-card">
              <div className="plan-name">Premium Plan</div>
              <div className="plan-price"><s>₹34,999+</s> ₹29,999+</div>
              <div className="plan-desc">For businesses needing custom features and scale.</div>
              <ul className="plan-features">
                <li>Advanced Android App</li>
                <li>Unlimited pages</li>
                <li>Ecommerce / Custom features</li>
                <li>Free Domain & Hosting (1 year)</li>
                <li>COD Order Option</li>
                <li>Advanced Security</li>
                <li>Multi-Vendor Listing</li>
                <li>Advanced Analytics Dashboard</li>
                <li>Payment Gateway</li>
                <li>SSL Certificate</li>
                <li>24/7 Support</li>
              </ul>
              <a href="tel:+917070174487" className="btn-plan">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                Call to Start
              </a>
            </div>
          </div>

          <div className="custom-box">
            <div>
              <h4>Need Custom Requirements?</h4>
              <p>Tailored web + Android app solutions · API integrations · Dashboards · Unique features<br />We scope it fast over a quick call.</p>
            </div>
            <a href="tel:+917070174487" className="btn-plan" style={{ width: "auto", padding: "14px 30px", whiteSpace: "nowrap" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              Call for Custom Quote
            </a>
          </div>
        </div>
      </section>

      {/* ═══════════ MEET THE TEAM ═══════════ */}
      {/* <section className="section team-section" id="team">
        <div className="container">
          <div className="section-header center">
            <div className="section-tag">Meet the Team</div>
            <h2 className="section-title">Meet Our Engineers</h2>
            <p className="section-sub">Our passionate team works together to bring creative ideas to life and deliver meaningful results.</p>
          </div>
          <div className="team-grid">
            // Vivek Kumar
            <div className="team-card">
              <div className="team-avatar-wrapper">
                <img src="/IMG_6840.jpg" alt="Vivek Kumar" className="team-avatar" />
              </div>
              <h3>Vivek Kumar</h3>
              <p>Founder and CEO</p>
            </div>

            // Ayush Kumar
            <div className="team-card">
              <div className="team-avatar-wrapper">
                <img src="/ayush.jpg" alt="Ayush Kumar" className="team-avatar" />
              </div>
              <h3>Ayush Kumar</h3>
              <p>Co- Founder</p>
            </div>

            // Rahul Gop
            <div className="team-card">
              <div className="team-avatar-wrapper">
                <img src="/rahulgop.jpg?v=3" alt="Rahul Gop" className="team-avatar" />
              </div>
              <h3>Rahul Gop</h3>
              <p>Co- Founder</p>
            </div>
          </div>
        </div>
      </section> */}

      {/* ═══════════ TESTIMONIALS SECTION (Requirement 6) ═══════════ */}
      <section className="section testimonials" id="testimonials" style={{ background: "var(--white)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "88px 0" }}>
        <div className="container">
          <div className="section-header center">
            <div className="section-tag">Client Reviews</div>
            <h2 className="section-title">What Clients Say About Smart Web Lens</h2>
            <p className="section-sub">See how we help businesses in Patna, Bihar, and across India skyrocket their digital revenue.</p>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "32px", marginTop: "40px" }}>
            <div style={{ background: "var(--bg-light)", border: "1px solid var(--border)", padding: "30px", borderRadius: "16px", boxShadow: "var(--shadow)", fontStyle: "italic", position: "relative" }}>
              <span style={{ fontSize: "64px", color: "var(--teal)", opacity: "0.15", position: "absolute", top: "10px", left: "20px", fontFamily: "Georgia, serif" }}>“</span>
              <p style={{ margin: "20px 0 16px 0", color: "var(--text-mid)", lineHeight: "1.8", zIndex: 1, position: "relative" }}>
                &ldquo;Smart Web Lens built a highly responsive website and dynamic Android application for my school in Patna Boring Road. Their express 5-day delivery was flawless, and our online admission inquiries grew 3&times; in a few months. Easily the best website development company in Patna!&rdquo;
              </p>
              <h5 style={{ margin: 0, fontStyle: "normal", fontWeight: "800", color: "var(--text-dark)", textAlign: "right" }}>
                - Anand Kumar, School Principal
              </h5>
            </div>

            <div style={{ background: "var(--bg-light)", border: "1px solid var(--border)", padding: "30px", borderRadius: "16px", boxShadow: "var(--shadow)", fontStyle: "italic", position: "relative" }}>
              <span style={{ fontSize: "64px", color: "var(--teal)", opacity: "0.15", position: "absolute", top: "10px", left: "20px", fontFamily: "Georgia, serif" }}>“</span>
              <p style={{ margin: "20px 0 16px 0", color: "var(--text-mid)", lineHeight: "1.8", zIndex: 1, position: "relative" }}>
                &ldquo;Outstanding local support from Smart Web Lens! They designed a secure custom billing database and CRM software for our retail pharmacy clinic on Bailey Road. Database setup was incredibly smooth, fast, and extremely safe.&rdquo;
              </p>
              <h5 style={{ margin: 0, fontStyle: "normal", fontWeight: "800", color: "var(--text-dark)", textAlign: "right" }}>
                - Ritesh Prasad, Pharmacy Director
              </h5>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ FAQ ═══════════ */}
      <section className="section faq-section" id="faq">
        <div className="container">
          <div className="section-header center">
            <div className="section-tag">FAQs</div>
            <h2 className="section-title">Frequently Asked Questions</h2>
            <p className="section-sub">Still have questions? Call us — we&apos;ll answer in under 2 minutes.</p>
          </div>
          <div className="faq-list">
            {faqItems.map((item, idx) => (
              <div key={idx} className={`faq-item ${activeFaqIndex === idx ? "open" : ""}`}>
                <div className="faq-q" onClick={() => setActiveFaqIndex(activeFaqIndex === idx ? null : idx)}>
                  {item.q}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
                <div className="faq-a">{item.a}</div>
              </div>
            ))}

            <div style={{ textAlign: "center", marginTop: "32px" }}>
              <a href="tel:+917070174487" className="btn-plan" style={{ width: "auto", padding: "14px 36px" }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                Call Now for Quick Answers
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ CTA BANNER ═══════════ */}
      <section className="cta-banner">
        <div className="container">
          <h2>Ready to Launch Your Business Online?</h2>
          <p>Get a free digital business consultation from Smart Web Lens. Start in 24 hours. Pay 50% only after you love it.</p>
          <div className="cta-btns">
            <a href="tel:+917070174487" className="btn-cta-call">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              Call Now — Speak to a Developer
            </a>
            <button className="btn-cta-contact" onClick={() => openContactModal("Website Development")}>
              Contact Form 📨
            </button>
          </div>
          <p style={{ color: "rgba(255,255,255,.5)", fontSize: "13px", marginTop: "20px" }}>Safe: your contact number is never shared with third parties.</p>
        </div>
      </section>

      {/* ═══════════ FOOTER ═══════════ */}
      <footer>
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <img src="/swl2.PNG?v=3" alt="Smart Web Lens Logo" style={{ height: "44px", width: "auto" }} />
              <p>Smart Web Lens builds fast, modern, and highly affordable websites and Android apps. Get your business online in just 5 days.</p>
            </div>
            <div className="footer-col">
              <h5>Quick Links</h5>
              <ul>
                <li><a href="#">Home</a></li>
                <li><a href="#services">Services</a></li>
                <li><a href="#about">About</a></li>
                {/* <li><a href="#team">Team</a></li> */}
                <li><a href="#faq">FAQ</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h5>Services</h5>
              <ul>
                <li><Link href="/website-development-company-patna">Website Development</Link></li>
                <li><Link href="/mobile-app-development-company-patna">Mobile App Development</Link></li>
                <li><Link href="/web-design-company-patna">Web Design</Link></li>
                <li><Link href="/ecommerce-website-development-company-patna">E-Commerce Development</Link></li>
                <li><Link href="/software-development-company-patna">Software Development</Link></li>
              </ul>
            </div>
            <div className="footer-col footer-contact">
              <h5>Contact Smart Web Lens</h5>
              <ul>
                <li>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3 4.18 2 2 0 0 1 4.9 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.91 9.91a16 16 0 0 06.29 6.29l1.18-1.18a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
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
            <span>© 2027 Smart Web Lens. All rights reserved.</span>
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <a href="tel:+917070174487" style={{ color: "#009F91", textDecoration: "none", fontWeight: "600", fontSize: "14px" }}>+91 70701 74487</a>
              <span style={{ color: "rgba(255,255,255,0.3)" }}>•</span>
              <button
                onClick={() => openContactModal("General Inquiry")}
                style={{ background: "none", border: "none", color: "#ffffff", cursor: "pointer", fontWeight: "600", fontSize: "14px", padding: 0 }}
                onMouseOver={(e) => (e.currentTarget.style.color = "#009F91")}
                onMouseOut={(e) => (e.currentTarget.style.color = "#ffffff")}
              >
                Contact Us
              </button>
            </div>
            <div className="social-links">
              {/* WhatsApp */}
              <a href="https://wa.me/917070174487" className="social-link" aria-label="WhatsApp">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
              </a>
              {/* Facebook */}
              <a
                href="https://www.facebook.com/p/Smart-Web-Lens-61594070811110/"
                target="_blank"
                rel="noopener noreferrer"
                className="social-link"
                aria-label="Facebook"
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" />
                </svg>
              </a>
              {/* Instagram */}
              <a
                href="https://www.instagram.com/smartweblens/"
                target="_blank"
                rel="noopener noreferrer"
                className="social-link"
                aria-label="Instagram"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              {/* LinkedIn */}
              <a
                href="https://www.linkedin.com/company/smartweblens/"
                target="_blank"
                rel="noopener noreferrer"
                className="social-link"
                aria-label="LinkedIn"
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* ═══════════ FLOATING WHATSAPP ═══════════ */}
      <a href="https://wa.me/917070174487" className="floating-wa" aria-label="Chat on WhatsApp">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      </a>

      {/* ═══════════ CONTACT MODAL (ORIGINAL COMPLETE FORM) ═══════════ */}
      <div
        id="contactModal"
        className={`modal-overlay ${isModalOpen ? "open" : ""}`}
        onClick={(e) => {
          if (e.target.id === "contactModal") setIsModalOpen(false);
        }}
        style={{
          display: isModalOpen ? "flex" : "none",
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          background: "rgba(0, 0, 0, 0.55)",
          backdropFilter: "blur(6px)",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
        }}
      >
        <div
          className="modal-box"
          style={{
            background: "#ffffff",
            borderRadius: "24px",
            maxWidth: "520px",
            width: "100%",
            padding: "32px",
            boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
            border: "1px solid #f1f5f9",
            position: "relative",
            animation: "slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
            boxSizing: "border-box",
          }}
        >
          <button
            onClick={() => setIsModalOpen(false)}
            aria-label="Close modal"
            style={{
              position: "absolute",
              top: "18px",
              right: "18px",
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              background: "#f1f5f9",
              border: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#475569",
              fontSize: "16px",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = "#e2e8f0";
              e.currentTarget.style.color = "#0f172a";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = "#f1f5f9";
              e.currentTarget.style.color = "#475569";
            }}
          >
            ✕
          </button>

          <div style={{ marginBottom: "20px" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 12px",
                borderRadius: "9999px",
                background: "#DDF7F3",
                color: "#075B62",
                fontSize: "12px",
                fontWeight: "700",
                marginBottom: "10px",
              }}
            >
              🚀 5-Day Express Delivery
            </div>
            <h3
              style={{
                fontSize: "24px",
                fontWeight: "800",
                color: "#102033",
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              Get Your Website in 5 Days
            </h3>
            <p
              style={{
                fontSize: "14px",
                color: "#536174",
                marginTop: "6px",
                marginBottom: 0,
              }}
            >
              Fill in your details and our team will get in touch with you within 30 minutes.
            </p>
          </div>

          <form id="contactForm" onSubmit={handleFormSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#102033", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
                Your Name
              </label>
              <input
                type="text"
                id="formName"
                name="name"
                required
                placeholder="e.g. Rahul Sharma"
                style={{
                  width: "100%",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                  outline: "none",
                  background: "#ffffff",
                  color: "#102033",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#102033", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
                  Phone Number (WhatsApp)
                </label>
                <input
                  type="tel"
                  id="formPhone"
                  name="phone"
                  required
                  placeholder="+91 98765 43210"
                  style={{
                    width: "100%",
                    padding: "10px 16px",
                    borderRadius: "12px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    outline: "none",
                    background: "#ffffff",
                    color: "#102033",
                    boxSizing: "border-box",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#102033", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
                  Email Address
                </label>
                <input
                  type="email"
                  id="formEmail"
                  name="email"
                  required
                  placeholder="rahul@example.com"
                  style={{
                    width: "100%",
                    padding: "10px 16px",
                    borderRadius: "12px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    outline: "none",
                    background: "#ffffff",
                    color: "#102033",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#102033", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
                Service Required
              </label>
              <select
                id="formService"
                name="service"
                value={selectedService}
                onChange={(e) => setSelectedService(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                  background: "#ffffff",
                  color: "#102033",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="Website Development">Website Development (₹9,999)</option>
                <option value="Android App Development">Android App Development</option>
                <option value="SEO & Digital Growth">SEO & Digital Growth</option>
                <option value="Business Branding">Business Branding</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#102033", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
                Message / Requirements
              </label>
              <textarea
                id="formMessage"
                name="message"
                rows={3}
                placeholder="Briefly describe your business or idea..."
                style={{
                  width: "100%",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                  outline: "none",
                  resize: "none",
                  background: "#ffffff",
                  color: "#102033",
                  boxSizing: "border-box",
                }}
              />
            </div>

            {formStatus.error && (
              <div style={{ color: "#b91c1c", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px", padding: "9px 12px", fontSize: "12.5px" }}>
                {formStatus.error}
              </div>
            )}

            {formStatus.success && (
              <div style={{ color: "#075B62", background: "#DDF7F3", border: "1px solid #99f6e4", borderRadius: "10px", padding: "9px 12px", fontSize: "12.5px", fontWeight: 600 }}>
                Thank you! Your inquiry has been received by our team.
              </div>
            )}

            <div style={{ paddingTop: "6px", display: "flex", gap: "12px" }}>
              <button
                type="submit"
                disabled={formStatus.submitting}
                style={{
                  flex: 1,
                  background: "#075B62",
                  color: "#ffffff",
                  padding: "12px 20px",
                  borderRadius: "9999px",
                  fontWeight: "600",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  border: "none",
                  cursor: formStatus.submitting ? "not-allowed" : "pointer",
                  opacity: formStatus.submitting ? 0.7 : 1,
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                  transition: "all 0.2s",
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = "#009F91")}
                onMouseOut={(e) => (e.currentTarget.style.background = "#075B62")}
              >
                <span>{formStatus.submitting ? "Submitting..." : "Submit Inquiry"}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
              <a
                href="tel:+917070174487"
                style={{
                  padding: "12px 20px",
                  borderRadius: "9999px",
                  border: "1px solid #cbd5e1",
                  color: "#075B62",
                  fontWeight: "600",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  textDecoration: "none",
                  transition: "all 0.2s",
                  background: "#ffffff",
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = "#DDF7F3")}
                onMouseOut={(e) => (e.currentTarget.style.background = "#ffffff")}
              >
                <span>📞 Call Now</span>
              </a>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
