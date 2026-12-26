"use client";

import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const sanitizeFilename = (name = "document") =>
  String(name)
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Directly downloads a DOM element as a clean PDF with NO browser header/footer,
 * NO timestamp, NO URL, and NO page-number chrome.
 */
export const downloadElementAsPdf = async (
  element,
  {
    filename = "SmartWebLens-Document.pdf",
    orientation = "portrait", // "portrait" | "landscape"
    marginMm = 8,
    captureWidth = null, // Optional fixed px width (e.g. 1122 for exact A4 landscape)
    captureHeight = null, // Optional fixed px height (e.g. 793 for exact A4 landscape)
  } = {}
) => {
  if (!element) {
    throw new Error("Document preview is not ready yet.");
  }

  let targetEl = element;
  let wrapper = null;

  // If fixed PDF dimensions are provided (e.g. exact A4 landscape certificate),
  // clone off-screen at that exact aspect ratio so PDF fills edge-to-edge with zero blank sidebars.
  if (captureWidth) {
    wrapper = document.createElement("div");
    wrapper.style.position = "fixed";
    wrapper.style.left = "-99999px";
    wrapper.style.top = "0";
    wrapper.style.width = `${captureWidth}px`;
    if (captureHeight) {
      wrapper.style.height = `${captureHeight}px`;
    }
    wrapper.style.background = "#ffffff";
    wrapper.style.zIndex = "-1";
    wrapper.style.overflow = "hidden";

    const clone = element.cloneNode(true);
    clone.style.width = "100%";
    clone.style.height = captureHeight ? "100%" : "auto";
    clone.style.borderRadius = "0";
    clone.style.border = "none";
    clone.style.boxShadow = "none";
    clone.style.margin = "0";

    const scaleOuter = clone.querySelector(".swld-cert-scale-outer, .swld-a4-scale-outer");
    if (scaleOuter && captureHeight) {
      scaleOuter.style.width = `${captureWidth}px`;
      scaleOuter.style.height = `${captureHeight}px`;
      scaleOuter.style.overflow = "visible";
    }
    const scaleInner = clone.querySelector(".swld-cert-scale-inner, .swld-a4-scale-inner");
    if (scaleInner && captureHeight) {
      scaleInner.style.transform = "none";
      scaleInner.style.width = `${captureWidth}px`;
      scaleInner.style.height = `${captureHeight}px`;
    }

    const certSheet = clone.querySelector(".swld-cert-sheet");
    if (certSheet && captureHeight) {
      certSheet.style.width = "100%";
      certSheet.style.height = "100%";
      certSheet.style.minHeight = "0";
      certSheet.style.aspectRatio = "auto";
    }

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);
    targetEl = clone;
  }

  try {
    // Wait briefly for embedded images/SVG/QR to settle
    const imgs = Array.from(targetEl.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener("load", res, { once: true });
          img.addEventListener("error", res, { once: true });
        });
      })
    );

    // Render node at crisp high DPI (supports modern CSS, gradients, SVG QR, mix-blend-mode)
    const dataUrl = await toPng(targetEl, {
      quality: 1,
      pixelRatio: 2.2,
      backgroundColor: "#ffffff",
      cacheBust: true,
      width: captureWidth || undefined,
      height: captureHeight || undefined,
    });

    const pdf = new jsPDF({
      orientation,
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const maxW = pageW - marginMm * 2;
    const maxH = pageH - marginMm * 2;

    const props = pdf.getImageProperties(dataUrl);
    const ratio = Math.min(maxW / props.width, maxH / props.height);
    const drawW = props.width * ratio;
    const drawH = props.height * ratio;
    const offsetX = (pageW - drawW) / 2;
    const offsetY = orientation === "portrait" ? marginMm : (pageH - drawH) / 2;

    pdf.addImage(dataUrl, "PNG", offsetX, offsetY, drawW, drawH, undefined, "FAST");

    const finalName = filename.toLowerCase().endsWith(".pdf")
      ? `${sanitizeFilename(filename.slice(0, -4))}.pdf`
      : `${sanitizeFilename(filename)}.pdf`;

    pdf.save(finalName);
    return finalName;
  } finally {
    if (wrapper && wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
};
