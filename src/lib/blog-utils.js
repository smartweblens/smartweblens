// Shared blog formatting, SEO, template, merging, and safe HTML sanitization helpers.

export const BLOG_CATEGORIES = [
  "Web Development",
  "App Development",
  "E-Commerce",
  "Custom Software / ERP",
  "SEO",
  "Design Tips",
  "Business Growth",
  "Case Study",
  "Announcement",
];

export const DEFAULT_BLOG_COVER =
  "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80";

export const DEFAULT_BLOG_TEMPLATES = [
  {
    id: "tpl_howto",
    name: "5-Day How-To Blueprint",
    category: "Web Development",
    description: "Structured step-by-step guide with clear phases, pull-quote, and CTA.",
    excerpt:
      "A clear step-by-step breakdown showing how businesses can plan, build, and launch faster without sacrificing quality or performance.",
    tags: ["Guide", "Web Development", "Process"],
    content: `<h2>Why Most Projects Take Longer Than Needed</h2>
<p>Explain the common bottleneck your target audience faces and why a structured workflow solves it cleanly.</p>

<blockquote>
  "Speed paired with clean engineering turns ideas into live results before competitors even finish planning."
</blockquote>

<h2>Step-by-Step Blueprint</h2>
<h3>Step 1: Discovery & Planning</h3>
<p>Outline goals, audience, required pages or features, and measurable outcomes.</p>

<h3>Step 2: Visual Design & UX Structure</h3>
<p>Describe the layout system, mobile responsiveness, color hierarchy, and brand consistency.</p>

<h3>Step 3: Build, Test & Launch</h3>
<p>Cover clean coding practices, speed optimization, SEO setup, and final QA checklist.</p>

<h2>Key Takeaways</h2>
<ul>
  <li>Focus on high-impact features first for faster launch.</li>
  <li>Test mobile experience and page speed before going live.</li>
  <li>Track real conversions after launch to keep improving.</li>
</ul>

<div class="swl-blog-callout">
  <strong>Ready to launch your next project?</strong>
  <p>Reach out to the SmartWebLens team for a tailored roadmap and fast delivery timeline.</p>
</div>`,
  },
  {
    id: "tpl_casestudy",
    name: "Client Case Study",
    category: "Case Study",
    description: "Showcase client challenge, our solution, measurable results, and tech stack.",
    excerpt:
      "See how we solved a real business bottleneck with custom web and mobile technology — delivering measurable growth and smoother operations.",
    tags: ["Case Study", "Client Work", "Results"],
    content: `<h2>Client Background</h2>
<p>Introduce the client, industry, location, and what prompted them to reach out to SmartWebLens.</p>

<h2>The Challenge</h2>
<ul>
  <li>Manual workflows slowing down daily operations.</li>
  <li>Outdated digital presence failing to convert mobile visitors.</li>
  <li>Limited visibility into leads, orders, or team updates.</li>
</ul>

<h2>Our Solution</h2>
<p>Walk through the exact architecture, design system, and custom features built to address every challenge.</p>

<blockquote>
  "The new platform simplified our daily workflow and helped us respond to customers in minutes instead of hours."
</blockquote>

<h2>Measurable Results</h2>
<ul>
  <li><strong>Faster Load Time:</strong> Optimized pages loading in under 2 seconds.</li>
  <li><strong>Higher Conversions:</strong> Streamlined inquiry and checkout journey.</li>
  <li><strong>Mobile Ready:</strong> Seamless experience across desktop, tablet, and phone.</li>
</ul>

<h2>Conclusion</h2>
<p>Wrap up with the biggest lesson from the project and invite similar businesses to get in touch.</p>`,
  },
  {
    id: "tpl_listicle",
    name: "Top 5 Actionable Tips",
    category: "Business Growth",
    description: "Engaging numbered article format built for readability and social shares.",
    excerpt:
      "Five practical, proven strategies that growing businesses can apply today to boost visibility, trust, and online inquiries.",
    tags: ["Tips", "Growth", "Strategy"],
    content: `<h2>Introduction</h2>
<p>Set the stage in 2–3 concise sentences explaining why this topic matters right now for business owners.</p>

<h2>1. Start With a Mobile-First Experience</h2>
<p>Most customers discover brands on their phone first. Clear buttons, readable text, and fast images win trust immediately.</p>

<h2>2. Optimize Speed & Core Web Vitals</h2>
<p>Compress media, eliminate bloated plugins, and ensure instant page interaction so visitors never bounce.</p>

<h2>3. Build Immediate Credibility</h2>
<p>Highlight verified testimonials, project outcomes, clear contact details, and consistent brand visuals.</p>

<blockquote>
  "Clarity converts better than complexity. Every section on your website should help the visitor take the next step."
</blockquote>

<h2>4. Make Inquiry Paths Effortless</h2>
<p>Offer direct WhatsApp links, concise contact forms, and clear service pricing or consultation triggers.</p>

<h2>5. Measure & Iterate Consistently</h2>
<p>Review traffic, top-performing pages, and customer questions every month to sharpen your strategy.</p>

<h2>Final Thoughts</h2>
<p>Summarize the quick win readers can implement first this week.</p>`,
  },
  {
    id: "tpl_seo_service",
    name: "Service Spotlight & Local SEO",
    category: "SEO",
    description: "High-converting service guide optimized for regional & Google search rankings.",
    excerpt:
      "Everything businesses need to know before choosing a development partner — features, timelines, SEO essentials, and long-term support.",
    tags: ["SEO", "Patna", "Services"],
    content: `<h2>What Makes a Modern Digital Platform Stand Out?</h2>
<p>Explain how today's customers evaluate service providers online and why quality execution drives long-term ROI.</p>

<h2>Core Features Every Business Should Expect</h2>
<ol>
  <li>Responsive, accessible design across all screen sizes.</li>
  <li>Clean SEO architecture with structured data and fast loading.</li>
  <li>Secure forms, SSL encryption, and reliable hosting setup.</li>
  <li>Easy content updates and dedicated post-launch support.</li>
</ol>

<h2>Why Businesses Partner With SmartWebLens</h2>
<p>Highlight transparent communication, rapid turnaround, modern Next.js engineering, and practical ongoing guidance.</p>

<div class="swl-blog-callout">
  <strong>Need a free consultation?</strong>
  <p>Book a quick call with SmartWebLens to review your goals, timeline, and budget.</p>
</div>`,
  },
  {
    id: "tpl_announcement",
    name: "Product / Company Announcement",
    category: "Announcement",
    description: "Clean launch post for new features, milestones, partnerships, or releases.",
    excerpt:
      "We are excited to share our latest update designed to help our clients and team work faster, smarter, and with greater clarity.",
    tags: ["Update", "Launch", "SmartWebLens"],
    content: `<h2>What We Are Announcing</h2>
<p>Lead directly with the news — what launched, why you built it, and who benefits from it immediately.</p>

<h2>What Is New?</h2>
<ul>
  <li><strong>Feature Highlight 1:</strong> Brief explanation of the real benefit.</li>
  <li><strong>Feature Highlight 2:</strong> Brief explanation of improved speed or reliability.</li>
  <li><strong>Feature Highlight 3:</strong> Brief explanation of easier team or client workflow.</li>
</ul>

<blockquote>
  "Every release is driven directly by real feedback from our clients and team."
</blockquote>

<h2>What Comes Next</h2>
<p>Share a short teaser of upcoming improvements and invite feedback or early access inquiries.</p>`,
  },
];

