"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Phone, ArrowRight, ChevronDown, Menu, X } from "lucide-react";

export default function Navbar({ onContactClick }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? "py-2 bg-white/80 backdrop-blur-md shadow-sm" : "py-3 sm:py-5"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav className="bg-white/95 backdrop-blur-md rounded-full px-4 sm:px-6 py-2.5 sm:py-3 shadow-[0_4px_25px_rgba(0,0,0,0.06)] border border-slate-100 flex items-center justify-between transition-all">
          {/* Left: Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <img
              src="/swl-assets/logo.png"
              alt="Smart Web Lens"
              className="h-9 sm:h-10 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Center: Desktop Navigation Links */}
          <ul className="hidden md:flex items-center gap-1 lg:gap-2">
            <li>
              <Link
                href="/"
                className="bg-[#075B62] hover:bg-[#009F91] text-white px-5 py-2 rounded-full font-semibold text-sm transition-all duration-200 shadow-sm"
              >
                Home
              </Link>
            </li>

            <li
              className="relative"
              onMouseEnter={() => setServicesDropdownOpen(true)}
              onMouseLeave={() => setServicesDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setServicesDropdownOpen(!servicesDropdownOpen)}
                className="flex items-center gap-1 px-4 py-2 text-[#102033] hover:text-[#009F91] font-semibold text-sm transition-colors"
              >
                <span>Services</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    servicesDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Dropdown Menu */}
              {servicesDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <a
                    href="#services"
                    onClick={() => setServicesDropdownOpen(false)}
                    className="block px-4 py-2.5 text-sm text-[#102033] hover:bg-[#DDF7F3] hover:text-[#075B62] font-medium transition-colors"
                  >
                    Website Development
                  </a>
                  <a
                    href="#services"
                    onClick={() => setServicesDropdownOpen(false)}
                    className="block px-4 py-2.5 text-sm text-[#102033] hover:bg-[#DDF7F3] hover:text-[#075B62] font-medium transition-colors"
                  >
                    Android App Development
                  </a>
                  <a
                    href="#services"
                    onClick={() => setServicesDropdownOpen(false)}
                    className="block px-4 py-2.5 text-sm text-[#102033] hover:bg-[#DDF7F3] hover:text-[#075B62] font-medium transition-colors"
                  >
                    SEO & Digital Growth
                  </a>
                  <a
                    href="#services"
                    onClick={() => setServicesDropdownOpen(false)}
                    className="block px-4 py-2.5 text-sm text-[#102033] hover:bg-[#DDF7F3] hover:text-[#075B62] font-medium transition-colors"
                  >
                    Business Branding
                  </a>
                </div>
              )}
            </li>

            <li>
              <a
                href="#about"
                className="px-4 py-2 text-[#102033] hover:text-[#009F91] font-semibold text-sm transition-colors"
              >
                About
              </a>
            </li>

            <li>
              <a
                href="#pricing"
                className="px-4 py-2 text-[#102033] hover:text-[#009F91] font-semibold text-sm transition-colors"
              >
                Pricing
              </a>
            </li>

            <li>
              <Link
                href="/blog"
                className="px-4 py-2 text-[#102033] hover:text-[#009F91] font-semibold text-sm transition-colors"
              >
                Blog
              </Link>
            </li>
          </ul>

          {/* Right: Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Phone button */}
            <a
              href="tel:+918228985946"
              className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-[#075B62] hover:bg-[#DDF7F3] hover:border-[#009F91] transition-all shadow-sm"
              aria-label="Call Smart Web Lens"
              title="Call us: +91 82289 85946"
            >
              <Phone className="w-4 h-4 fill-current" />
            </a>

            {/* Contact Us button */}
            <button
              onClick={onContactClick}
              className="bg-[#075B62] hover:bg-[#009F91] text-white px-4 sm:px-5 py-2.5 rounded-full font-semibold text-sm flex items-center gap-1.5 sm:gap-2 shadow-sm transition-all duration-200 hover:shadow"
            >
              <span>Contact Us</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-[#102033] hover:bg-slate-50 transition-colors"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-2 mx-4 bg-white/95 backdrop-blur-md rounded-3xl p-5 shadow-2xl border border-slate-100 flex flex-col gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="px-4 py-2.5 rounded-xl bg-[#075B62] text-white font-semibold text-sm text-center"
          >
            Home
          </Link>
          <a
            href="#services"
            onClick={() => setMobileMenuOpen(false)}
            className="px-4 py-2 text-[#102033] font-semibold text-sm hover:text-[#009F91]"
          >
            Services
          </a>
          <a
            href="#about"
            onClick={() => setMobileMenuOpen(false)}
            className="px-4 py-2 text-[#102033] font-semibold text-sm hover:text-[#009F91]"
          >
            About
          </a>
          <a
            href="#pricing"
            onClick={() => setMobileMenuOpen(false)}
            className="px-4 py-2 text-[#102033] font-semibold text-sm hover:text-[#009F91]"
          >
            Pricing
          </a>
          <Link
            href="/blog"
            onClick={() => setMobileMenuOpen(false)}
            className="px-4 py-2 text-[#102033] font-semibold text-sm hover:text-[#009F91]"
          >
            Blog
          </Link>
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <a
              href="tel:+918228985946"
              className="flex items-center justify-center gap-2 py-2.5 rounded-full border border-slate-200 text-[#075B62] font-semibold text-sm"
            >
              <Phone className="w-4 h-4" />
              <span>+91 82289 85946</span>
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onContactClick();
              }}
              className="flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#075B62] text-white font-semibold text-sm"
            >
              <span>Contact Us</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

