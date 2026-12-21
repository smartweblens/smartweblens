"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Trash2, Edit3, ExternalLink, X, Eye } from "lucide-react";
import { blogPosts as staticPosts } from "@/data/blog-posts";
import { slugify, uid, updateAdminDB } from "@/lib/admin-store";

const CATEGORIES = [
  "Web Development",
  "App Development",
  "SEO",
  "Design Tips",
  "Business Growth",
];

const EMPTY_BLOG = {
  title: "",
  slug: "",
  category: "Web Development",
  author: "",
  readTime: "5 min read",
  image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80",
  excerpt: "",
  content: "",
  status: "Published",
};

export default function BlogTab({ db, session, notify }) {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_BLOG, author: session?.name || "Admin" });

  const combined = useMemo(() => {
    const custom = (db.blogs || []).map((b) => ({ ...b, isCustom: true }));
    const builtIn = staticPosts.map((b) => ({
      ...b,
      status: "Published",
      isCustom: false,
    }));
    const list = [...custom, ...builtIn];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.author || "").toLowerCase().includes(q)
    );
  }, [db.blogs, search]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY_BLOG, author: session?.name || "Admin" });
    setModalOpen(true);
  };

  const openEdit = (post) => {
    setEditingId(post.id);
    setForm({
      title: post.title,
      slug: post.slug,
      category: post.category,
      author: post.author,
      readTime: post.readTime,
      image: post.image,
      excerpt: post.excerpt,
      content: post.content,
      status: post.status || "Published",
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.excerpt.trim()) return;
    const finalSlug = slugify(form.slug || form.title);
    const publishDate = new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const htmlContent = form.content.includes("<")
      ? form.content
      : form.content
          .split("\n\n")
          .filter(Boolean)
          .map((p) => `<p>${p.trim()}</p>`)
          .join("\n");

    if (editingId) {
      updateAdminDB(
        (prev) => ({
          ...prev,
          blogs: (prev.blogs || []).map((b) =>
            b.id === editingId
              ? { ...b, ...form, slug: finalSlug, content: htmlContent }
              : b
          ),
        }),
        { actor: session?.name, type: "Blog", message: `Updated blog post "${form.title}".` }
      );
      notify("Blog post updated!");
    } else {
      updateAdminDB(
        (prev) => ({
          ...prev,
          blogs: [
            {
              id: uid("blog"),
              ...form,
              slug: finalSlug,
              publishDate,
              authorColor: "#009f91",
              content: htmlContent || `<p>${form.excerpt}</p>`,
              createdAt: new Date().toISOString(),
            },
            ...(prev.blogs || []),
          ],
        }),
        { actor: session?.name, type: "Blog", message: `Published blog post "${form.title}".` }
      );
      notify(`Blog "${form.title}" saved (${form.status})!`);
    }
    setModalOpen(false);
  };

  const toggleStatus = (post) => {
    const nextStatus = post.status === "Published" ? "Draft" : "Published";
    updateAdminDB(
      (prev) => ({
        ...prev,
        blogs: (prev.blogs || []).map((b) =>
          b.id === post.id ? { ...b, status: nextStatus } : b
        ),
      }),
      { actor: session?.name, type: "Blog", message: `Marked "${post.title}" as ${nextStatus}.` }
    );
    notify(`Status changed to ${nextStatus}`);
  };

  const handleDelete = (post) => {
    updateAdminDB(
      (prev) => ({
        ...prev,
        blogs: (prev.blogs || []).filter((b) => b.id !== post.id),
      }),
      { actor: session?.name, type: "Blog", message: `Deleted blog post "${post.title}".` }
    );
    notify("Blog post deleted");
  };

  return (
    <div>
      <div className="swld-card">
        <div className="swld-card-head">
          <div>
            <div className="swld-card-title">Blog Manager</div>
            <div className="swld-card-sub">
              Publish new articles — published posts appear live on <Link href="/blog" target="_blank" style={{ color: "var(--d-teal-text)", textDecoration: "underline" }}>/blog</Link>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Link href="/blog" target="_blank" className="swld-btn swld-btn-ghost swld-btn-sm">
              <ExternalLink size={14} /> View Live Blog
            </Link>
            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={openNew}>
              <Plus size={15} /> Create Post
            </button>
          </div>
        </div>

        <div className="swld-toolbar">
          <div className="swld-search-wrap">
            <Search size={15} />
            <input
              className="swld-input"
              placeholder="Search title, author, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="swld-badge swld-badge-teal">
            {(db.blogs || []).length} Admin Posts · {staticPosts.length} Built-in
          </span>
        </div>

        <div className="swld-table-wrap">
          <table className="swld-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Author</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {combined.map((post) => (
                <tr key={post.id || post.slug}>
                  <td>
                    <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{post.title}</div>
                    <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>/blog/{post.slug}</div>
                  </td>
                  <td>
                    <span className="swld-badge swld-badge-info">{post.category}</span>
                  </td>
                  <td>{post.author}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{post.publishDate}</td>
                  <td>
                    {post.isCustom ? (
                      <button
                        type="button"
                        onClick={() => toggleStatus(post)}
                        className={`swld-badge ${post.status === "Published" ? "swld-badge-success" : "swld-badge-warn"}`}
                        style={{ border: "none", cursor: "pointer" }}
                      >
                        {post.status}
                      </button>
                    ) : (
                      <span className="swld-badge swld-badge-neutral">Built-in</span>
                    )}
                  </td>
                  <td>
                    <div className="swld-row-actions">
                      <Link
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        title="Preview Post"
                      >
                        <Eye size={13} />
                      </Link>
                      {post.isCustom && (
                        <>
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            onClick={() => openEdit(post)}
                            title="Edit"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            className="swld-btn swld-btn-danger swld-btn-sm"
                            onClick={() => handleDelete(post)}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="swld-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="swld-modal" onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">{editingId ? "Edit Blog Post" : "Create New Blog Post"}</div>
              <button type="button" className="swld-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="swld-form-grid">
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Post Title *</label>
                  <input
                    className="swld-input"
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        title: e.target.value,
                        slug: editingId ? form.slug : slugify(e.target.value),
                      })
                    }
                    placeholder="e.g. Top 5 SEO Strategies for Patna Businesses"
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">URL Slug</label>
                  <input
                    className="swld-input"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Category</label>
                  <select
                    className="swld-select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Author Name</label>
                  <input
                    className="swld-input"
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Status</label>
                  <select
                    className="swld-select"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option>Published</option>
                    <option>Draft</option>
                  </select>
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Cover Image URL</label>
                  <input
                    className="swld-input"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                  />
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Short Excerpt *</label>
                  <textarea
                    className="swld-textarea"
                    required
                    style={{ minHeight: 70 }}
                    value={form.excerpt}
                    onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                    placeholder="Summary shown on the blog listing card..."
                  />
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Full Article Content (plain paragraphs or HTML)</label>
                  <textarea
                    className="swld-textarea"
                    style={{ minHeight: 150 }}
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    placeholder="Write your full article here..."
                  />
                </div>
              </div>
              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="swld-btn swld-btn-primary">
                  {editingId ? "Save Changes" : "Publish Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

