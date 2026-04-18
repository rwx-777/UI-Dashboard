/**
 * Flowstack Dashboard
 * ===================
 * Open-Source GitHub-powered Dashboard für Flowstack 2.0
 *
 * Features:
 *  - GitHub API Integration (Issues, Contributors, PRs, Repo-Info)
 *  - Workflows: Kanban-Board + Issue-Tabelle mit Filterung
 *  - Aufgaben: Geschlossene Issues
 *  - RBAC: Rollen- & Rechteverwaltung auf Basis von GitHub Contributors
 *  - Demo-Modus: Ohne PAT nutzbar
 *
 * Setup:
 *  1. npm install
 *  2. npm run dev
 *  3. GitHub PAT mit "repo" Scope eingeben (https://github.com/settings/tokens)
 *
 * Lizenz: MIT
 */

import { useState, useCallback } from "react";

// ─────────────────────────────────────────────
// KONFIGURATION
// ─────────────────────────────────────────────

/** Standard-Repository — kann im Setup-Screen überschrieben werden */
const DEFAULT_REPO = "isabelgraebe-sys/Flowstack-2.0";

/** Verfügbare Rollen im RBAC-Modul */
const ROLES = ["Admin", "Write", "Read", "Kein Zugriff"];

/** Farben je Rolle */
const ROLE_COLORS = {
  Admin: "#ff5c7a",
  Write: "#ffd166",
  Read: "#3dffa0",
  "Kein Zugriff": "#5a5f80",
};

/** Berechtigungen im RBAC-Modul */
const PERMS = [
  { name: "Issues erstellen",    desc: "Neue Workflows anlegen",    key: "create_issues"  },
  { name: "Issues schließen",    desc: "Workflows abschließen",     key: "close_issues"   },
  { name: "Labels verwalten",    desc: "Kategorisierung & Tags",    key: "manage_labels"  },
  { name: "Contributors einladen", desc: "Team erweitern",          key: "invite_users"   },
  { name: "Repo-Einstellungen",  desc: "Konfiguration ändern",      key: "repo_settings"  },
  { name: "Audit Log einsehen",  desc: "DSGVO-Protokolle lesen",    key: "audit_log"      },
];

/** Rollenmatrix: welche Rolle darf was */
const ROLE_MATRIX = [
  { label: "Issues lesen",           admin: true,  write: true,  read: true  },
  { label: "Issues erstellen",       admin: true,  write: true,  read: false },
  { label: "Issues schließen",       admin: true,  write: true,  read: false },
  { label: "Labels verwalten",       admin: true,  write: false, read: false },
  { label: "Contributors einladen",  admin: true,  write: false, read: false },
  { label: "Repo-Einstellungen",     admin: true,  write: false, read: false },
  { label: "Audit Log",              admin: true,  write: true,  read: false },
];

// ─────────────────────────────────────────────
// DEMO-DATEN (werden geladen wenn kein PAT vorhanden)
// ─────────────────────────────────────────────

const DEMO_ISSUES = [
  { id: 1, number: 42, title: "DSGVO: Verarbeitungsverzeichnis implementieren", state: "open",
    labels: [{ name: "compliance", color: "ff5c7a" }],
    user: { login: "isabel.graebe", avatar_url: "" }, created_at: "2025-03-10T10:00:00Z", assignees: [{ login: "max" }] },
  { id: 2, number: 41, title: "Multi-Tenant Datenisolierung auf DB-Ebene", state: "open",
    labels: [{ name: "feature", color: "3dffa0" }],
    user: { login: "christoph", avatar_url: "" }, created_at: "2025-03-08T09:00:00Z", assignees: [] },
  { id: 3, number: 40, title: "RBAC: Rollenmodell Admin/Write/Read", state: "open",
    labels: [{ name: "feature", color: "3dffa0" }, { name: "auth", color: "6c8fff" }],
    user: { login: "isabel.graebe", avatar_url: "" }, created_at: "2025-03-05T08:00:00Z", assignees: [{ login: "lea" }] },
  { id: 4, number: 39, title: "Audit Log: Manipulationssichere Protokollierung", state: "open",
    labels: [{ name: "bug", color: "ff5c7a" }],
    user: { login: "max.mueller", avatar_url: "" }, created_at: "2025-03-01T07:00:00Z", assignees: [] },
  { id: 5, number: 38, title: "API Gateway: Rate Limiting einbauen", state: "open",
    labels: [{ name: "enhancement", color: "ffd166" }],
    user: { login: "christoph", avatar_url: "" }, created_at: "2025-02-28T06:00:00Z", assignees: [{ login: "christoph" }] },
  { id: 6, number: 37, title: "README: Setup-Dokumentation vervollständigen", state: "closed",
    labels: [{ name: "docs", color: "6c8fff" }],
    user: { login: "isabel.graebe", avatar_url: "" }, created_at: "2025-02-20T10:00:00Z", closed_at: "2025-03-01T12:00:00Z", assignees: [] },
  { id: 7, number: 36, title: "Docker Compose für lokale Entwicklung", state: "closed",
    labels: [{ name: "devops", color: "ffd166" }],
    user: { login: "max.mueller", avatar_url: "" }, created_at: "2025-02-15T09:00:00Z", closed_at: "2025-02-25T14:00:00Z", assignees: [] },
  { id: 8, number: 35, title: "Datenbankschema: Mandantentrennung", state: "closed",
    labels: [{ name: "feature", color: "3dffa0" }],
    user: { login: "christoph", avatar_url: "" }, created_at: "2025-02-10T08:00:00Z", closed_at: "2025-02-20T11:00:00Z", assignees: [] },
];

