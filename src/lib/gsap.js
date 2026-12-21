"use client";

import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { CustomEase } from "gsap/CustomEase";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { SplitText } from "gsap/SplitText";

let isRegistered = false;

if (typeof window !== "undefined" && !isRegistered) {
  gsap.registerPlugin(
    useGSAP,
    CustomEase,
    DrawSVGPlugin,
    ScrollTrigger,
    ScrollToPlugin,
    SplitText
  );

  // Signature smooth cinematic ease inspired by editorial WebGL showcases
  CustomEase.create("swlCinematic", "0.22, 1, 0.36, 1");
  CustomEase.create("swlSnap", "0.16, 1, 0.3, 1");

  isRegistered = true;
}

export {
  gsap,
  useGSAP,
  CustomEase,
  DrawSVGPlugin,
  ScrollTrigger,
  ScrollToPlugin,
  SplitText,
};
