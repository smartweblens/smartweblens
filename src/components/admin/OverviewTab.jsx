"use client";

import React from "react";
import {
  Users,
  GraduationCap,
  Inbox,
  FileText,
  CheckSquare,
  CalendarCheck,
  Bell,
  ArrowRight,
  Award,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { blogPosts } from "@/data/blog-posts";
import { formatDate, formatTime, todayISO, canAccess } from "@/lib/admin-store";
import {
  canPostNotices,
  isNoticeVisibleToUser,
  isUrgentNotice,
} from "@/lib/notice-utils";
import {
  isReminderDoneForUser,
  isReminderVisibleToUser,
} from "@/lib/reminder-utils";
import { mergeBlogPosts } from "@/lib/blog-utils";

const toLocalDateKey = (value) => {
  if (!value) return "";
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function OverviewTab({ db, session, onNavigate }) {
  const isSuperAdmin = session?.userType === "admin";
  const today = todayISO();
  const todayMap = db.attendance?.[today] || {};
  const presentCount = Object.values(todayMap).filter((v) => v.status === "Present").length;
  const totalStaff = (db.employees?.length || 0) + (db.interns?.length || 0);
  const myAttendanceStatus = todayMap[session?.id]?.status || "Unmarked";
  const newLeads = (db.leads || []).filter((l) => l.status === "New").length;
  const totalBlogs = mergeBlogPosts(db.blogs || [], blogPosts, { onlyPublished: false }).length;
  const openTasks = (db.tasks || []).filter((t) => t.status !== "Done").length;
  const doneTasks = (db.tasks || []).filter((t) => t.status === "Done").length;
  const taskPct =
    (db.tasks?.length || 0) > 0
      ? Math.round((doneTasks / db.tasks.length) * 100)
      : 0;
  const pendingReminders = (db.reminders || []).filter(
    (r) =>
      isReminderVisibleToUser(r, session, db) &&
      !isReminderDoneForUser(r, session?.id)
  ).length;

  const kpis = [
    {
      label: "Employees",
      value: db.employees?.length || 0,
      hint: `${(db.employees || []).filter((e) => e.status === "Active").length} active accounts`,
      icon: Users,
      tab: "employees",
    },
    {
      label: "Interns",
      value: db.interns?.length || 0,
      hint: `${(db.interns || []).filter((i) => i.status === "Active").length} currently training`,
      icon: GraduationCap,
      tab: "interns",
    },
    {
      label: "Contact Leads",
      value: db.leads?.length || 0,
      hint: `${newLeads} new inquiries`,
      icon: Inbox,
      tab: "leads",
    },
    {
      label: "Blog Posts",
      value: totalBlogs,
      hint: `${(db.blogs || []).length} added from admin`,
      icon: FileText,
      tab: "blogs",
    },
    {
      label: "Open Tasks",
      value: openTasks,
      hint: `${taskPct}% completed overall`,
      icon: CheckSquare,
      tab: "work",
    },
    {
      label: isSuperAdmin ? "Present Today" : "My Attendance Today",
      value: isSuperAdmin ? `${presentCount}/${totalStaff}` : myAttendanceStatus,
      hint: formatDate(today),
      icon: CalendarCheck,
      tab: "attendance",
    },
  ];

  // Real rolling 7-day workspace productivity calculated live from Supabase records
  const weeklyProductivity = (() => {
    const baseParts = today.split("-").map(Number);
    const baseDate = new Date(baseParts[0], baseParts[1] - 1, baseParts[2], 12, 0, 0);

    const daysList = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() - offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const dayNum = String(d.getDate()).padStart(2, "0");
      const key = `${y}-${m}-${dayNum}`;
      daysList.push({
        key,
        label: WEEKDAY_SHORT[d.getDay()],
        dateShort: `${dayNum} ${d.toLocaleString("en-US", { month: "short" })}`,
        isToday: offset === 0,
        activity: 0,
        messages: 0,
        leads: 0,
        notices: 0,
        blogs: 0,
        docs: 0,
        finance: 0,
        tasksDone: 0,
        present: 0,
        score: 0,
        totalActions: 0,
      });
    }

    const byKey = new Map(daysList.map((d) => [d.key, d]));

    const addCount = (dateValue, field, weight = 1) => {
      const k = toLocalDateKey(dateValue);
      const bucket = byKey.get(k);
      if (!bucket) return;
      bucket[field] += 1;
      bucket.totalActions += 1;
      bucket.score += weight;
    };

    for (const act of db.activity || []) addCount(act?.createdAt, "activity", 1);
    for (const msg of db.messages || []) {
      if (!msg?.deletedForEveryone) addCount(msg?.createdAt, "messages", 1);
    }
    for (const lead of db.leads || []) addCount(lead?.createdAt, "leads", 2);
    for (const not of db.notices || []) addCount(not?.createdAt, "notices", 1);
    for (const blog of db.blogs || []) addCount(blog?.updatedAt || blog?.createdAt, "blogs", 2);
    for (const doc of db.documents || []) addCount(doc?.issueDate || doc?.createdAt, "docs", 2);
    for (const inv of db.invoices || []) addCount(inv?.issueDate || inv?.createdAt, "finance", 2);
    for (const qt of db.quotations || []) addCount(qt?.issueDate || qt?.createdAt, "finance", 2);
    for (const t of db.tasks || []) {
      if (t?.status === "Done") {
        addCount(t?.completedAt || t?.updatedAt || t?.dueDate || t?.createdAt, "tasksDone", 3);
      }
    }

    for (const [dateKey, dayMap] of Object.entries(db.attendance || {})) {
      const bucket = byKey.get(dateKey);
      if (!bucket || !dayMap || typeof dayMap !== "object") continue;
      const presentToday = Object.values(dayMap).filter(
        (v) => v && (v.status === "Present" || v.status === "Half Day" || v.status === "Late")
      ).length;
      if (presentToday > 0) {
        bucket.present += presentToday;
        bucket.totalActions += presentToday;
        bucket.score += presentToday * 2;
      }
    }

    const maxScore = Math.max(0, ...daysList.map((d) => d.score));
    const bars = daysList.map((d) => ({
      ...d,
      pct: maxScore > 0 ? Math.round((d.score / maxScore) * 100) : 0,
    }));

    const totals = bars.reduce(
      (acc, d) => ({
        actions: acc.actions + d.totalActions,
        messages: acc.messages + d.messages,
        leads: acc.leads + d.leads,
        docs: acc.docs + d.docs + d.finance,
      }),
      { actions: 0, messages: 0, leads: 0, docs: 0 }
    );

    return { bars, totals, maxScore };
  })();

  const quickActions = [
    { label: "New Blog Post", tab: "blogs", icon: FileText },
    { label: "Generate Certificate", tab: "documents", icon: Award },
    { label: "Open Team Chat", tab: "chat", icon: MessageSquare },
    { label: canPostNotices(session, db) ? "Post Notice" : "View Notices", tab: "notices", icon: Bell },
    { label: "Add Employee", tab: "employees", icon: Users },
    { label: "Add Intern", tab: "interns", icon: GraduationCap },
  ].filter((a) => canAccess(session, a.tab));

  return (
    <div>
      {/* Welcome Banner */}
      <div
        className="swld-card"
        style={{
          marginBottom: 20,
          background: "var(--d-card)",
          borderColor: "var(--d-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <Sparkles size={14} style={{ color: "var(--d-teal)" }} />
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-teal-text)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              {session?.role || "Workspace"}
            </span>
          </div>
          <h2 style={{ fontFamily: "var(--font-head)", fontSize: 22, fontWeight: 800, color: "var(--d-heading)" }}>
            Welcome back, {session?.name || "Admin"}
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--d-muted)", marginTop: 4 }}>
            {newLeads} new leads, {pendingReminders} pending reminders, and {openTasks} active tasks need attention.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {quickActions.slice(0, 3).map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                type="button"
                className="swld-btn swld-btn-primary swld-btn-sm"
                onClick={() => onNavigate(a.tab)}
              >
                <Icon size={14} />
                {a.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="swld-kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon;
          const allowed = canAccess(session, k.tab);
          return (
            <div
              key={k.label}
              className="swld-kpi"
              style={{ cursor: allowed ? "pointer" : "default" }}
              onClick={() => allowed && onNavigate(k.tab)}
            >
              <div>
                <div className="swld-kpi-label">{k.label}</div>
                <div className="swld-kpi-value">{k.value}</div>
                <div className="swld-kpi-hint">{k.hint}</div>
              </div>
              <div className="swld-kpi-icon">
                <Icon size={21} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts + Quick Links */}
      <div className="swld-grid-split" style={{ marginBottom: 18 }}>
        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">Weekly Workspace Productivity</div>
              <div className="swld-card-sub">
                Live activity from last 7 days ({weeklyProductivity.totals.actions} total actions)
              </div>
            </div>
            <span className="swld-badge swld-badge-success">{taskPct}% Tasks Done</span>
          </div>
          <div className="swld-chart-bars">
            {weeklyProductivity.bars.map((day) => {
              const tip = [
                `${day.label}, ${day.dateShort}`,
                `${day.totalActions} total actions`,
                day.messages ? `${day.messages} msgs` : "",
                day.present ? `${day.present} present` : "",
                day.tasksDone ? `${day.tasksDone} tasks done` : "",
                day.leads ? `${day.leads} leads` : "",
                day.docs + day.finance ? `${day.docs + day.finance} docs/finance` : "",
                day.activity ? `${day.activity} logs` : "",
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <div key={day.key} className="swld-bar-col" title={tip}>
                  <div
                    style={{
                      fontSize: 10.5,
                      color: day.isToday ? "var(--d-teal-text)" : "var(--d-subtle)",
                      fontWeight: 700,
                    }}
                  >
                    {day.totalActions > 0 ? `${day.pct}%` : "0%"}
                  </div>
                  <div
                    className="swld-bar"
                    style={{
                      height: `${day.pct > 0 ? Math.max(8, day.pct) : 2}%`,
                      opacity: day.totalActions > 0 ? (day.isToday ? 1 : 0.85) : 0.25,
                    }}
                  />
                  <div
                    style={{
                      fontSize: 11.5,
                      color: day.isToday ? "var(--d-heading)" : "var(--d-muted)",
                      fontWeight: day.isToday ? 800 : 600,
                    }}
                  >
                    {day.label}
                  </div>
                  <div style={{ fontSize: 9.5, color: "var(--d-subtle)", marginTop: -2 }}>
                    {day.dateShort.split(" ")[0]}
                  </div>
                </div>
              );
            })}
          </div>
          <div
            style={{
              marginTop: 12,
              paddingTop: 10,
              borderTop: "1px solid var(--d-border)",
              display: "flex",
              flexWrap: "wrap",
              gap: 14,
              fontSize: 11.5,
              color: "var(--d-muted)",
            }}
          >
            <span>
              <strong style={{ color: "var(--d-heading)" }}>{weeklyProductivity.totals.messages}</strong> chat msgs
            </span>
            <span>
              <strong style={{ color: "var(--d-heading)" }}>{weeklyProductivity.totals.leads}</strong> leads
            </span>
            <span>
              <strong style={{ color: "var(--d-heading)" }}>{weeklyProductivity.totals.docs}</strong> docs/invoices
            </span>
            {weeklyProductivity.maxScore === 0 && (
              <span style={{ color: "var(--d-subtle)" }}>
                No activity recorded in the last 7 days yet.
              </span>
            )}
          </div>
        </div>

        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">Quick Actions</div>
              <div className="swld-card-sub">Shortcuts based on your assigned access</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: 10 }}>
            {quickActions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.label}
                  type="button"
                  className="swld-btn swld-btn-ghost"
                  style={{ justifyContent: "space-between", padding: "12px 14px" }}
                  onClick={() => onNavigate(a.tab)}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <Icon size={15} style={{ color: "var(--d-teal)" }} />
                    {a.label}
                  </span>
                  <ArrowRight size={14} />
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--d-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
              <span style={{ color: "var(--d-muted)", fontWeight: 600 }}>Sprint Completion</span>
              <span style={{ color: "var(--d-teal-text)", fontWeight: 800 }}>
                {doneTasks}/{db.tasks?.length || 0} Done
              </span>
            </div>
            <div className="swld-progress">
              <span style={{ width: `${taskPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Notices + Recent Activity */}
      <div className="swld-grid-2">
        <div className="swld-card">
          <div className="swld-card-head">
            <div className="swld-card-title">Latest Notices</div>
            {canAccess(session, "notices") && (
              <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => onNavigate("notices")}>
                View All
              </button>
            )}
          </div>
          {(db.notices || [])
            .filter((n) => isNoticeVisibleToUser(n, session, db))
            .slice(0, 3)
            .map((n) => (
            <div
              key={n.id}
              style={{
                padding: "12px 0",
                borderBottom: "1px solid var(--d-border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span className={`swld-badge ${isUrgentNotice(n) ? "swld-badge-danger" : "swld-badge-info"}`}>
                  {n.category}
                </span>
                <strong style={{ fontSize: 13.5, color: "var(--d-heading)" }}>{n.title}</strong>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--d-muted)", lineHeight: 1.5 }}>{n.body}</p>
            </div>
          ))}
        </div>

        <div className="swld-card">
          <div className="swld-card-head">
            <div className="swld-card-title">Recent Activity</div>
            {canAccess(session, "activity") && (
              <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => onNavigate("activity")}>
                Audit Log
              </button>
            )}
          </div>
          {(db.activity || []).slice(0, 5).map((act) => (
            <div
              key={act.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 0",
                borderBottom: "1px solid var(--d-border)",
                fontSize: 12.5,
              }}
            >
              <div>
                <span className="swld-badge swld-badge-neutral" style={{ marginRight: 8 }}>
                  {act.type}
                </span>
                <span style={{ color: "var(--d-text)" }}>{act.message}</span>
              </div>
              <span style={{ color: "var(--d-subtle)", whiteSpace: "nowrap", fontSize: 11.5 }}>
                {formatTime(act.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

