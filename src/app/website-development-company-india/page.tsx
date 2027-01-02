import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Affordable Website Development Company in India (2027) | SmartWebLens",
  description:
    "SmartWebLens builds fast, SEO-ready websites, Android/iOS apps, e-commerce stores & custom software across India — delivered in 5 days starting at ₹9,999.",
  alternates: {
    canonical: "https://smartweblens.in/website-development-company-india",
  },
  openGraph: {
    title: "Website & App Development Company in India | SmartWebLens",
    description:
      "Modern Next.js websites, Flutter mobile apps, and custom software for startups and SMBs across India. Headquartered in Patna, Bihar. 5-day express delivery.",
    url: "https://smartweblens.in/website-development-company-india",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "https://smartweblens.in/swl2.PNG",
        width: 1200,
        height: 630,
        alt: "SmartWebLens India Web & App Development",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Website & App Development Company in India | SmartWebLens",
    description:
      "Fast, affordable, SEO-first websites and mobile apps for Indian businesses. Delivered in 5 days starting at ₹9,999.",
    images: ["https://smartweblens.in/swl2.PNG"],
  },
};

const CITIES = [
  "Patna",
  "Delhi NCR",
  "Mumbai",
  "Bengaluru",
  "Hyderabad",
  "Kolkata",
  "Pune",
  "Lucknow",
  "Ranchi",
  "Jaipur",
  "Ahmedabad",
  "Chennai",
];

const FAQS = [
  {
    q: "Can SmartWebLens build websites and apps for clients outside Patna across India?",
    a: "Yes. While SmartWebLens is headquartered in Patna, Bihar, we work with startups, clinics, retail brands, and enterprises across Delhi NCR, Mumbai, Bengaluru, Hyderabad, Kolkata, Pune, Lucknow, Ranchi, Jaipur, and all of India via structured remote sprints, live staging links, and WhatsApp/video reviews.",
  },
  {
    q: "What is the cost of website development in India with SmartWebLens in 2027?",
    a: "Our business website packages start at ₹9,999 (5-day express delivery with responsive design, SSL, domain/hosting setup for the first year, and foundational on-page SEO). Standard packages with payment gateways and app options start at ₹14,999, and custom e-commerce/ERP builds start at ₹29,999+.",
  },
  {
    q: "Which technology stack do you use for high Google rankings?",
    a: "We build primarily on Next.js, React, Node.js, PostgreSQL/Supabase, and Flutter/React Native. This gives your website fast Core Web Vitals, clean semantic HTML, structured Schema.org data, and strong mobile usability required to rank in India in 2027.",
  },
  {
    q: "How fast can my website go live?",
    a: "Standard corporate and service websites launch within 5 business days through our streamlined design-to-deployment sprint. Complex custom software and multi-vendor apps are delivered in milestone phases.",
  },
];