const DEMO_CONTRIBUTORS = [
  { login: "isabel.graebe", contributions: 87, avatar_url: "" },
  { login: "christoph",     contributions: 54, avatar_url: "" },
  { login: "max.mueller",   contributions: 31, avatar_url: "" },
  { login: "lea.schmidt",   contributions: 18, avatar_url: "" },
];

const DEMO_REPO = {
  name: "Flowstack-2.0",
  full_name: DEFAULT_REPO,
  default_branch: "main",
  stargazers_count: 4,
  forks_count: 1,
  open_issues_count: 5,
  updated_at: "2025-04-10T12:00:00Z",
  description: "Multi-tenant CRM/Workflow für regulierte DACH-Industrien",
};

// ─────────────────────────────────────────────
// HILFSFUNKTIONEN
// ─────────────────────────────────────────────

/** Initialen aus einem GitHub-Login extrahieren */
function initials(login = "") {
  return login.split(/[.\-_]/).map(p => p[0]?.toUpperCase() || "").slice(0, 2).join("") || "??";
}

/** Datum relativ zum heutigen Tag formatieren */
function relDate(str) {
  if (!str) return "–";
  const diff = Math.floor((Date.now() - new Date(str)) / 86400000);
  if (diff === 0) return "heute";
  if (diff === 1) return "gestern";
  if (diff < 30)  return `vor ${diff}T`;
  return new Date(str).toLocaleDateString("de-DE", { day: "2-digit", month: "short" });
}

/** Label-Farbe je nach Label-Name bestimmen */
function getLabelStyle(name = "") {
  const n = name.toLowerCase();
  if (n.includes("bug"))                          return { bg: "rgba(255,92,122,0.12)",  border: "#ff5c7a", text: "#ff5c7a" };
  if (n.includes("feat"))                         return { bg: "rgba(61,255,160,0.12)",  border: "#3dffa0", text: "#3dffa0" };
  if (n.includes("doc"))                          return { bg: "rgba(108,143,255,0.15)", border: "#6c8fff", text: "#6c8fff" };
  if (n.includes("enhanc") || n.includes("improve")) return { bg: "rgba(255,209,102,0.12)", border: "#ffd166", text: "#ffd166" };
  if (n.includes("complian") || n.includes("dsgvo"))  return { bg: "rgba(255,92,122,0.12)",  border: "#ff5c7a", text: "#ff5c7a" };
  if (n.includes("auth") || n.includes("rbac") || n.includes("devops")) return { bg: "rgba(181,127,255,0.12)", border: "#b57fff", text: "#b57fff" };
  return { bg: "rgba(90,95,128,0.15)", border: "#252840", text: "#5a5f80" };
}

// ─────────────────────────────────────────────
// KLEINE WIEDERVERWENDBARE KOMPONENTEN
// ─────────────────────────────────────────────

/** Nutzer-Avatar: zeigt Bild oder farbigen Initialen-Kreis */
function Avatar({ login, url, size = 28 }) {
  const [err, setErr] = useState(false);
  const bg = `hsl(${(login || "x").charCodeAt(0) * 17 % 360},60%,55%)`;
  if (!url || err) return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontWeight: 700, color: "#fff", flexShrink: 0 }}>
      {initials(login)}
    </div>
  );
  return <img src={url} alt={login} onError={() => setErr(true)} style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />;
}

/** Issue-Label-Chip */
function Label({ name, color }) {
  const s = getLabelStyle(name, color);
  return (
    <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, padding: "2px 7px", border: `1px solid ${s.border}`, background: s.bg, color: s.text, borderRadius: 2, whiteSpace: "nowrap" }}>
      {name}
    </span>
  );
}

