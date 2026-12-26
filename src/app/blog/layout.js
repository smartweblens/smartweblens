import React from "react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import "./blog.css";

export default function BlogLayout({ children }) {
  return (
    <>
      <SiteHeader active="blog" />
      {children}
      <SiteFooter />
    </>
  );
}
