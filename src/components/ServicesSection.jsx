"use client";

import { ArrowRight } from "lucide-react";

export default function ServicesSection({ onServiceSelect }) {
  const services = [
    {
      id: "web-dev",
      title: "Website Development",
      description: "Modern, responsive and high-performance websites.",
      icon: "/swl-assets/laptop-service-icon.png",
      link: "/website-development-company-patna",
    },
    {
      id: "app-dev",
      title: "Android App Development",
      description: "Custom Android apps for your business or idea.",
      icon: "/swl-assets/mobile-service-icon.png",
      link: "/mobile-app-development-company-patna",
    },
    {
      id: "seo-growth",
      title: "SEO & Digital Growth",
      description: "Improve your online visibility and get more customers.",
      icon: "/swl-assets/growth-service-icon.png",
      link: "/web-design-company-patna",
    },
    {
      id: "branding",
      title: "Business Branding",
      description: "Logo, UI/UX and complete digital branding solutions.",
      icon: "/swl-assets/layers-service-icon.png",
      link: "/software-development-company-patna",
    },
  ];

  return (
    <section id="services" className="relative pt-6 pb-16 sm:pb-24">
      {/* Background section curve decoration */}
      <div className="absolute top-0 left-0 right-0 w-full overflow-hidden pointer-events-none -z-10 opacity-70">
        <img
          src="/swl-assets/section-bg.png"
          alt=""
          className="w-full h-auto object-cover min-h-[60px]"
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          {/* Small label with horizontal line accents */}
          <div className="inline-flex items-center justify-center gap-3 mb-2.5">
            <span className="w-6 sm:w-8 h-[2px] bg-[#009F91] rounded-full" />
            <span className="text-xs font-bold text-[#009F91] tracking-widest uppercase">
              OUR SERVICES
            </span>
            <span className="w-6 sm:w-8 h-[2px] bg-[#009F91] rounded-full" />
          </div>

          {/* Main Heading */}
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102033] tracking-tight mb-3">
            Complete Digital Solutions for Your Business
          </h2>

          {/* Description */}
          <p className="text-[#536174] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-normal">
            From websites to mobile apps and digital growth, we provide everything you need to go online and scale.
          </p>
        </div>

        {/* Four Service Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {services.map((service) => (
            <div
              key={service.id}
              onClick={() => onServiceSelect && onServiceSelect(service.title)}
              className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-100/90 shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_10px_30px_rgba(0,159,145,0.12)] hover:border-[#009F91]/30 transition-all duration-300 flex items-center justify-between gap-3.5 cursor-pointer hover:-translate-y-1"
            >
              {/* Left: Icon & Text Info */}
              <div className="flex items-center gap-3.5 min-w-0">
                {/* Teal gradient icon box */}
                <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <img
                    src={service.icon}
                    alt={service.title}
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Card Title & Description */}
                <div className="flex flex-col min-w-0">
                  <h3 className="text-[#102033] font-bold text-sm sm:text-base leading-tight group-hover:text-[#009F91] transition-colors truncate">
                    {service.title}
                  </h3>
                  <p className="text-[#536174] text-xs leading-snug mt-1 font-normal line-clamp-2">
                    {service.description}
                  </p>
                </div>
              </div>

              {/* Right: Circular Arrow Button */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#DDF7F3] flex items-center justify-center text-[#075B62] group-hover:bg-[#075B62] group-hover:text-white transition-all duration-200 shrink-0">
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

