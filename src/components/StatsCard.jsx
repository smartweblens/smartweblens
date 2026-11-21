"use client";

import React from "react";

export default function StatsCard() {
  const stats = [
    {
      icon: "/swl-assets/users-icon.png",
      value: "10+",
      label: "Happy Clients",
    },
    {
      icon: "/swl-assets/stack-icon.png",
      value: "20+",
      label: "Projects Delivered",
    },
    {
      icon: "/swl-assets/shield-icon.png",
      value: "100%",
      label: "Satisfaction",
    },
    {
      icon: "/swl-assets/bolt-icon.png",
      value: "5 Days",
      label: "Delivery",
    },
  ];

  return (
    <div className="bg-white rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.06)] border border-slate-100/90 py-3 sm:py-3.5 px-4 sm:px-6 w-full max-w-xl mx-auto">
      {/* Desktop / Tablet horizontal flex layout */}
      <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-3 sm:gap-4">
        {stats.map((stat, index) => (
          <React.Fragment key={stat.label}>
            <div className="flex items-center gap-2.5 sm:gap-3 py-1">
              <div className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center shrink-0">
                <img
                  src={stat.icon}
                  alt={stat.label}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-[#102033] font-bold text-sm sm:text-base leading-tight">
                  {stat.value}
                </span>
                <span className="text-[#536174] text-[11px] sm:text-xs leading-tight font-medium">
                  {stat.label}
                </span>
              </div>
            </div>

            {/* Vertical separator between items on desktop */}
            {index < stats.length - 1 && (
              <div className="hidden sm:block w-px h-8 bg-slate-200/80 shrink-0 mx-1" />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

