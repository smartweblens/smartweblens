"use client";

import { CheckCircle2, Mail } from "lucide-react";
import StatsCard from "./StatsCard";

export default function Hero({ onContactClick }) {
  return (
    <section className="relative pt-24 sm:pt-32 pb-12 sm:pb-16 overflow-hidden">
      {/* Background ambient teal decorative gradients */}
      <div className="absolute top-12 left-1/4 w-96 h-96 bg-[#009F91]/5 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-20 right-10 w-[500px] h-[500px] bg-[#DDF7F3]/40 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* ═══════════ LEFT COLUMN: Hero Copy & Value Props ═══════════ */}
          <div className="lg:col-span-6 xl:col-span-6 flex flex-col items-start text-left z-10">
            {/* Promotional badge */}
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#DDF7F3] shadow-sm text-xs font-bold text-[#102033] mb-5 transition-transform hover:scale-105">
              <span className="text-amber-400 text-sm">⚡</span>
              <span>Limited Time Offer</span>
            </div>

            {/* Main Heading */}
            <h1 className="text-4xl sm:text-5xl xl:text-[54px] font-extrabold text-[#102033] tracking-tight leading-[1.15] mb-4">
              Smart Web Lens
              <br />
              Website Ready in{" "}
              <span className="relative inline-block text-transparent bg-clip-text bg-gradient-to-r from-[#009F91] to-[#00B89C]">
                5 Days
                {/* Curved underline accent */}
                <svg
                  className="absolute -bottom-1.5 left-0 w-full overflow-visible"
                  height="8"
                  viewBox="0 0 100 8"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 6C32 1.5 68 1.5 98 6"
                    stroke="#00B89C"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <br />
              That Grows Your Business
            </h1>

            {/* Description */}
            <p className="text-[#536174] text-base sm:text-lg leading-relaxed max-w-xl mb-6 font-normal">
              We build fast, modern, and affordable websites and Android apps that give your business a premium digital presence and real growth — at an unbeatable price.
            </p>

            {/* Pricing Section */}
            <div className="flex items-center gap-3.5 sm:gap-4 mb-6">
              <span className="text-xl sm:text-2xl font-bold text-[#536174] line-through decoration-[#102033] decoration-2">
                ₹12,999
              </span>

              {/* Prominent new price badge with sparkle accents */}
              <div className="relative inline-block">
                {/* Two decorative sparkle marks */}
                <div className="absolute -top-3.5 left-2 flex gap-1 pointer-events-none">
                  <span className="w-1.5 h-3 bg-[#009F91] rounded-full rotate-[-25deg] transform block" />
                  <span className="w-1.5 h-2.5 bg-[#00B89C] rounded-full rotate-[15deg] transform translate-y-0.5 block" />
                </div>
                <div className="bg-[#009F91] text-white font-extrabold text-2xl sm:text-3xl px-6 py-2 rounded-full shadow-md shadow-[#009F91]/20 flex items-center justify-center">
                  ₹9,999
                </div>
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 sm:gap-4 w-full sm:w-auto mb-8">
              {/* Call to Get Started */}
              <a
                href="tel:+917070174487"
                className="bg-[#075B62] hover:bg-[#009F91] text-white px-6 sm:px-7 py-3 sm:py-3.5 rounded-full font-semibold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-md shadow-[#075B62]/20 hover:shadow-lg transition-all duration-200 active:scale-95"
              >
                <img
                  src="/swl-assets/rocket-icon.png"
                  alt=""
                  className="w-4 h-4 object-contain brightness-0 invert"
                />
                <span>Call to Get Started</span>
              </a>

              {/* Contact Now */}
              <button
                onClick={onContactClick}
                className="bg-white hover:bg-[#DDF7F3]/40 text-[#075B62] border-2 border-[#075B62] px-6 sm:px-7 py-3 sm:py-3.5 rounded-full font-semibold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-sm transition-all duration-200 active:scale-95"
              >
                <span>Contact Now</span>
                <Mail className="w-4 h-4 text-[#075B62]" />
              </button>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm text-[#102033] font-medium pt-2">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#00B89C] stroke-[2.5]" />
                <span>10+ Businesses Launched</span>
              </div>

              <span className="hidden sm:inline-block text-slate-300">|</span>

              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#00B89C] stroke-[2.5]" />
                <span>100% Money-Back Guarantee</span>
              </div>

              <span className="hidden sm:inline-block text-slate-300">|</span>

              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#00B89C] stroke-[2.5]" />
                <span>Start Tomorrow</span>
              </div>
            </div>
          </div>

          {/* ═══════════ RIGHT COLUMN: Premium Product Showcase ═══════════ */}
          <div className="lg:col-span-6 xl:col-span-6 relative flex flex-col items-center">
            {/* Abstract teal gradient background wave */}
            <div className="absolute -top-12 -right-8 w-72 sm:w-80 pointer-events-none opacity-85 select-none -z-0">
              <img
                src="/swl-assets/hero-bg-shape.png"
                alt=""
                className="w-full h-auto object-contain"
              />
            </div>

            {/* Device composition showcase */}
            <div className="relative w-full max-w-[540px] aspect-[540/315] flex items-end justify-center select-none z-10">
              {/* Indoor plant behind the laptop */}
              <img
                src="/swl-assets/plant.png"
                alt="Indoor Plant"
                className="absolute left-[2%] bottom-[16%] w-[22%] max-w-[120px] z-10 drop-shadow-md transition-transform duration-500 hover:scale-105"
              />

              {/* Modern laptop mockup */}
              <img
                src="/swl-assets/laptop-mockup.png"
                alt="Smart Web Lens Website on Laptop"
                className="relative z-20 w-[81%] max-w-[430px] drop-shadow-2xl transition-transform duration-500 hover:scale-[1.01]"
              />

              {/* Smartphone mockup standing beside laptop */}
              <img
                src="/swl-assets/mobile-mockup.png"
                alt="Smart Web Lens Website on Mobile"
                className="absolute right-[1%] bottom-[6%] w-[19%] max-w-[100px] z-30 drop-shadow-xl transition-transform duration-500 hover:-translate-y-1"
              />
            </div>

            {/* Floating Statistics Card underneath device mockup */}
            <div className="relative z-40 w-full mt-3 sm:-mt-3">
              <StatsCard />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