export const countWordsFromHtml = (html = "") => {
  const plain = String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").filter(Boolean).length;
};

export const calculateReadTime = (html = "") => {
  const words = countWordsFromHtml(html);
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
};

export const normalizeBlogHtml = (raw = "", fallbackExcerpt = "") => {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return fallbackExcerpt ? `<p>${fallbackExcerpt}</p>` : "";
  }
  if (/<(p|h2|h3|ul|ol|li|blockquote|div|img|figure)\b/i.test(trimmed)) {
    return trimmed;
  }
  return trimmed
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${block.replace(/\n/g, "<br />")}</p>`)
    .join("\n");
};

export const sanitizeBlogHtml = (html = "") => {
  return String(html || "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
};

export const parseTagsInput = (raw) => {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((t) => String(t || "").trim()).filter(Boolean)));
  }
  return Array.from(
    new Set(
      String(raw || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
};

// Merge custom admin posts with static built-in posts.
// Deduplicates by slug so admin overrides ALWAYS take priority over built-in defaults.
export const mergeBlogPosts = (customBlogs = [], staticPosts = [], { onlyPublished = false } = {}) => {
  const bySlug = new Map();

  for (const post of customBlogs || []) {
    if (!post || !post.slug) continue;
    bySlug.set(post.slug, {
      ...post,
      isCustom: true,
      status: post.status || "Published",
    });
  }

  for (const post of staticPosts || []) {
    if (!post || !post.slug) continue;
    if (bySlug.has(post.slug)) {
      const existing = bySlug.get(post.slug);
      bySlug.set(post.slug, { ...existing, overridesBuiltIn: true });
    } else {
      bySlug.set(post.slug, {
        ...post,
        status: "Published",
        isCustom: false,
      });
    }
  }

  let list = Array.from(bySlug.values());
  if (onlyPublished) {
    list = list.filter((p) => p.status === "Published");
  }

  return list.sort((a, b) => {
    const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    if (featDiff !== 0) return featDiff;
    if (a.isCustom && !b.isCustom) return -1;
    if (!a.isCustom && b.isCustom) return 1;
    const ta = Date.parse(a.createdAt || a.publishDate || "") || 0;
    const tb = Date.parse(b.createdAt || b.publishDate || "") || 0;
    return tb - ta;
  });
};
