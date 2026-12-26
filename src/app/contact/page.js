"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send, Phone, Mail, MapPin, Sparkles, CheckCircle2 } from "lucide-react";
import { savePublicLead } from "@/lib/admin-store";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import "../blog/blog.css";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const name = formEl.name.value.trim();
    const email = formEl.email.value.trim();
    const phone = formEl.phone.value.trim();
    const projectType = formEl.projectType.value;
    const message = formEl.message.value.trim();

    setSubmitting(true);
    setSubmitError("");
    const result = await savePublicLead({
      name,
      email,
      phone,
      service: projectType,
      message,
      source: "Contact Page",
    });
    setSubmitting(false);

    if (!result.ok) {
      setSubmitError(result.error || "Failed to submit inquiry. Please try again.");
      return;
    }

    setSubmitted(true);
    formEl.reset();
  };

  return (
    <>
      <SiteHeader active="contact" />

      {/* Standalone content wrapper */}
      <div style={{ paddingTop: "88px", background: "var(--bg)" }}>
        <section className="section" style={{ padding: "72px 0 100px" }}>
          <div className="container">
            
            {/* Back link */}
            <Link 
              href="/blog" 
              className="blog-card-link"
              style={{ textDecoration: "none", marginBottom: "32px", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <ArrowLeft style={{ width: "16px", height: "16px" }} />
              Back to Blog
            </Link>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "48px", alignItems: "start" }}>
              
              {/* BRAND INFORMATION COLUMN */}
              <div>
                <div className="section-tag" style={{ background: "var(--teal-light)", color: "var(--teal)", marginBottom: "16px", display: "inline-block" }}>
                  Let&apos;s Build Together
                </div>
                <h1 style={{ fontFamily: "var(--font-head)", fontSize: "clamp(30px, 4vw, 46px)", fontWeight: "800", color: "var(--text-dark)", lineHeight: "1.2", marginBottom: "16px" }}>
                  Start Your Project
                </h1>
                <p className="section-sub" style={{ fontSize: "16px", color: "var(--text-mid)", lineHeight: "1.7", marginBottom: "40px" }}>
                  We design, build, and deploy high-converting websites and custom Android apps in just 5 working days. Tell us about your idea and start tomorrow!
                </p>

                {/* Info row widgets */}
                <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "var(--teal-light)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Phone style={{ width: "18px", height: "18px" }} />
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", fontWeight: "800", color: "var(--text-light)", textTransform: "uppercase", letterSpacing: "1px" }}>Call / WhatsApp</div>
                      <a href="tel:+917070174487" style={{ fontSize: "15px", fontWeight: "750", color: "var(--text-dark)", textDecoration: "none" }}>
                        +91 70701 74487
                      </a>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "var(--teal-light)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Mail style={{ width: "18px", height: "18px" }} />
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", fontWeight: "800", color: "var(--text-light)", textTransform: "uppercase", letterSpacing: "1px" }}>Email</div>
                      <a href="mailto:info@smartweblens.in" style={{ fontSize: "15px", fontWeight: "750", color: "var(--text-dark)", textDecoration: "none" }}>
                        info@smartweblens.in
                      </a>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "var(--teal-light)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <MapPin style={{ width: "18px", height: "18px" }} />
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", fontWeight: "800", color: "var(--text-light)", textTransform: "uppercase", letterSpacing: "1px" }}>Location</div>
                      <div style={{ fontSize: "15px", fontWeight: "750", color: "var(--text-dark)" }}>Patna, Bihar, India</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* CONTACT FORM CONTAINER (Styled exactly like Homepage Modal form) */}
              <div style={{ background: "var(--white)", border: "1px solid var(--border)", borderRadius: "22px", padding: "40px", boxShadow: "0 12px 36px rgba(52, 156, 169, 0.05)" }}>
                {submitted ? (
                  <div style={{ textAlign: "center", padding: "24px 0" }}>
                    <div style={{ width: "64px", height: "64px", borderRadius: "22px", background: "var(--teal-light)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
                      <CheckCircle2 style={{ width: "32px", height: "32px" }} />
                    </div>
                    <h3 style={{ fontFamily: "var(--font-head)", fontSize: "20px", fontWeight: "700", color: "var(--text-dark)", marginBottom: "8px" }}>
                      Inquiry Submitted!
                    </h3>
                    <p style={{ fontSize: "14px", color: "var(--text-mid)", lineHeight: "1.6", marginBottom: "24px" }}>
                      Thank you! Your request has been saved directly with our team. We will get back to you shortly.
                    </p>
                    <button 
                      onClick={() => setSubmitted(false)}
                      className="btn-plan"
                      style={{ width: "auto", padding: "12px 30px", margin: "0 auto", cursor: "pointer" }}
                    >
                      Submit Another Request
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="form-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                    {/* Name */}
                    <div className="form-group">
                      <label>Name</label>
                      <input type="text" id="name" name="name" placeholder="Your Name" required />
                    </div>
                    
                    {/* Email */}
                    <div className="form-group">
                      <label>Email</label>
                      <input type="email" id="email" name="email" placeholder="your@email.com" required />
                    </div>

                    {/* Phone */}
                    <div className="form-group">
                      <label>Phone / WhatsApp</label>
                      <input type="tel" id="phone" name="phone" placeholder="+91 XXXXX XXXXX" required />
                    </div>

                    {/* Project Type */}
                    <div className="form-group">
                      <label>Project Type</label>
                      <select 
                        name="projectType"
                        required
                        style={{ padding: "13px 16px", border: "1px solid var(--border)", borderRadius: "10px", background: "var(--bg)", fontFamily: "var(--font-body)", fontSize: "15px", color: "var(--text-dark)", outline: "none", cursor: "pointer" }}
                      >
                        <option value="Website Development">Website Development</option>
                        <option value="Mobile App Development">Mobile App Development</option>
                        <option value="Ecommerce Store Launch">Ecommerce Store Launch</option>
                        <option value="Custom Software / CRM">Custom Software / CRM</option>
                        <option value="Other Business Growth">Other Business Growth</option>
                      </select>
                    </div>

                    {/* Message details */}
                    <div className="form-group span2">
                      <label>Tell Us About Your Project</label>
                      <textarea id="message" name="message" rows="4" placeholder="Briefly describe what you'd like to build, any page count preferences, or target launch timeline..." required></textarea>
                    </div>

                    {submitError && (
                      <div className="form-group span2" style={{ color: "#b91c1c", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px", padding: "10px 14px", fontSize: "13px" }}>
                        {submitError}
                      </div>
                    )}

                    {/* Submit */}
                    <div className="form-group span2" style={{ marginTop: "12px" }}>
                      <button type="submit" disabled={submitting} className="btn-cta-call" style={{ width: "100%", border: "none", cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                        {submitting ? "Submitting..." : "Submit Inquiry"}
                        <Send style={{ width: "18px", height: "18px" }} />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <SiteFooter />
    </>
  );
}
