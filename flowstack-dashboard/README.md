# Flowstack Dashboard

Open-Source GitHub-powered Dashboard für **Flowstack 2.0** — Workflows, RBAC & Issue-Management.

![Flowstack Dashboard](https://img.shields.io/badge/Flowstack-2.0-6c8fff?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-3dffa0?style=flat-square)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square)

## Features

- **Workflows** — Kanban-Board (Backlog / In Progress / Review / Done) + Issue-Tabelle mit Filterung
- **Aufgaben** — Alle geschlossenen Issues als Aufgabenliste
- **RBAC** — Rollen- & Rechteverwaltung (Admin / Write / Read) auf Basis von GitHub Contributors
- **GitHub Live-Daten** — Direkte Integration via GitHub REST API
- **Demo-Modus** — Nutzbar ohne PAT mit realistischen Beispieldaten

## Schnellstart

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Entwicklungsserver starten
npm run dev

# 3. Browser öffnen → http://localhost:5173
```

## GitHub Personal Access Token

Für private Repos benötigst du einen PAT mit `repo`-Scope:

1. Gehe zu: https://github.com/settings/tokens/new?scopes=repo&description=Flowstack+Dashboard
2. Token generieren und kopieren
3. Im Dashboard-Setup-Screen einfügen

> **Hinweis:** Der Token wird nur im Browser-Speicher gehalten und nie an einen externen Server übertragen.

## Projektstruktur

```
flowstack-dashboard/
├── index.html                    # HTML-Einstiegspunkt
├── vite.config.js                # Vite-Konfiguration
├── package.json
└── src/
    ├── main.jsx                  # React-Einstiegspunkt
    └── FlowstackDashboard.jsx    # Haupt-Komponente (alles in einer Datei)
```

## Technologien

- [React 18](https://react.dev/) — UI-Framework
- [Vite](https://vitejs.dev/) — Build-Tool
- [GitHub REST API](https://docs.github.com/en/rest) — Datenbasis
- Fonts: [Outfit](https://fonts.google.com/specimen/Outfit) + [Fira Code](https://fonts.google.com/specimen/Fira+Code)

## Build für Produktion

```bash
npm run build
# Output: dist/
```

## Lizenz

MIT — frei verwendbar, anpassbar und weitergegeben werden.
