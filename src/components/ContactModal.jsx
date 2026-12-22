"use client";

import { useState } from "react";
import { X, Send, Phone, Check } from "lucide-react";
import { savePublicLead } from "@/lib/admin-store";

export default function ContactModal({ isOpen, onClose, defaultService = "" }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    service: defaultService || "Website Development",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    const result = await savePublicLead({
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      service: formData.service,
      message: formData.message,
      source: "Contact Modal",
    });
    setSubmitting(false);

    if (!result.ok) {
      setSubmitError(result.error || "Could not submit your inquiry. Please try again.");
      return;
    }

    setSubmitted(true);
    setFormData({
      name: "",
      email: "",
      phone: "",
      service: defaultService || "Website Development",
      message: "",
    });
    setTimeout(() => {
      setSubmitted(false);
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 relative animate-in zoom-in-95 duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DDF7F3] text-[#075B62] text-xs font-bold mb-2">
            🚀 5-Day Express Delivery
          </div>
          <h3 className="text-2xl font-extrabold text-[#102033] tracking-tight">
            Get Your Website in 5 Days
          </h3>
          <p className="text-sm text-[#536174] mt-1">
            Fill in your details below and our lead engineer will connect with you within 30 minutes.
          </p>
        </div>

        {submitted ? (
          <div className="py-8 text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-[#00B89C]/20 text-[#00B89C] flex items-center justify-center mb-3">
              <Check className="w-7 h-7" />
            </div>
            <h4 className="text-xl font-bold text-[#102033]">Thank you!</h4>
            <p className="text-sm text-[#536174] mt-1">Opening WhatsApp to connect with you...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#102033] uppercase tracking-wider mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Sharma"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#009F91] focus:ring-2 focus:ring-[#009F91]/20 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#102033] uppercase tracking-wider mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#009F91] focus:ring-2 focus:ring-[#009F91]/20 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102033] uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="rahul@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#009F91] focus:ring-2 focus:ring-[#009F91]/20 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#102033] uppercase tracking-wider mb-1.5">
                Service Required
              </label>
              <select
                value={formData.service}
                onChange={(e) => setFormData({ ...formData, service: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#009F91] focus:ring-2 focus:ring-[#009F91]/20 transition-all bg-white"
              >
                <option value="Website Development">Website Development (₹9,999)</option>
                <option value="Android App Development">Android App Development</option>
                <option value="SEO & Digital Growth">SEO & Digital Growth</option>
                <option value="Business Branding">Business Branding</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#102033] uppercase tracking-wider mb-1.5">
                Message / Requirements (Optional)
              </label>
              <textarea
                rows="3"
                placeholder="Briefly describe your project or idea..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#009F91] focus:ring-2 focus:ring-[#009F91]/20 transition-all resize-none"
              ></textarea>
            </div>

            {submitError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {submitError}
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 bg-[#075B62] hover:bg-[#009F91] disabled:opacity-60 text-white py-3 rounded-full font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
              >
                <span>{submitting ? "Submitting..." : "Submit Inquiry"}</span>
                <Send className="w-4 h-4" />
              </button>

              <a
                href="tel:+917070174487"
                className="px-5 py-3 rounded-full border border-slate-200 text-[#075B62] hover:bg-[#DDF7F3] font-semibold text-sm flex items-center justify-center gap-2 transition-all"
              >
                <Phone className="w-4 h-4" />
                <span>Call Now</span>
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

