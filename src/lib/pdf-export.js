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
  } = {}
) => {
  if (!element) {
    throw new Error("Document preview is not ready yet.");
  }

  // Wait briefly for embedded images/SVG/QR to settle
  const imgs = Array.from(element.querySelectorAll("img"));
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
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 2.5,
    backgroundColor: "#ffffff",
    cacheBust: true,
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
};
