"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Trash2,
  Edit3,
  ExternalLink,
  X,
  Eye,
  Upload,
  Image as ImageIcon,
  Star,
  Copy,
  FileText,
  Sparkles,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Bold,
  Monitor,
  Smartphone,
  Calendar,
  Clock,
  LayoutTemplate,
  Save,
  Globe,
  CheckCircle2,
} from "lucide-react";
import { blogPosts as staticPosts } from "@/data/blog-posts";
import {
  compressImageToDataUrl,
  flushAdminPatchNow,
  getInitials,
  slugify,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import {
  BLOG_CATEGORIES,
  DEFAULT_BLOG_COVER,
  DEFAULT_BLOG_TEMPLATES,
  calculateReadTime,
  countWordsFromHtml,
  mergeBlogPosts,
  normalizeBlogHtml,
  parseTagsInput,
  sanitizeBlogHtml,
} from "@/lib/blog-utils";

const todayDisplayDate = () =>
  new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const makeEmptyBlog = (authorName = "Admin") => ({
  title: "",
  slug: "",
  category: "Web Development",
  author: authorName,
  authorImage: "",
  authorColor: "#075b62",
  readTime: "3 min read",
  publishDate: todayDisplayDate(),
  image: DEFAULT_BLOG_COVER,
  excerpt: "",
  content: "",
  tags: "",
  metaTitle: "",
  metaDescription: "",
  featured: false,
  status: "Published",
});

function ArticlePreviewSurface({ post, device = "desktop" }) {
  const safeHtml = sanitizeBlogHtml(normalizeBlogHtml(post.content, post.excerpt));
  const tags = parseTagsInput(post.tags);
  const seoTitle = (post.metaTitle || post.title || "Untitled Article").slice(0, 65);
  const seoDesc = (post.metaDescription || post.excerpt || "Article preview description...").slice(0, 160);
  const maxWidth = device === "mobile" ? 390 : 820;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
      {/* Live Google Search Snippet Preview */}
      <div
        style={{
          width: "100%",
          maxWidth,
          borderRadius: 12,
          border: "1px solid var(--d-border)",
          background: "var(--d-bg-elev)",
          padding: "14px 16px",
        }}
      >
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 800,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "var(--d-subtle)",
            marginBottom: 8,
            display: "flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          <Globe size={11} /> Google Search Preview
        </div>
        <div style={{ fontSize: 11.5, color: "#15803d", marginBottom: 2 }}>
          https://smartweblens.in/blog/{post.slug || "your-article-slug"}
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, color: "#1d4ed8", marginBottom: 3, lineHeight: 1.3 }}>
          {seoTitle}
        </div>
        <div style={{ fontSize: 12.5, color: "var(--d-muted)", lineHeight: 1.45 }}>
          {seoDesc}
        </div>
      </div>

      {/* Rendered Article Card */}
      <article
        style={{
          width: "100%",
          maxWidth,
          borderRadius: 16,
          overflow: "hidden",
          border: "1px solid var(--d-border)",
          background: "#ffffff",
          color: "#0f172a",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
        }}
      >
        <div style={{ position: "relative", aspectRatio: device === "mobile" ? "16 / 10" : "21 / 9", background: "#f1f5f9", overflow: "hidden" }}>
          {post.image ? (
            <img
              src={post.image}
              alt={post.title || "Cover preview"}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
              No cover image uploaded
            </div>
          )}
          <div style={{ position: "absolute", top: 14, left: 14, display: "flex", gap: 6 }}>
            <span
              style={{
                background: "rgba(255,255,255,0.95)",
                color: "#075b62",
                fontSize: 11,
                fontWeight: 800,
                padding: "4px 10px",
                borderRadius: 999,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              {post.category || "Web Development"}
            </span>
            {post.featured && (
              <span
                style={{
                  background: "#f59e0b",
                  color: "#ffffff",
                  fontSize: 11,
                  fontWeight: 800,
                  padding: "4px 10px",
                  borderRadius: 999,
                }}
              >
                Featured
              </span>
            )}
          </div>
        </div>

        <div style={{ padding: device === "mobile" ? "20px 18px 26px" : "30px 36px 36px" }}>
          <h1
            style={{
              fontFamily: "var(--font-head)",
              fontSize: device === "mobile" ? 22 : 30,
              fontWeight: 800,
              lineHeight: 1.25,
              color: "#0f172a",
              margin: "0 0 12px",
            }}
          >
            {post.title || "Your Article Title Appears Here"}
          </h1>

          {post.excerpt && (
            <p style={{ fontSize: 14.5, color: "#475569", lineHeight: 1.6, margin: "0 0 18px" }}>
              {post.excerpt}
            </p>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 16,
              paddingBottom: 16,
              marginBottom: 22,
              borderBottom: "1px solid #e2e8f0",
              fontSize: 12.5,
              color: "#64748b",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#0f172a" }}>
              {post.authorImage ? (
                <img
                  src={post.authorImage}
                  alt={post.author || "Author"}
                  style={{ width: 26, height: 26, borderRadius: "50%", objectFit: "cover", border: "1.5px solid #075b62" }}
                />
              ) : (
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    background: post.authorColor || "#075b62",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {getInitials(post.author || "SWL")}
                </span>
              )}
              {post.author || "SmartWebLens Team"}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Calendar size={13} style={{ color: "#075b62" }} />
              {post.publishDate || todayDisplayDate()}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Clock size={13} style={{ color: "#075b62" }} />
              {post.readTime || calculateReadTime(post.content)}
            </span>
          </div>

          <div
            className="swl-blog-preview-prose"
            dangerouslySetInnerHTML={{
              __html: safeHtml || "<p>Start writing your article or choose a template to see a live preview.</p>",
            }}
          />

          {tags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 26, paddingTop: 18, borderTop: "1px solid #e2e8f0" }}>
              {tags.map((t) => (
                <span
                  key={t}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: "#f1f5f9",
                    color: "#075b62",
                    fontSize: 11.5,
                    fontWeight: 700,
                  }}
                >
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

export default function BlogTab({ db, session, notify }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editorTab, setEditorTab] = useState("write"); // "write" | "templates" | "preview"
  const [editingId, setEditingId] = useState(null);
  const [editingOriginalSlug, setEditingOriginalSlug] = useState("");
  const [previewPost, setPreviewPost] = useState(null);
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [form, setForm] = useState(() => makeEmptyBlog(session?.name || "Admin"));

  const coverInputRef = useRef(null);
  const authorImgInputRef = useRef(null);
  const inlineImgInputRef = useRef(null);
  const contentAreaRef = useRef(null);

  const allPosts = useMemo(
    () => mergeBlogPosts(db.blogs || [], staticPosts, { onlyPublished: false }),
    [db.blogs]
  );

  const stats = useMemo(() => {
    const published = allPosts.filter((p) => p.status === "Published").length;
    const drafts = allPosts.filter((p) => p.status === "Draft").length;
    const featured = allPosts.filter((p) => p.featured).length;
    const custom = allPosts.filter((p) => p.isCustom).length;
    const builtIn = allPosts.filter((p) => !p.isCustom).length;
    return { total: allPosts.length, published, drafts, featured, custom, builtIn };
  }, [allPosts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPosts.filter((p) => {
      if (statusFilter === "Published" && p.status !== "Published") return false;
      if (statusFilter === "Draft" && p.status !== "Draft") return false;
      if (statusFilter === "Featured" && !p.featured) return false;
      if (statusFilter === "Admin" && !p.isCustom) return false;
      if (statusFilter === "Built-in" && p.isCustom) return false;
      if (!q) return true;
      const tagsStr = Array.isArray(p.tags) ? p.tags.join(" ") : String(p.tags || "");
      return [p.title, p.category, p.author, p.slug, p.excerpt, tagsStr]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [allPosts, search, statusFilter]);

  const customTemplates = useMemo(
    () => (Array.isArray(db.blogTemplates) ? db.blogTemplates : []),
    [db.blogTemplates]
  );

  const allTemplates = useMemo(
    () => [
      ...customTemplates.map((t) => ({ ...t, isCustom: true })),
      ...DEFAULT_BLOG_TEMPLATES.map((t) => ({ ...t, isCustom: false })),
    ],
    [customTemplates]
  );

  const wordCount = countWordsFromHtml(form.content);
  const autoReadTime = calculateReadTime(form.content);

  const openNew = (withTab = "write") => {
    setEditingId(null);
    setEditingOriginalSlug("");
    setForm(makeEmptyBlog(session?.name || "Admin"));
    setEditorTab(withTab);
    setSaveTplOpen(false);
    setModalOpen(true);
  };

  const openEdit = (post) => {
    setEditingId(post.isCustom ? post.id : null);
    setEditingOriginalSlug(post.slug || "");
    setForm({
      title: post.title || "",
      slug: post.slug || "",
      category: post.category || "Web Development",
      author: post.author || session?.name || "Admin",
      authorImage: post.authorImage || "",
      authorColor: post.authorColor || "#075b62",
      readTime: post.readTime || calculateReadTime(post.content),
      publishDate: post.publishDate || todayDisplayDate(),
      image: post.image || DEFAULT_BLOG_COVER,
      excerpt: post.excerpt || "",
      content: post.content || "",
      tags: Array.isArray(post.tags) ? post.tags.join(", ") : String(post.tags || ""),
      metaTitle: post.metaTitle || "",
      metaDescription: post.metaDescription || "",
      featured: Boolean(post.featured),
      status: post.status || "Published",
    });
    setEditorTab("write");
    setSaveTplOpen(false);
    setModalOpen(true);
  };

  const handleDuplicate = (post) => {
    const newSlug = `${slugify(post.slug || post.title)}-copy-${Date.now().toString(36).slice(-3)}`;
    const clone = {
      id: uid("blog"),
      title: `${post.title} (Copy)`,
      slug: newSlug,
      category: post.category || "Web Development",
      author: session?.name || post.author || "Admin",
      authorImage: post.authorImage || "",
      authorColor: post.authorColor || "#075b62",
      readTime: post.readTime || calculateReadTime(post.content),
      publishDate: todayDisplayDate(),
      image: post.image || DEFAULT_BLOG_COVER,
      excerpt: post.excerpt || "",
      content: post.content || "",
      tags: parseTagsInput(post.tags),
      metaTitle: post.metaTitle || "",
      metaDescription: post.metaDescription || "",
      featured: false,
      status: "Draft",
      createdAt: new Date().toISOString(),
    };
    updateAdminDB(
      (prev) => ({
        ...prev,
        blogs: [clone, ...(prev.blogs || [])],
      }),
      { actor: session?.name, type: "Blog", message: `Duplicated blog post "${post.title}" as draft.` }
    );
    flushAdminPatchNow();
    notify("Duplicated as a new Draft!");
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.excerpt.trim()) {
      notify("Please enter both title and short excerpt.");
      return;
    }

    const finalSlug = slugify(form.slug || form.title);
    if (!finalSlug) {
      notify("Please enter a valid URL slug.");
      return;
    }

    const htmlContent = normalizeBlogHtml(form.content, form.excerpt);
    const computedReadTime = form.readTime.trim() || calculateReadTime(htmlContent);
    const tagsArray = parseTagsInput(form.tags);

    const payload = {
      title: form.title.trim(),
      slug: finalSlug,
      category: form.category,
      author: form.author.trim() || session?.name || "Admin",
      authorImage: form.authorImage || "",
      authorColor: form.authorColor || "#075b62",
      readTime: computedReadTime,
      publishDate: form.publishDate.trim() || todayDisplayDate(),
      image: form.image.trim() || DEFAULT_BLOG_COVER,
      excerpt: form.excerpt.trim(),
      content: htmlContent,
      tags: tagsArray,
      metaTitle: form.metaTitle.trim(),
      metaDescription: form.metaDescription.trim(),
      featured: Boolean(form.featured),
      status: form.status || "Published",
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      updateAdminDB(
        (prev) => ({
          ...prev,
          blogs: (prev.blogs || []).map((b) =>
            b.id === editingId ? { ...b, ...payload } : b
          ),
        }),
        { actor: session?.name, type: "Blog", message: `Updated blog post "${payload.title}".` }
      );
      notify("Blog post updated!");
    } else {
      const overrideExisting = (db.blogs || []).find(
        (b) => b.slug === (editingOriginalSlug || finalSlug)
      );
      if (overrideExisting) {
        updateAdminDB(
          (prev) => ({
            ...prev,
            blogs: (prev.blogs || []).map((b) =>
              b.id === overrideExisting.id ? { ...b, ...payload } : b
            ),
          }),
          { actor: session?.name, type: "Blog", message: `Updated blog post "${payload.title}".` }
        );
        notify("Blog post updated!");
      } else {
        updateAdminDB(
          (prev) => ({
            ...prev,
            blogs: [
              {
                id: uid("blog"),
                ...payload,
                createdAt: new Date().toISOString(),
              },
              ...(prev.blogs || []),
            ],
          }),
          { actor: session?.name, type: "Blog", message: `Saved blog post "${payload.title}" (${payload.status}).` }
        );
        notify(
          payload.status === "Published"
            ? `Published "${payload.title}"!`
            : `Saved "${payload.title}" as Draft!`
        );
      }
    }
    flushAdminPatchNow();
    setModalOpen(false);
  };

  const toggleStatus = (post) => {
    const nextStatus = post.status === "Published" ? "Draft" : "Published";
    if (post.isCustom) {
      updateAdminDB(
        (prev) => ({
          ...prev,
          blogs: (prev.blogs || []).map((b) =>
            b.id === post.id ? { ...b, status: nextStatus } : b
          ),
        }),
        { actor: session?.name, type: "Blog", message: `Marked "${post.title}" as ${nextStatus}.` }
      );
    } else {
      // Save built-in override so hiding/drafting works live
      updateAdminDB(
        (prev) => ({
          ...prev,
          blogs: [
            {
              ...post,
              id: uid("blog"),
              isCustom: true,
              status: nextStatus,
              createdAt: new Date().toISOString(),
            },
            ...(prev.blogs || []),
          ],
        }),
        { actor: session?.name, type: "Blog", message: `Marked "${post.title}" as ${nextStatus}.` }
      );
    }
    flushAdminPatchNow();
    notify(`Status changed to ${nextStatus}`);
  };

  const toggleFeatured = (post) => {
    const nextFeatured = !post.featured;
    if (post.isCustom) {
      updateAdminDB((prev) => ({
        ...prev,
        blogs: (prev.blogs || []).map((b) =>
          b.id === post.id ? { ...b, featured: nextFeatured } : b
        ),
      }));
    } else {
      updateAdminDB((prev) => ({
        ...prev,
        blogs: [
          {
            ...post,
            id: uid("blog"),
            isCustom: true,
            featured: nextFeatured,
            status: "Published",
            createdAt: new Date().toISOString(),
          },
          ...(prev.blogs || []),
        ],
      }));
    }
    flushAdminPatchNow();
    notify(nextFeatured ? "Marked as Featured!" : "Removed from Featured");
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    updateAdminDB(
      (prev) => ({
        ...prev,
        blogs: (prev.blogs || []).filter((b) => b.id !== deleteTarget.id),
      }),
      { actor: session?.name, type: "Blog", message: `Deleted blog post "${deleteTarget.title}".` }
    );
    flushAdminPatchNow();
    setDeleteTarget(null);
    notify("Blog post deleted");
  };

  // Image upload handlers (auto-compressed for crisp speed & small Supabase payload)
  const handleCoverUpload = async (file) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxW: 1200,
        maxH: 720,
        mime: "image/jpeg",
        quality: 0.8,
      });
      setForm((prev) => ({ ...prev, image: dataUrl }));
      notify("Cover image uploaded!");
    } catch (err) {
      notify(err?.message || "Could not upload cover image");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleAuthorImgUpload = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxW: 180,
        maxH: 180,
        mime: "image/jpeg",
        quality: 0.82,
      });
      setForm((prev) => ({ ...prev, authorImage: dataUrl }));
      notify("Author photo uploaded!");
    } catch (err) {
      notify(err?.message || "Could not upload author photo");
    }
  };

  const insertSnippet = (snippet) => {
    const el = contentAreaRef.current;
    if (!el) {
      setForm((prev) => ({
        ...prev,
        content: prev.content ? `${prev.content}\n\n${snippet}` : snippet,
      }));
      return;
    }
    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const before = form.content.slice(0, start);
    const after = form.content.slice(end);
    const nextContent = `${before}${snippet}${after}`;
    setForm((prev) => ({
      ...prev,
      content: nextContent,
      readTime: calculateReadTime(nextContent),
    }));
    setTimeout(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleInlineImageUpload = async (file) => {
    if (!file) return;
    setUploadingInline(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxW: 1000,
        maxH: 650,
        mime: "image/jpeg",
        quality: 0.78,
      });
      const caption = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      insertSnippet(
        `\n<figure>\n  <img src="${dataUrl}" alt="${caption}" />\n  <figcaption>${caption}</figcaption>\n</figure>\n`
      );
      notify("Image inserted into article!");
    } catch (err) {
      notify(err?.message || "Could not insert image");
    } finally {
      setUploadingInline(false);
    }
  };

  const applyTemplate = (tpl) => {
    setForm((prev) => ({
      ...prev,
      category: tpl.category || prev.category,
      excerpt: prev.excerpt.trim() ? prev.excerpt : tpl.excerpt || "",
      content: tpl.content || "",
      tags: Array.isArray(tpl.tags) ? tpl.tags.join(", ") : tpl.tags || prev.tags,
      readTime: calculateReadTime(tpl.content || ""),
    }));
    setEditorTab("write");
    notify(`Applied template "${tpl.name}"!`);
  };

  const handleSaveCustomTemplate = (e) => {
    e.preventDefault();
    if (!tplName.trim() || !form.content.trim()) {
      notify("Enter a template name and add article content first.");
      return;
    }
    const newTpl = {
      id: uid("tpl"),
      name: tplName.trim(),
      category: form.category || "Web Development",
      description: tplDesc.trim() || "Custom saved blog template",
      excerpt: form.excerpt.trim(),
      tags: parseTagsInput(form.tags),
      content: form.content,
      createdAt: new Date().toISOString(),
    };
    updateAdminDB(
      (prev) => ({
        ...prev,
        blogTemplates: [newTpl, ...(prev.blogTemplates || [])],
      }),
      { actor: session?.name, type: "Blog", message: `Saved custom blog template "${newTpl.name}".` }
    );
    flushAdminPatchNow();
    setTplName("");
    setTplDesc("");
    setSaveTplOpen(false);
    notify(`Template "${newTpl.name}" saved!`);
  };

  const deleteCustomTemplate = (tplId) => {
    updateAdminDB((prev) => ({
      ...prev,
      blogTemplates: (prev.blogTemplates || []).filter((t) => t.id !== tplId),
    }));
    flushAdminPatchNow();
    notify("Custom template deleted");
  };

  return (
    <div>
      {/* Scoped styling for in-admin article preview */}
      <style>{`
        .swl-blog-preview-prose h2 {
          font-family: var(--font-head);
          font-size: 21px;
          font-weight: 800;
          color: #0f172a;
          margin: 24px 0 10px;
          line-height: 1.3;
        }
        .swl-blog-preview-prose h3 {
          font-family: var(--font-head);
          font-size: 16.5px;
          font-weight: 700;
          color: #075b62;
          margin: 18px 0 6px;
        }
        .swl-blog-preview-prose p {
          font-size: 14.5px;
          line-height: 1.75;
          color: #334155;
          margin: 0 0 14px;
        }
        .swl-blog-preview-prose ul, .swl-blog-preview-prose ol {
          padding-left: 22px;
          margin: 0 0 16px;
          color: #334155;
          font-size: 14.5px;
          line-height: 1.7;
        }
        .swl-blog-preview-prose li { margin-bottom: 6px; }
        .swl-blog-preview-prose blockquote {
          margin: 22px 0;
          padding: 14px 18px;
          border-left: 4px solid #075b62;
          background: #f8fafc;
          color: #0f172a;
          font-style: italic;
          font-size: 15px;
          line-height: 1.6;
          border-radius: 0 10px 10px 0;
        }
        .swl-blog-preview-prose img {
          max-width: 100%;
          height: auto;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          margin: 18px 0 6px;
          display: block;
        }
        .swl-blog-preview-prose figcaption {
          text-align: center;
          font-size: 12px;
          color: #64748b;
          margin-bottom: 18px;
        }
        .swl-blog-preview-prose .swl-blog-callout {
          margin: 22px 0;
          padding: 16px 18px;
          border-radius: 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-left: 4px solid #075b62;
        }
        .swl-blog-preview-prose .swl-blog-callout strong {
          display: block;
          font-size: 15px;
          color: #0f172a;
          margin-bottom: 4px;
        }
        .swl-blog-preview-prose .swl-blog-callout p {
          margin: 0;
          font-size: 13.5px;
          color: #475569;
        }
      `}</style>

      {/* Summary KPI Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        {[
          { label: "Total Posts", value: stats.total, color: "var(--d-heading)" },
          { label: "Published Live", value: stats.published, color: "#059669" },
          { label: "Drafts", value: stats.drafts, color: "#d97706" },
          { label: "Featured", value: stats.featured, color: "#075b62" },
          { label: "Saved Templates", value: allTemplates.length, color: "#475569" },
        ].map((k) => (
          <div key={k.label} className="swld-card" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--d-subtle)" }}>
              {k.label}
            </div>
            <div style={{ fontFamily: "var(--font-head)", fontSize: 24, fontWeight: 800, color: k.color, marginTop: 4 }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      <div className="swld-card">
        <div className="swld-card-head" style={{ flexWrap: "wrap", gap: 10 }}>
          <div>
            <div className="swld-card-title">Blog Manager</div>
            <div className="swld-card-sub">
              Create, upload images, use templates, preview drafts &amp; publish live to{" "}
              <Link href="/blog" target="_blank" style={{ color: "var(--d-teal-text)", textDecoration: "underline" }}>
                /blog
              </Link>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="swld-btn swld-btn-ghost swld-btn-sm"
              onClick={() => openNew("templates")}
            >
              <LayoutTemplate size={14} /> Templates
            </button>
            <Link href="/blog" target="_blank" className="swld-btn swld-btn-ghost swld-btn-sm">
              <ExternalLink size={14} /> View Live Blog
            </Link>
            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={() => openNew("write")}>
              <Plus size={15} /> Create Post
            </button>
          </div>
        </div>

        <div className="swld-toolbar" style={{ flexWrap: "wrap", gap: 10 }}>
          <div className="swld-search-wrap">
            <Search size={15} />
            <input
              className="swld-input"
              placeholder="Search title, tag, author, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="swld-tabs">
            {["All", "Published", "Draft", "Featured", "Admin", "Built-in"].map((st) => (
              <button
                key={st}
                type="button"
                className={`swld-tab ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="swld-table-wrap">
          <table className="swld-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Category</th>
                <th>Author</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 32, color: "var(--d-subtle)" }}>
                    No blog posts match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((post) => (
                  <tr key={post.id || post.slug}>
                    <td style={{ minWidth: 270 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <img
                          src={post.image || DEFAULT_BLOG_COVER}
                          alt={post.title}
                          style={{
                            width: 64,
                            height: 44,
                            borderRadius: 8,
                            objectFit: "cover",
                            border: "1px solid var(--d-border)",
                            flexShrink: 0,
                            background: "var(--d-soft)",
                          }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "var(--d-heading)", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span>{post.title}</span>
                            {post.featured && (
                              <span className="swld-badge swld-badge-warn" style={{ fontSize: 9.5, padding: "1px 6px" }}>
                                Featured
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: "var(--d-subtle)", marginTop: 2 }}>
                            /blog/{post.slug} · {post.readTime || calculateReadTime(post.content)}
                            {post.overridesBuiltIn ? " · Edited" : !post.isCustom ? " · Built-in" : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="swld-badge swld-badge-info">{post.category}</span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{post.author}</td>
                    <td style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>{post.publishDate}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => toggleStatus(post)}
                        title="Click to toggle Published / Draft"
                        className={`swld-badge ${post.status === "Published" ? "swld-badge-success" : "swld-badge-warn"}`}
                        style={{ border: "none", cursor: "pointer" }}
                      >
                        {post.status}
                      </button>
                    </td>
                    <td>
                      <div className="swld-row-actions">
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => {
                            setPreviewDevice("desktop");
                            setPreviewPost(post);
                          }}
                          title="Instant Preview (works for Draft & Published)"
                        >
                          <Eye size={13} />
                        </button>
                        {post.status === "Published" && (
                          <Link
                            href={`/blog/${post.slug}`}
                            target="_blank"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            title="Open live public URL"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => toggleFeatured(post)}
                          title={post.featured ? "Remove from Featured" : "Mark as Featured"}
                          style={{ color: post.featured ? "#d97706" : undefined }}
                        >
                          <Star size={13} fill={post.featured ? "#f59e0b" : "none"} />
                        </button>
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => openEdit(post)}
                          title="Edit Post"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => handleDuplicate(post)}
                          title="Duplicate as Draft"
                        >
                          <Copy size={13} />
                        </button>
                        {post.isCustom && (
                          <button
                            type="button"
                            className="swld-btn swld-btn-danger swld-btn-sm"
                            onClick={() => setDeleteTarget(post)}
                            title={post.overridesBuiltIn ? "Revert to Built-in" : "Delete Post"}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          handleCoverUpload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={authorImgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          handleAuthorImgUpload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={inlineImgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          handleInlineImageUpload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* Full Pro Blog Editor Modal */}
      {modalOpen && (
        <div className="swld-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div
            className="swld-modal"
            style={{ maxWidth: 980, width: "96vw", maxHeight: "92vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="swld-modal-head" style={{ flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                <div className="swld-modal-title">
                  {editingId || editingOriginalSlug ? "Edit Blog Post" : "Create Professional Blog Post"}
                </div>
                <div className="swld-tabs">
                  <button
                    type="button"
                    className={`swld-tab ${editorTab === "write" ? "active" : ""}`}
                    onClick={() => setEditorTab("write")}
                  >
                    <FileText size={12} /> Write
                  </button>
                  <button
                    type="button"
                    className={`swld-tab ${editorTab === "templates" ? "active" : ""}`}
                    onClick={() => setEditorTab("templates")}
                  >
                    <LayoutTemplate size={12} /> Templates ({allTemplates.length})
                  </button>
                  <button
                    type="button"
                    className={`swld-tab ${editorTab === "preview" ? "active" : ""}`}
                    onClick={() => setEditorTab("preview")}
                  >
                    <Eye size={12} /> Live Preview
                  </button>
                </div>
              </div>
              <button type="button" className="swld-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              style={{ display: "flex", flexDirection: "column", overflow: "hidden", flex: 1 }}
            >
              <div style={{ overflowY: "auto", paddingRight: 4, flex: 1 }}>
                {editorTab === "templates" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingBottom: 12 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "var(--d-soft)",
                        border: "1px solid var(--d-border)",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--d-heading)" }}>
                          Ready-to-Use Professional Templates
                        </div>
                        <div style={{ fontSize: 12, color: "var(--d-muted)" }}>
                          Pick a template to instantly populate headings, quotes, lists &amp; CTA blocks — or save your current post as a reusable template.
                        </div>
                      </div>
                      <button
                        type="button"
                        className="swld-btn swld-btn-primary swld-btn-sm"
                        onClick={() => setSaveTplOpen((v) => !v)}
                      >
                        <Save size={13} /> Save Current as Template
                      </button>
                    </div>

                    {saveTplOpen && (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          border: "1px solid var(--d-teal)",
                          background: "var(--d-bg-elev)",
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr auto",
                          gap: 10,
                          alignItems: "end",
                        }}
                      >
                        <div className="swld-field">
                          <label className="swld-label">Template Name *</label>
                          <input
                            className="swld-input"
                            value={tplName}
                            onChange={(e) => setTplName(e.target.value)}
                            placeholder="e.g. Monthly SEO Report"
                          />
                        </div>
                        <div className="swld-field">
                          <label className="swld-label">Short Description</label>
                          <input
                            className="swld-input"
                            value={tplDesc}
                            onChange={(e) => setTplDesc(e.target.value)}
                            placeholder="When to use this template"
                          />
                        </div>
                        <button
                          type="button"
                          className="swld-btn swld-btn-primary"
                          onClick={handleSaveCustomTemplate}
                        >
                          Save Template
                        </button>
                      </div>
                    )}

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                        gap: 12,
                      }}
                    >
                      {allTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          style={{
                            border: "1px solid var(--d-border)",
                            borderRadius: 12,
                            padding: 14,
                            background: "var(--d-bg-elev)",
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
                            <span className={`swld-badge ${tpl.isCustom ? "swld-badge-teal" : "swld-badge-info"}`}>
                              {tpl.isCustom ? "Custom" : tpl.category}
                            </span>
                            {tpl.isCustom && (
                              <button
                                type="button"
                                className="swld-icon-btn"
                                style={{ width: 26, height: 26 }}
                                onClick={() => deleteCustomTemplate(tpl.id)}
                                title="Delete custom template"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                          <div style={{ fontWeight: 800, fontSize: 14.5, color: "var(--d-heading)" }}>
                            {tpl.name}
                          </div>
                          <div style={{ fontSize: 12, color: "var(--d-muted)", lineHeight: 1.5, flex: 1 }}>
                            {tpl.description}
                          </div>
                          <button
                            type="button"
                            className="swld-btn swld-btn-primary swld-btn-sm"
                            style={{ width: "100%", justifyContent: "center" }}
                            onClick={() => applyTemplate(tpl)}
                          >
                            <Sparkles size={13} /> Use Template
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {editorTab === "preview" && (
                  <div style={{ padding: "6px 0 18px" }}>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginBottom: 12 }}>
                      <button
                        type="button"
                        className={`swld-btn swld-btn-sm ${previewDevice === "desktop" ? "swld-btn-primary" : "swld-btn-ghost"}`}
                        onClick={() => setPreviewDevice("desktop")}
                      >
                        <Monitor size={13} /> Desktop
                      </button>
                      <button
                        type="button"
                        className={`swld-btn swld-btn-sm ${previewDevice === "mobile" ? "swld-btn-primary" : "swld-btn-ghost"}`}
                        onClick={() => setPreviewDevice("mobile")}
                      >
                        <Smartphone size={13} /> Mobile
                      </button>
                    </div>
                    <ArticlePreviewSurface post={form} device={previewDevice} />
                  </div>
                )}

                {editorTab === "write" && (
                  <div className="swld-form-grid" style={{ paddingBottom: 10 }}>
                    {/* Cover Image Upload Dropzone */}
                    <div className="swld-field swld-col-span-2">
                      <label className="swld-label">Cover Image (Upload or Paste URL)</label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragActive(true);
                        }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragActive(false);
                          handleCoverUpload(e.dataTransfer.files?.[0]);
                        }}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "180px minmax(0, 1fr)",
                          gap: 14,
                          padding: 12,
                          borderRadius: 12,
                          border: `1.5px dashed ${dragActive ? "var(--d-teal)" : "var(--d-border)"}`,
                          background: "var(--d-soft)",
                          alignItems: "center",
                        }}
                      >
                        <div
                          style={{
                            width: "100%",
                            aspectRatio: "16 / 10",
                            borderRadius: 8,
                            overflow: "hidden",
                            border: "1px solid var(--d-border)",
                            background: "var(--d-bg-elev)",
                          }}
                        >
                          {form.image ? (
                            <img
                              src={form.image}
                              alt="Cover preview"
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          ) : (
                            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--d-subtle)", fontSize: 11.5 }}>
                              No image
                            </div>
                          )}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            <button
                              type="button"
                              className="swld-btn swld-btn-primary swld-btn-sm"
                              disabled={uploadingCover}
                              onClick={() => coverInputRef.current?.click()}
                            >
                              <Upload size={13} /> {uploadingCover ? "Uploading..." : "Upload Cover Image"}
                            </button>
                            {form.image && (
                              <button
                                type="button"
                                className="swld-btn swld-btn-ghost swld-btn-sm"
                                onClick={() => setForm((prev) => ({ ...prev, image: "" }))}
                              >
                                Remove
                              </button>
                            )}
                            <span style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>
                              Drag &amp; drop PNG/JPG/WebP (auto-optimized)
                            </span>
                          </div>
                          <input
                            className="swld-input"
                            placeholder="Or paste cover image URL (https://...)"
                            value={form.image.startsWith("data:") ? "" : form.image}
                            onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="swld-field swld-col-span-2">
                      <label className="swld-label">Post Title *</label>
                      <input
                        className="swld-input"
                        required
                        value={form.title}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            title: e.target.value,
                            slug: editingId || editingOriginalSlug ? prev.slug : slugify(e.target.value),
                          }))
                        }
                        placeholder="e.g. Top 5 SEO Strategies for Patna Businesses in 2026"
                      />
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">URL Slug</label>
                      <input
                        className="swld-input"
                        value={form.slug}
                        onChange={(e) => setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }))}
                        placeholder="top-5-seo-strategies"
                      />
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">Category</label>
                      <select
                        className="swld-select"
                        value={form.category}
                        onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                      >
                        {BLOG_CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">Author Name &amp; Photo</label>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          className="swld-input"
                          style={{ flex: 1 }}
                          value={form.author}
                          onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => authorImgInputRef.current?.click()}
                          title="Upload author avatar"
                        >
                          <Upload size={13} />
                        </button>
                        {form.authorImage && (
                          <img
                            src={form.authorImage}
                            alt="Author"
                            style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--d-border)" }}
                          />
                        )}
                      </div>
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">Status &amp; Date</label>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <select
                          className="swld-select"
                          value={form.status}
                          onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                        >
                          <option>Published</option>
                          <option>Draft</option>
                        </select>
                        <input
                          className="swld-input"
                          value={form.publishDate}
                          onChange={(e) => setForm((prev) => ({ ...prev, publishDate: e.target.value }))}
                          placeholder="May 28, 2026"
                        />
                      </div>
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">Tags / Keywords (comma separated)</label>
                      <input
                        className="swld-input"
                        value={form.tags}
                        onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
                        placeholder="Web Development, SEO, Patna"
                      />
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">Read Time ({wordCount} words)</label>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          className="swld-input"
                          style={{ flex: 1 }}
                          value={form.readTime}
                          onChange={(e) => setForm((prev) => ({ ...prev, readTime: e.target.value }))}
                          placeholder={autoReadTime}
                        />
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => setForm((prev) => ({ ...prev, readTime: autoReadTime }))}
                          title="Auto calculate read time"
                        >
                          Auto
                        </button>
                      </div>
                    </div>

                    <div className="swld-field swld-col-span-2">
                      <label className="swld-label">Short Excerpt *</label>
                      <textarea
                        className="swld-textarea"
                        required
                        style={{ minHeight: 68 }}
                        value={form.excerpt}
                        onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
                        placeholder="Concise summary displayed on the blog listing card and Google search preview..."
                      />
                    </div>

                    {/* Formatting Toolbar + Article Content */}
                    <div className="swld-field swld-col-span-2">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                        <label className="swld-label" style={{ margin: 0 }}>
                          Article Content (HTML or Plain Paragraphs)
                        </label>
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          style={{ padding: "3px 9px", fontSize: 11.5 }}
                          onClick={() => setEditorTab("templates")}
                        >
                          <LayoutTemplate size={12} /> Browse Templates
                        </button>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 5,
                          padding: "7px 8px",
                          borderRadius: "10px 10px 0 0",
                          border: "1px solid var(--d-border)",
                          borderBottom: "none",
                          background: "var(--d-soft)",
                        }}
                      >
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet("\n<h2>Section Heading</h2>\n")} title="Insert H2 heading">
                          <Heading2 size={13} /> H2
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet("\n<h3>Subheading</h3>\n")} title="Insert H3 subheading">
                          <Heading3 size={13} /> H3
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet("\n<p>Write your paragraph here.</p>\n")} title="Insert paragraph">
                          P
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet("<strong>bold text</strong>")} title="Insert bold text">
                          <Bold size={13} />
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet("\n<ul>\n  <li>First point</li>\n  <li>Second point</li>\n</ul>\n")} title="Insert bullet list">
                          <List size={13} />
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet("\n<ol>\n  <li>Step one</li>\n  <li>Step two</li>\n</ol>\n")} title="Insert numbered list">
                          <ListOrdered size={13} />
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet('\n<blockquote>"Insert an impactful quote here."</blockquote>\n')} title="Insert quote block">
                          <Quote size={13} /> Quote
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "4px 8px" }} onClick={() => insertSnippet('\n<div class="swl-blog-callout">\n  <strong>Key Takeaway</strong>\n  <p>Highlight an important tip or CTA message for readers.</p>\n</div>\n')} title="Insert callout box">
                          <Sparkles size={13} /> Callout
                        </button>
                        <button
                          type="button"
                          className="swld-btn swld-btn-primary swld-btn-sm"
                          style={{ padding: "4px 9px" }}
                          disabled={uploadingInline}
                          onClick={() => inlineImgInputRef.current?.click()}
                          title="Upload and insert image inside article"
                        >
                          <ImageIcon size={13} /> {uploadingInline ? "Inserting..." : "Insert Image"}
                        </button>
                      </div>

                      <textarea
                        ref={contentAreaRef}
                        className="swld-textarea"
                        style={{
                          minHeight: 220,
                          borderRadius: "0 0 10px 10px",
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                          fontSize: 12.5,
                          lineHeight: 1.6,
                        }}
                        value={form.content}
                        onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
                        placeholder="Write your article or pick a professional template from the Templates tab..."
                      />
                    </div>

                    {/* SEO Settings */}
                    <div className="swld-field">
                      <label className="swld-label">SEO Meta Title (optional)</label>
                      <input
                        className="swld-input"
                        value={form.metaTitle}
                        onChange={(e) => setForm((prev) => ({ ...prev, metaTitle: e.target.value }))}
                        placeholder="Defaults to Post Title"
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">SEO Meta Description (optional)</label>
                      <input
                        className="swld-input"
                        value={form.metaDescription}
                        onChange={(e) => setForm((prev) => ({ ...prev, metaDescription: e.target.value }))}
                        placeholder="Defaults to Short Excerpt"
                      />
                    </div>

                    <div className="swld-field swld-col-span-2">
                      <label className="swld-perm-chip" style={{ width: "fit-content" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(form.featured)}
                          onChange={(e) => setForm((prev) => ({ ...prev, featured: e.target.checked }))}
                        />
                        <span>Feature this post at the top of the blog page</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              <div className="swld-modal-foot" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost"
                  onClick={() => setEditorTab(editorTab === "preview" ? "write" : "preview")}
                >
                  <Eye size={14} /> {editorTab === "preview" ? "Back to Editor" : "Preview Article"}
                </button>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="swld-btn swld-btn-primary">
                    <CheckCircle2 size={14} />{" "}
                    {editingId || editingOriginalSlug
                      ? "Save Changes"
                      : form.status === "Published"
                      ? "Publish Post"
                      : "Save Draft"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standalone Instant Article Preview Modal (Works for Drafts & Published!) */}
      {previewPost && (
        <div className="swld-modal-backdrop" onClick={() => setPreviewPost(null)}>
          <div
            className="swld-modal"
            style={{ maxWidth: 940, width: "96vw", maxHeight: "92vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="swld-modal-head" style={{ flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div className="swld-modal-title">Live Article Preview</div>
                <span className={`swld-badge ${previewPost.status === "Published" ? "swld-badge-success" : "swld-badge-warn"}`}>
                  {previewPost.status}
                </span>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <button
                  type="button"
                  className={`swld-btn swld-btn-sm ${previewDevice === "desktop" ? "swld-btn-primary" : "swld-btn-ghost"}`}
                  onClick={() => setPreviewDevice("desktop")}
                >
                  <Monitor size={13} /> Desktop
                </button>
                <button
                  type="button"
                  className={`swld-btn swld-btn-sm ${previewDevice === "mobile" ? "swld-btn-primary" : "swld-btn-ghost"}`}
                  onClick={() => setPreviewDevice("mobile")}
                >
                  <Smartphone size={13} /> Mobile
                </button>
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  onClick={() => {
                    const target = previewPost;
                    setPreviewPost(null);
                    openEdit(target);
                  }}
                >
                  <Edit3 size={13} /> Edit
                </button>
                <button type="button" className="swld-icon-btn" onClick={() => setPreviewPost(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div style={{ overflowY: "auto", padding: "8px 4px 14px", flex: 1 }}>
              <ArticlePreviewSurface post={previewPost} device={previewDevice} />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="swld-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="swld-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">
                {deleteTarget.overridesBuiltIn ? "Revert to Built-in Post?" : "Delete Blog Post?"}
              </div>
              <button type="button" className="swld-icon-btn" onClick={() => setDeleteTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: 13.5, color: "var(--d-muted)", lineHeight: 1.6, marginBottom: 18 }}>
              {deleteTarget.overridesBuiltIn
                ? `This removes your custom edits for "${deleteTarget.title}" and restores the original built-in article.`
                : `Are you sure you want to permanently delete "${deleteTarget.title}"?`}
            </p>
            <div className="swld-modal-foot">
              <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="swld-btn swld-btn-danger" onClick={confirmDelete}>
                {deleteTarget.overridesBuiltIn ? "Revert Post" : "Delete Post"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