export default function WebsiteDevelopmentIndia() {
  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Website & Mobile App Development Services in India",
    provider: {
      "@type": "Organization",
      name: "SmartWebLens",
      url: "https://smartweblens.in/",
      logo: "https://smartweblens.in/swl2.PNG",
      telephone: "+917070174487",
      email: "info@smartweblens.in",
      sameAs: [
        "https://www.facebook.com/p/Smart-Web-Lens-61594070811110/",
        "https://www.instagram.com/smartweblens/",
        "https://www.linkedin.com/company/smartweblens/",
        "https://github.com/smartweblens",
        "https://www.justdial.com/Patna/Smart-Web-Lens-Murlichack/0612PX612-X612-260531184105-I2X9_BZDET",
        "https://www.sulekha.com/business/smart-web-lens-bailey-road-patna-contact-address",
        "https://share.google/lUIM6SiB2vrMMcDC8",
      ],
    },
    areaServed: {
      "@type": "Country",
      name: "India",
    },
    serviceType: [
      "Website Development",
      "Web Design & UI/UX",
      "Mobile App Development",
      "E-Commerce Website Development",
      "Custom Software Development",
      "Technical SEO",
    ],
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice: "9999",
      highPrice: "99999",
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://smartweblens.in/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Website Development Company in India",
        item: "https://smartweblens.in/website-development-company-india",
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <SiteHeader active="services" />

      <main style={{ background: "#ffffff", color: "#0f172a", paddingTop: "110px" }}>
        <section
          style={{
            maxWidth: "1080px",
            margin: "0 auto",
            padding: "40px 20px 56px",
          }}
        >
          <p
            style={{
              display: "inline-block",
              padding: "6px 14px",
              borderRadius: "9999px",
              background: "#e6f7f5",
              color: "#075b62",
              fontSize: "12px",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "18px",
            }}
          >
            Pan-India Web, App &amp; Software Partner · 2027
          </p>

          <h1
            style={{
              fontFamily: "var(--font-head), 'Plus Jakarta Sans', sans-serif",
              fontSize: "clamp(32px, 5vw, 52px)",
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: "-0.025em",
              color: "#0b3d5c",
              marginBottom: "18px",
              maxWidth: "820px",
            }}
          >
            Fast, SEO-Ready Website &amp; App Development Company in India
          </h1>

          <p
            style={{
              fontSize: "17px",
              lineHeight: 1.75,
              color: "#334155",
              maxWidth: "740px",
              marginBottom: "28px",
            }}
          >
            Headquartered in <strong>Patna, Bihar</strong>, SmartWebLens helps ambitious Indian
            startups, clinics, educators, retail brands, and enterprises launch high-converting
            Next.js websites, Flutter mobile apps, e-commerce stores, and custom business software
            — with transparent pricing starting at <strong>₹9,999</strong> and express{" "}
            <strong>5-day delivery</strong>.
          </p>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "40px" }}>
            <Link
              href="/contact"
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "13px 26px",
                borderRadius: "10px",
                background: "#075b62",
                color: "#ffffff",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Get Free 2027 Project Quote →
            </Link>
            <a
              href="https://wa.me/917070174487?text=Hi%20SmartWebLens%2C%20I%20want%20to%20build%20a%20website%20or%20app%20for%20my%20business."
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "13px 24px",
                borderRadius: "10px",
                border: "1.5px solid #cbd5e1",
                color: "#0f172a",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Chat on WhatsApp
            </a>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "18px",
              marginBottom: "52px",
            }}
          >
            {[
              {
                title: "5-Day Express Launch",
                desc: "Structured Next.js + React sprint from wireframe to live SSL domain in 5 working days.",
              },
              {
                title: "Built to Rank on Google",
                desc: "Clean semantic HTML, Schema.org JSON-LD, Core Web Vitals optimization, and mobile-first UX.",
              },
              {
                title: "Transparent INR Pricing",
                desc: "Clear packages starting at ₹9,999 with zero hidden renewal traps or bloated retainers.",
              },
              {
                title: "Direct Engineering Team",
                desc: "Work straight with developers & designers via live staging links, calls, and WhatsApp.",
              },
            ].map((item) => (
              <div
                key={item.title}
                style={{
                  padding: "22px",
                  borderRadius: "14px",
                  border: "1px solid #e2e8f0",
                  background: "#f8fafc",
                }}
              >
                <h2 style={{ fontSize: "17px", fontWeight: 800, color: "#0b3d5c", marginBottom: "8px" }}>
                  {item.title}
                </h2>
                <p style={{ fontSize: "14px", lineHeight: 1.65, color: "#475569", margin: 0 }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <section style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "26px", fontWeight: 800, color: "#0b3d5c", marginBottom: "14px" }}>
              Core Services Across India
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
              {[
                { href: "/website-development-company-patna", title: "Website Development", desc: "Corporate sites, portfolios, clinics, schools & high-speed landing pages." },
                { href: "/mobile-app-development-company-patna", title: "Mobile App Development", desc: "Android & iOS apps built with Flutter & React Native with admin dashboards." },
                { href: "/web-design-company-patna", title: "UI/UX & Web Design", desc: "Modern conversion-focused layouts tailored to Indian buyers." },
                { href: "/ecommerce-website-development-company-patna", title: "E-Commerce Stores", desc: "UPI/Razorpay checkout, GST invoices, inventory & order tracking." },
                { href: "/software-development-company-patna", title: "Custom Software & ERP", desc: "CRM, billing, HR payroll, inventory & workflow automation portals." },
              ].map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  style={{
                    padding: "18px",
                    borderRadius: "12px",
                    border: "1px solid #cbd5e1",
                    textDecoration: "none",
                    color: "#0f172a",
                    background: "#ffffff",
                  }}
                >
                  <div style={{ fontSize: "16px", fontWeight: 800, color: "#075b62", marginBottom: "6px" }}>
                    {s.title} →
                  </div>
                  <div style={{ fontSize: "13.5px", lineHeight: 1.6, color: "#475569" }}>{s.desc}</div>
                </Link>
              ))}
            </div>
          </section>

          <section style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#0b3d5c", marginBottom: "12px" }}>
              Serving Businesses Across Major Indian Cities
            </h2>
            <p style={{ fontSize: "14.5px", color: "#475569", marginBottom: "16px", lineHeight: 1.65 }}>
              From our engineering hub in Patna, Bihar, we collaborate smoothly with founders and
              teams across India:
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {CITIES.map((city) => (
                <span
                  key={city}
                  style={{
                    padding: "7px 14px",
                    borderRadius: "9999px",
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#0f172a",
                  }}
                >
                  {city}
                </span>
              ))}
            </div>
          </section>

          <section style={{ marginBottom: "40px" }}>
            <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#0b3d5c", marginBottom: "16px" }}>
              Frequently Asked Questions
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {FAQS.map((f) => (
                <div
                  key={f.q}
                  style={{
                    padding: "18px 20px",
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                  }}
                >
                  <h3 style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a", marginBottom: "6px" }}>
                    {f.q}
                  </h3>
                  <p style={{ fontSize: "14px", lineHeight: 1.65, color: "#475569", margin: 0 }}>
                    {f.a}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