/** Toast-Benachrichtigungen (success / error / info) */
function Toast({ toasts }) {
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9998, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" }}>
      {toasts.map(t => (
        <div key={t.id} style={{ background: "#11131f", border: `1px solid ${t.type === "success" ? "#3dffa0" : t.type === "error" ? "#ff5c7a" : "#252840"}`, color: t.type === "success" ? "#3dffa0" : t.type === "error" ? "#ff5c7a" : "#dde1f5", fontFamily: "'Fira Code',monospace", fontSize: 12, padding: "12px 18px", boxShadow: "0 8px 32px rgba(0,0,0,0.4)", animation: "fadeIn .25s ease", display: "flex", alignItems: "center", gap: 10 }}>
          {t.type === "success" ? "✓" : t.type === "error" ? "✗" : "ℹ"} {t.msg}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
// SETUP SCREEN
// ─────────────────────────────────────────────

function SetupScreen({ onConnect, onDemo }) {
  const [pat, setPat]           = useState("");
  const [repo, setRepo]         = useState(DEFAULT_REPO);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  async function handleConnect() {
    setError(""); setLoading(true);
    try {
      await onConnect(pat.trim(), repo.trim());
    } catch (e) {
      setError(
        e.message.includes("401") ? "Ungültiger Token — bitte prüfen." :
        e.message.includes("404") ? "Repo nicht gefunden — Owner/Name prüfen." :
        "Verbindungsfehler: " + e.message
      );
    }
    setLoading(false);
  }

  const inp = (extra = {}) => ({
    style: { width: "100%", background: "#0d0f1a", border: "1px solid #252840", color: "#dde1f5", fontFamily: "'Fira Code',monospace", fontSize: 13, padding: "11px 14px", outline: "none", marginBottom: 6, transition: "border-color .2s" },
    onFocus: e => (e.target.style.borderColor = "#6c8fff"),
    onBlur:  e => (e.target.style.borderColor = "#252840"),
    ...extra,
  });

  return (
    <div style={{ minHeight: "100vh", background: "#07080f", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Outfit',sans-serif", position: "relative", overflow: "hidden" }}>
      {/* Hintergrund-Raster */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(#1c1f30 1px,transparent 1px),linear-gradient(90deg,#1c1f30 1px,transparent 1px)", backgroundSize: "48px 48px", opacity: 0.3, maskImage: "radial-gradient(ellipse 60% 60% at 50% 50%,black 20%,transparent 100%)" }} />
      {/* Leuchten */}
      <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 500, height: 500, background: "radial-gradient(circle,rgba(108,143,255,0.07) 0%,transparent 70%)", pointerEvents: "none" }} />

      <div style={{ background: "#11131f", border: "1px solid #252840", padding: "44px 48px", width: "100%", maxWidth: 460, position: "relative", boxShadow: "0 0 80px rgba(108,143,255,0.08)" }}>
        <div style={{ position: "absolute", top: 0, left: "15%", right: "15%", height: 1, background: "linear-gradient(90deg,transparent,#6c8fff,transparent)" }} />

        <div style={{ fontWeight: 700, fontSize: 22, color: "#fff", letterSpacing: "-0.5px", marginBottom: 4 }}>
          Flow<span style={{ color: "#6c8fff" }}>stack</span> 2.0
        </div>
        <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80", marginBottom: 36 }}>// Dashboard verbinden</div>

        {error && (
          <div style={{ background: "rgba(255,92,122,0.1)", border: "1px solid #ff5c7a", color: "#ff5c7a", fontFamily: "'Fira Code',monospace", fontSize: 12, padding: "10px 14px", marginBottom: 16 }}>
            {error}
          </div>
        )}

        <label style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", letterSpacing: 1, textTransform: "uppercase", display: "block", marginBottom: 7 }}>
          GitHub Personal Access Token
        </label>
        <input type="password" value={pat} onChange={e => setPat(e.target.value)} placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
          onKeyDown={e => e.key === "Enter" && handleConnect()} {...inp({ marginBottom: 6 })} />
        <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", marginBottom: 22, lineHeight: 1.7 }}>
          Scope: <span style={{ color: "#6c8fff" }}>repo</span> — für private Repos erforderlich.{" "}
          <a href="https://github.com/settings/tokens/new?scopes=repo&description=Flowstack+Dashboard" target="_blank" rel="noreferrer" style={{ color: "#6c8fff", textDecoration: "none" }}>
            → Token erstellen
          </a>
        </div>

        <label style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", letterSpacing: 1, textTransform: "uppercase", display: "block", marginBottom: 7 }}>
          Repository (owner/name)
        </label>
        <input type="text" value={repo} onChange={e => setRepo(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleConnect()} {...inp({ marginBottom: 24 })} />

        <button onClick={handleConnect} disabled={loading || !pat.trim()}
          style={{ width: "100%", background: loading || !pat.trim() ? "#252840" : "#6c8fff", color: loading || !pat.trim() ? "#5a5f80" : "#07080f", fontWeight: 700, fontSize: 14, padding: "13px", border: "none", cursor: loading || !pat.trim() ? "not-allowed" : "pointer", transition: "all .2s", letterSpacing: 0.3 }}>
          {loading ? "Verbinde..." : "Dashboard verbinden →"}
        </button>

        <div style={{ textAlign: "center", marginTop: 18, fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>
          Kein Token?{" "}
          <span onClick={onDemo} style={{ color: "#6c8fff", cursor: "pointer", textDecoration: "underline" }}>
            Demo-Modus starten
          </span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// WORKFLOWS PAGE
// ─────────────────────────────────────────────

function WorkflowsPage({ issues, repoData, contributors, prs, repo, onRefresh }) {
  const [filter, setFilter] = useState("all");

  const open   = issues.filter(i => i.state === "open");
  const closed = issues.filter(i => i.state === "closed");

  // Kanban-Verteilung: ohne Assignee → Backlog, mit Assignee → In Progress / Review
  const withAssignee    = open.filter(i => i.assignees?.length > 0);
  const half            = Math.ceil(withAssignee.length / 2);
  const kanbanCols = [
    { id: "backlog",  title: "Backlog",     color: "#5a5f80", items: open.filter(i => !i.assignees?.length) },
    { id: "progress", title: "In Progress", color: "#ffd166", items: withAssignee.slice(0, half) },
    { id: "review",   title: "Review",      color: "#6c8fff", items: withAssignee.slice(half) },
    { id: "done",     title: "Done",        color: "#3dffa0", items: closed.slice(0, 6) },
  ];

  const filtered = issues.filter(i => {
    if (filter === "open")   return i.state === "open";
    if (filter === "closed") return i.state === "closed";
    if (filter === "bug")    return i.labels?.some(l => l.name.toLowerCase().includes("bug"));
    return true;
  });

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", letterSpacing: "-0.5px", marginBottom: 4 }}>Workflows & Issues</div>
          <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>
            // {repoData?.full_name || repo} — {open.length} offen, {closed.length} geschlossen
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onRefresh} style={{ background: "transparent", color: "#5a5f80", border: "1px solid #252840", padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>↻ Aktualisieren</button>
          <button onClick={() => window.open(`https://github.com/${repo}/issues/new`, "_blank")} style={{ background: "#6c8fff", color: "#07080f", border: "none", padding: "8px 18px", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>+ Neuer Workflow</button>
        </div>
      </div>

      {/* Repo-Infoleiste */}
      <div style={{ display: "flex", gap: 20, background: "#11131f", border: "1px solid #1c1f30", padding: "12px 20px", marginBottom: 22, flexWrap: "wrap" }}>
        {[["Repo", repoData?.name || "–"], ["Branch", repoData?.default_branch || "–"], ["Stars", repoData?.stargazers_count ?? 0], ["Forks", repoData?.forks_count ?? 0], ["Zuletzt", relDate(repoData?.updated_at)]].map(([k, v]) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>
            <span style={{ color: "#6c8fff" }}>◆</span> <span>{k}:</span> <strong style={{ color: "#dde1f5" }}>{v}</strong>
          </div>
        ))}
      </div>

      {/* Statistik-Kacheln */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 22 }}>
        {[
          { val: open.length,          label: "Offene Issues",  color: "#3dffa0" },
          { val: closed.length,        label: "Geschlossen",    color: "#6c8fff" },
          { val: prs.length,           label: "Pull Requests",  color: "#ffd166" },
          { val: contributors.length,  label: "Contributors",   color: "#ff5c7a" },
        ].map(({ val, label, color }) => (
          <div key={label} style={{ background: "#11131f", border: "1px solid #1c1f30", padding: "18px 22px", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: color, boxShadow: `0 0 10px ${color}` }} />
            <div style={{ fontSize: 32, fontWeight: 700, color: "#fff", lineHeight: 1, marginBottom: 6 }}>{val}</div>
            <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", letterSpacing: 1, textTransform: "uppercase" }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Kanban-Board */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 24 }}>
        {kanbanCols.map(col => (
          <div key={col.id} style={{ background: "#11131f", border: "1px solid #1c1f30" }}>
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #1c1f30", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: col.color }} />
                {col.title}
              </div>
              <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", background: "#0d0f1a", border: "1px solid #1c1f30", padding: "2px 7px" }}>{col.items.length}</span>
            </div>
            <div style={{ padding: 10, display: "flex", flexDirection: "column", gap: 7, minHeight: 100 }}>
              {col.items.length === 0 && <div style={{ textAlign: "center", padding: "24px 0", fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80" }}>–</div>}
              {col.items.map(issue => (
                <div key={issue.id}
                  onClick={() => window.open(`https://github.com/${repo}/issues/${issue.number}`, "_blank")}
                  style={{ background: "#0d0f1a", border: "1px solid #1c1f30", padding: "10px 12px", cursor: "pointer", transition: "all .2s" }}
                  onMouseOver={e => { e.currentTarget.style.transform = "translateY(-1px)"; e.currentTarget.style.borderColor = "#252840"; }}
                  onMouseOut={e  => { e.currentTarget.style.transform = "translateY(0)";  e.currentTarget.style.borderColor = "#1c1f30"; }}>
                  <div style={{ fontSize: 12.5, fontWeight: 500, color: "#dde1f5", marginBottom: 7, lineHeight: 1.4 }}>{issue.title}</div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, color: "#5a5f80" }}>#{issue.number}</span>
                    <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                      {issue.labels?.slice(0, 1).map(l => <Label key={l.name} name={l.name} color={l.color} />)}
                      {issue.assignees?.slice(0, 1).map(a => <Avatar key={a.login} login={a.login} url={a.avatar_url} size={20} />)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Issue-Tabelle */}
      <div style={{ background: "#11131f", border: "1px solid #1c1f30" }}>
        <div style={{ padding: "14px 20px", borderBottom: "1px solid #1c1f30", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>🗂 Alle Issues <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80" }}>({filtered.length})</span></div>
          <div style={{ display: "flex", gap: 8 }}>
            {["all", "open", "closed", "bug"].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: filter === f ? "#6c8fff" : "#5a5f80", background: filter === f ? "rgba(108,143,255,.08)" : "transparent", border: `1px solid ${filter === f ? "#6c8fff" : "#1c1f30"}`, padding: "5px 12px", cursor: "pointer", transition: "all .2s" }}>
                {{ all: "Alle", open: "Offen", closed: "Geschlossen", bug: "Bugs" }[f]}
              </button>
            ))}
          </div>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#0d0f1a" }}>
              {["Titel", "Labels", "Status", "Erstellt", "Autor"].map(h => (
                <th key={h} style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, fontWeight: 400, color: "#5a5f80", letterSpacing: "1.5px", textTransform: "uppercase", padding: "11px 18px", textAlign: "left", borderBottom: "1px solid #1c1f30" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>Keine Issues gefunden</td></tr>
            )}
            {filtered.map(issue => (
              <tr key={issue.id}
                onClick={() => window.open(`https://github.com/${repo}/issues/${issue.number}`, "_blank")}
                style={{ cursor: "pointer" }}
                onMouseOver={e => [...e.currentTarget.cells].forEach(c => (c.style.background = "rgba(255,255,255,.015)"))}
                onMouseOut={e  => [...e.currentTarget.cells].forEach(c => (c.style.background = ""))}>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                    <span style={{ color: issue.state === "open" ? "#3dffa0" : "#b57fff", fontSize: 13, marginTop: 1, flexShrink: 0 }}>{issue.state === "open" ? "●" : "✓"}</span>
                    <div>
                      <div style={{ fontWeight: 500, color: "#dde1f5", fontSize: 13, lineHeight: 1.4 }}>{issue.title}</div>
                      <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", marginTop: 2 }}>#{issue.number}</div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{issue.labels?.slice(0, 3).map(l => <Label key={l.name} name={l.name} color={l.color} />)}</div>
                </td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, padding: "3px 8px", border: `1px solid ${issue.state === "open" ? "#3dffa0" : "#b57fff"}`, background: issue.state === "open" ? "rgba(61,255,160,.1)" : "rgba(181,127,255,.1)", color: issue.state === "open" ? "#3dffa0" : "#b57fff" }}>
                    {issue.state === "open" ? "offen" : "closed"}
                  </span>
                </td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30", fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>{relDate(issue.created_at)}</td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <Avatar login={issue.user?.login} url={issue.user?.avatar_url} size={22} />
                    <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80" }}>{issue.user?.login}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// AUFGABEN PAGE (geschlossene Issues)
// ─────────────────────────────────────────────

function TasksPage({ issues, repo }) {
  const closed = issues.filter(i => i.state === "closed");
  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", letterSpacing: "-0.5px", marginBottom: 4 }}>Aufgaben — Abgeschlossen</div>
        <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>// {closed.length} erledigte Workflows</div>
      </div>
      <div style={{ background: "#11131f", border: "1px solid #1c1f30" }}>
        <div style={{ padding: "14px 20px", borderBottom: "1px solid #1c1f30" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>✅ Geschlossene Issues</div>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#0d0f1a" }}>
              {["Titel", "Labels", "Geschlossen", "Autor"].map(h => (
                <th key={h} style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, fontWeight: 400, color: "#5a5f80", letterSpacing: "1.5px", textTransform: "uppercase", padding: "11px 18px", textAlign: "left", borderBottom: "1px solid #1c1f30" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {closed.length === 0 && <tr><td colSpan={4} style={{ padding: 32, textAlign: "center", fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>Keine abgeschlossenen Issues</td></tr>}
            {closed.map(issue => (
              <tr key={issue.id}
                onClick={() => window.open(`https://github.com/${repo}/issues/${issue.number}`, "_blank")}
                style={{ cursor: "pointer" }}
                onMouseOver={e => [...e.currentTarget.cells].forEach(c => (c.style.background = "rgba(255,255,255,.015)"))}
                onMouseOut={e  => [...e.currentTarget.cells].forEach(c => (c.style.background = ""))}>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                    <span style={{ color: "#b57fff", fontSize: 13, marginTop: 1 }}>✓</span>
                    <div>
                      <div style={{ fontWeight: 500, color: "#dde1f5", fontSize: 13, lineHeight: 1.4 }}>{issue.title}</div>
                      <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", marginTop: 2 }}>#{issue.number}</div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{issue.labels?.slice(0, 3).map(l => <Label key={l.name} name={l.name} color={l.color} />)}</div>
                </td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30", fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>{relDate(issue.closed_at || issue.updated_at)}</td>
                <td style={{ padding: "13px 18px", borderBottom: "1px solid #1c1f30" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <Avatar login={issue.user?.login} url={issue.user?.avatar_url} size={22} />
                    <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80" }}>{issue.user?.login}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// RBAC PAGE
// ─────────────────────────────────────────────

function RbacPage({ contributors, toast }) {
  const [roles, setRoles]   = useState(() => {
    const r = {};
    contributors.forEach((c, i) => { r[c.login] = i === 0 ? "Admin" : i === 1 ? "Write" : "Read"; });
    return r;
  });
  const [perms, setPerms]   = useState({ create_issues: true, close_issues: true, manage_labels: false, invite_users: false, repo_settings: false, audit_log: true });

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", letterSpacing: "-0.5px", marginBottom: 4 }}>RBAC — Nutzer & Berechtigungen</div>
          <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>// {contributors.length} Contributors — Rollen & Zugriffssteuerung</div>
        </div>
        <button onClick={() => toast("Einladungslink kopiert ✓", "success")} style={{ background: "#6c8fff", color: "#07080f", border: "none", padding: "9px 18px", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>+ Nutzer einladen</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 20 }}>
        {/* Contributors & Rollen */}
        <div style={{ background: "#11131f", border: "1px solid #1c1f30" }}>
          <div style={{ padding: "14px 20px", borderBottom: "1px solid #1c1f30", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>👥 Contributors & Rollen</div>
            <span style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80" }}>{contributors.length} Nutzer</span>
          </div>
          {contributors.map((c, i) => (
            <div key={c.login}
              style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 20px", borderBottom: i < contributors.length - 1 ? "1px solid #1c1f30" : "none", cursor: "pointer", transition: "background .15s" }}
              onMouseOver={e => (e.currentTarget.style.background = "rgba(255,255,255,.02)")}
              onMouseOut={e  => (e.currentTarget.style.background = "")}>
              <Avatar login={c.login} url={c.avatar_url} size={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#dde1f5", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.login}</div>
                <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#6c8fff" }}>{c.contributions} commits</div>
              </div>
              <select value={roles[c.login] || "Read"}
                onChange={e => { setRoles(r => ({ ...r, [c.login]: e.target.value })); toast(`Rolle für ${c.login} → ${e.target.value}`, "success"); }}
                style={{ background: "#0d0f1a", border: `1px solid ${ROLE_COLORS[roles[c.login] || "Read"]}`, color: ROLE_COLORS[roles[c.login] || "Read"], fontFamily: "'Fira Code',monospace", fontSize: 11, padding: "5px 10px", cursor: "pointer", outline: "none" }}>
                {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          ))}
          {contributors.length === 0 && <div style={{ padding: 32, textAlign: "center", fontFamily: "'Fira Code',monospace", fontSize: 12, color: "#5a5f80" }}>Keine Contributors geladen</div>}
        </div>

        {/* Berechtigungen */}
        <div style={{ background: "#11131f", border: "1px solid #1c1f30" }}>
          <div style={{ padding: "14px 20px", borderBottom: "1px solid #1c1f30" }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>🔑 Berechtigungen</div>
          </div>
          <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
            {PERMS.map(p => (
              <div key={p.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "#0d0f1a", border: "1px solid #1c1f30" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: "#dde1f5" }}>{p.name}</div>
                  <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80" }}>{p.desc}</div>
                </div>
                {/* Toggle-Switch */}
                <div onClick={() => { setPerms(prev => ({ ...prev, [p.key]: !prev[p.key] })); toast(`${p.name} ${!perms[p.key] ? "aktiviert" : "deaktiviert"}`, !perms[p.key] ? "success" : "info"); }}
                  style={{ width: 38, height: 20, background: perms[p.key] ? "#6c8fff" : "#252840", borderRadius: 10, cursor: "pointer", position: "relative", transition: "background .2s", flexShrink: 0 }}>
                  <div style={{ position: "absolute", top: 3, left: perms[p.key] ? 21 : 3, width: 14, height: 14, borderRadius: "50%", background: "#fff", transition: "left .2s" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rollenmatrix */}
      <div style={{ background: "#11131f", border: "1px solid #1c1f30" }}>
        <div style={{ padding: "14px 20px", borderBottom: "1px solid #1c1f30" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>📊 Rollenmatrix</div>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#0d0f1a" }}>
              <th style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, color: "#5a5f80", padding: "10px 18px", textAlign: "left", letterSpacing: "1.5px", textTransform: "uppercase", borderBottom: "1px solid #1c1f30" }}>Berechtigung</th>
              {["Admin", "Write", "Read"].map(r => (
                <th key={r} style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, color: ROLE_COLORS[r], padding: "10px 18px", textAlign: "center", letterSpacing: "1.5px", textTransform: "uppercase", borderBottom: "1px solid #1c1f30" }}>{r}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLE_MATRIX.map((row, i) => (
              <tr key={row.label} style={{ background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,.01)" }}>
                <td style={{ padding: "11px 18px", borderBottom: "1px solid #1c1f30", fontSize: 13, color: "#dde1f5" }}>{row.label}</td>
                {[row.admin, row.write, row.read].map((has, j) => (
                  <td key={j} style={{ padding: "11px 18px", borderBottom: "1px solid #1c1f30", textAlign: "center" }}>
                    <span style={{ color: has ? "#3dffa0" : "#5a5f80", fontSize: 14 }}>{has ? "✓" : "–"}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// HAUPT-KOMPONENTE
// ─────────────────────────────────────────────

export default function FlowstackDashboard() {
  const [screen,       setScreen]       = useState("setup");
  const [pat,          setPat]          = useState("");
  const [repo,         setRepo]         = useState(DEFAULT_REPO);
  const [page,         setPage]         = useState("workflows");
  const [issues,       setIssues]       = useState([]);
  const [repoData,     setRepoData]     = useState(null);
  const [contributors, setContributors] = useState([]);
  const [prs,          setPrs]          = useState([]);
  const [isDemo,       setIsDemo]       = useState(false);
  const [syncing,      setSyncing]      = useState(false);
  const [toasts,       setToasts]       = useState([]);

  /** Toast-Benachrichtigung anzeigen */
  const toast = useCallback((msg, type = "info") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);

  /** GitHub API aufrufen */
  async function ghFetch(url, token) {
    const res = await fetch(`https://api.github.com/${url}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    return res.json();
  }

  /** Alle Repo-Daten parallel laden */
  async function loadData(token, repoName) {
    const [repoInfo, openIssues, closedIssues, contribs, openPrs] = await Promise.all([
      ghFetch(`repos/${repoName}`, token),
      ghFetch(`repos/${repoName}/issues?state=open&per_page=30`, token),
      ghFetch(`repos/${repoName}/issues?state=closed&per_page=20`, token),
      ghFetch(`repos/${repoName}/contributors?per_page=20`, token),
      ghFetch(`repos/${repoName}/pulls?state=open&per_page=10`, token),
    ]);
    return {
      repoInfo,
      issues: [
        ...openIssues.filter(i => !i.pull_request),
        ...closedIssues.filter(i => !i.pull_request),
      ],
      contributors: contribs,
      prs: openPrs,
    };
  }

  /** Mit echtem GitHub-PAT verbinden */
  async function handleConnect(token, repoName) {
    const data = await loadData(token, repoName);
    setPat(token);
    setRepo(repoName);
    setRepoData(data.repoInfo);
    setIssues(data.issues);
    setContributors(data.contributors);
    setPrs(data.prs);
    setIsDemo(false);
    setScreen("dashboard");
    toast("Verbunden mit GitHub ✓", "success");
  }

  /** Demo-Modus ohne PAT */
  function handleDemo() {
    setRepoData(DEMO_REPO);
    setIssues(DEMO_ISSUES);
    setContributors(DEMO_CONTRIBUTORS);
    setPrs([]);
    setRepo(DEFAULT_REPO);
    setIsDemo(true);
    setScreen("dashboard");
    toast("Demo-Modus aktiv", "info");
  }

  /** Daten neu laden (nur im Live-Modus) */
  async function handleRefresh() {
    if (isDemo) { toast("Demo-Modus — keine Live-Daten", "info"); return; }
    setSyncing(true);
    try {
      const data = await loadData(pat, repo);
      setRepoData(data.repoInfo);
      setIssues(data.issues);
      setContributors(data.contributors);
      setPrs(data.prs);
      toast("Daten aktualisiert ✓", "success");
    } catch {
      toast("Sync fehlgeschlagen", "error");
    }
    setSyncing(false);
  }

  // Setup-Screen
  if (screen === "setup") return <SetupScreen onConnect={handleConnect} onDemo={handleDemo} />;

  // Sidebar-Navigationspunkte
  const navItems = [
    { id: "workflows", icon: "⚡", label: "Workflows",    badge: issues.filter(i => i.state === "open").length,   badgeColor: "#6c8fff" },
    { id: "tasks",     icon: "☑",  label: "Aufgaben",     badge: issues.filter(i => i.state === "closed").length, badgeColor: "#ff5c7a" },
    { id: "rbac",      icon: "🛡",  label: "RBAC / Nutzer" },
  ];

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", fontFamily: "'Outfit',sans-serif", background: "#07080f", color: "#dde1f5" }}>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:translateY(0) } }
        @keyframes spin    { to { transform:rotate(360deg) } }
        @keyframes pulse   { 0%,100% { opacity:1 } 50% { opacity:.4 } }
        ::-webkit-scrollbar { width:4px; height:4px }
        ::-webkit-scrollbar-thumb { background:#252840; border-radius:4px }
      `}</style>
      <Toast toasts={toasts} />

      {/* Topbar */}
      <div style={{ height: 52, background: "#0d0f1a", borderBottom: "1px solid #1c1f30", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px", flexShrink: 0, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 17, color: "#fff", letterSpacing: "-0.3px" }}>Flow<span style={{ color: "#6c8fff" }}>stack</span></div>
          <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#5a5f80", background: "#11131f", border: "1px solid #1c1f30", padding: "3px 10px", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "#6c8fff" }}>⎇</span> {repo}
            {isDemo && <span style={{ color: "#ffd166", marginLeft: 6 }}>DEMO</span>}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#3dffa0", boxShadow: "0 0 8px #3dffa0", animation: "pulse 2s ease infinite" }} />
          <button onClick={handleRefresh}
            style={{ fontFamily: "'Fira Code',monospace", fontSize: 11, color: "#6c8fff", background: "rgba(108,143,255,.12)", border: "1px solid #6c8fff", padding: "6px 14px", cursor: "pointer", letterSpacing: 0.5, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ display: "inline-block", animation: syncing ? "spin 1s linear infinite" : "none" }}>↻</span> Sync
          </button>
          <div onClick={() => setScreen("setup")} title="Einstellungen"
            style={{ width: 30, height: 30, borderRadius: "50%", background: "linear-gradient(135deg,#6c8fff,#b57fff)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff", cursor: "pointer" }}>
            {repoData?.name?.slice(0, 2).toUpperCase() || "FS"}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Sidebar */}
        <div style={{ width: 220, background: "#0d0f1a", borderRight: "1px solid #1c1f30", display: "flex", flexDirection: "column", flexShrink: 0, overflowY: "auto" }}>
          <div style={{ padding: "20px 0 8px" }}>
            <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, color: "#5a5f80", letterSpacing: 2, textTransform: "uppercase", padding: "0 18px", marginBottom: 6 }}>Workspace</div>
            {navItems.map(n => (
              <div key={n.id} onClick={() => setPage(n.id)}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", cursor: "pointer", fontSize: 13.5, fontWeight: 500, color: page === n.id ? "#6c8fff" : "#5a5f80", background: page === n.id ? "rgba(108,143,255,.1)" : "transparent", borderLeft: `2px solid ${page === n.id ? "#6c8fff" : "transparent"}`, transition: "all .15s" }}>
                <span style={{ fontSize: 14, width: 18, textAlign: "center" }}>{n.icon}</span>
                {n.label}
                {n.badge !== undefined && (
                  <span style={{ marginLeft: "auto", fontFamily: "'Fira Code',monospace", fontSize: 10, background: `rgba(${n.badgeColor === "#6c8fff" ? "108,143,255" : "255,92,122"},.12)`, color: n.badgeColor, border: `1px solid ${n.badgeColor}`, padding: "1px 6px" }}>{n.badge}</span>
                )}
              </div>
            ))}
          </div>
          <div style={{ marginTop: "auto", padding: "16px 18px", borderTop: "1px solid #1c1f30" }}>
            <div style={{ background: "#11131f", border: "1px solid #1c1f30", padding: "10px 12px", cursor: "pointer" }}>
              <div style={{ fontFamily: "'Fira Code',monospace", fontSize: 10, color: "#5a5f80", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>Aktiver Tenant</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#dde1f5", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                {repoData?.name || "Flowstack Prod"} <span style={{ color: "#5a5f80", fontSize: 11 }}>⌄</span>
              </div>
            </div>
          </div>
        </div>

        {/* Hauptinhalt */}
        <div style={{ flex: 1, overflowY: "auto", padding: "28px 32px" }}>
          {page === "workflows" && <WorkflowsPage issues={issues} repoData={repoData} contributors={contributors} prs={prs} repo={repo} onRefresh={handleRefresh} />}
          {page === "tasks"     && <TasksPage     issues={issues} repo={repo} />}
          {page === "rbac"      && <RbacPage      contributors={contributors} toast={toast} />}
        </div>
      </div>
    </div>
  );
}
