"use client";

import { toJpeg, toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const sanitizeFilename = (name = "document") =>
  String(name)
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const renderElementToPdf = async (
  element,
  {
    filename = "SmartWebLens-Document.pdf",
    orientation = "portrait", // "portrait" | "landscape"
    marginMm = 8,
    captureWidth = null, // Optional fixed px width (e.g. 1122 for exact A4 landscape)
    captureHeight = null, // Optional fixed px height (e.g. 793 for exact A4 landscape)
    pixelRatio = 2.2,
    imageFormat = "png", // "png" | "jpeg"
    jpegQuality = 0.86,
  } = {}
) => {
  if (!element) {
    throw new Error("Document preview is not ready yet.");
  }

  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const finalName = filename.toLowerCase().endsWith(".pdf")
    ? `${sanitizeFilename(filename.slice(0, -4))}.pdf`
    : `${sanitizeFilename(filename)}.pdf`;

  const waitForImages = async (container) => {
    const imgs = Array.from(container.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener("load", res, { once: true });
          img.addEventListener("error", res, { once: true });
        });
      })
    );
  };

  // Multi-page A4 export support (e.g. 3-page Employee Offer Letter / 2-page Intern Offer Letter)
  const pageNodes = Array.from(element.querySelectorAll(".swld-pdf-page"));
  if (pageNodes.length > 0) {
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const a4W = orientation === "landscape" ? 1122 : 794;
    const a4H = orientation === "landscape" ? 793 : 1123;
    const useJpeg = imageFormat === "jpeg";

    for (let i = 0; i < pageNodes.length; i++) {
      const host = document.createElement("div");
      host.style.position = "fixed";
      host.style.left = "-99999px";
      host.style.top = "0";
      host.style.width = `${a4W}px`;
      host.style.height = `${a4H}px`;
      host.style.background = "#ffffff";
      host.style.zIndex = "-1";
      host.style.overflow = "hidden";

      const clone = pageNodes[i].cloneNode(true);
      clone.style.width = `${a4W}px`;
      clone.style.height = `${a4H}px`;
      clone.style.minHeight = `${a4H}px`;
      clone.style.maxHeight = `${a4H}px`;
      clone.style.boxShadow = "none";
      clone.style.border = "none";
      clone.style.borderRadius = "0";
      clone.style.margin = "0";
      clone.style.transform = "none";

      host.appendChild(clone);
      document.body.appendChild(host);

      try {
        await waitForImages(clone);
        const commonOpts = {
          pixelRatio,
          backgroundColor: "#ffffff",
          cacheBust: true,
          width: a4W,
          height: a4H,
        };
        const dataUrl = useJpeg
          ? await toJpeg(clone, { ...commonOpts, quality: jpegQuality })
          : await toPng(clone, { ...commonOpts, quality: 1 });

        if (i > 0) pdf.addPage("a4", orientation);
        pdf.addImage(
          dataUrl,
          useJpeg ? "JPEG" : "PNG",
          0,
          0,
          pageW,
          pageH,
          undefined,
          "FAST"
        );
      } finally {
        if (host.parentNode) host.parentNode.removeChild(host);
      }
    }

    return { pdf, finalName };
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
    await waitForImages(targetEl);

    const commonOpts = {
      pixelRatio,
      backgroundColor: "#ffffff",
      cacheBust: true,
      width: captureWidth || undefined,
      height: captureHeight || undefined,
    };

    const useJpeg = imageFormat === "jpeg";
    const dataUrl = useJpeg
      ? await toJpeg(targetEl, { ...commonOpts, quality: jpegQuality })
      : await toPng(targetEl, { ...commonOpts, quality: 1 });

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

    pdf.addImage(
      dataUrl,
      useJpeg ? "JPEG" : "PNG",
      offsetX,
      offsetY,
      drawW,
      drawH,
      undefined,
      "FAST"
    );

    return { pdf, finalName };
  } finally {
    if (wrapper && wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
};

/**
 * Directly downloads a DOM element as a clean PDF with NO browser header/footer,
 * NO timestamp, NO URL, and NO page-number chrome.
 */
export const downloadElementAsPdf = async (element, options = {}) => {
  const { pdf, finalName } = await renderElementToPdf(element, {
    ...options,
    pixelRatio: options.pixelRatio ?? 2.2,
    imageFormat: options.imageFormat ?? "png",
  });
  pdf.save(finalName);
  return finalName;
};

/**
 * Renders a DOM element to a compact, crisp PDF and returns its base64 string
 * for emailing as an attachment (keeps payload well within serverless limits).
 */
export const generateElementPdfBase64 = async (element, options = {}) => {
  const { pdf, finalName } = await renderElementToPdf(element, {
    ...options,
    pixelRatio: options.pixelRatio ?? 1.8,
    imageFormat: options.imageFormat ?? "jpeg",
    jpegQuality: options.jpegQuality ?? 0.86,
  });
  const dataUri = pdf.output("datauristring");
  const base64 = String(dataUri || "").split(",")[1] || "";
  return { base64, filename: finalName };
};
