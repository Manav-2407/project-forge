# Project Forge

**From imagination to implementation.**

Project Forge is a local-first web project builder. It helps beginners start from a useful template, edit a page, inspect the source, preview the result and export a static website. It is designed to be honest about what works locally and what still needs an external service.

## Product direction

- **Easy mode** — guided steps and plain-language explanations.
- **Builder mode** — visual editing, reusable components and responsive layouts.
- **Developer mode** — source files, code tools, Git integration and export.
- **Workspace** — organise projects, templates, previews and publishing settings.
- **Trust by design** — transparent limits, clear ownership, safe credential handling and no surprise charges.

## Current implementation

The frontend currently includes a clean empty workspace, distinct dashboard / portfolio / idea-workspace / landing-page templates, browser-local project persistence, a multi-file Code Studio with autosave and recovery checkpoints, an isolated HTML/CSS/JavaScript preview, a visual editor that reads existing page content and preserves other sections when editing, a collapsible advanced compiler and browser bundler for supported React 18 projects, a local PostgreSQL schema designer with SQL export, a static HTML exporter, a local rules-based idea planner, workspace backup/restore, and a chat client that can connect to a separately hosted AI endpoint.

An experimental browser bundler is available in Code Studio using pinned esbuild WebAssembly. It bundles TypeScript/TSX/JavaScript/JSX entry points and relative imports from an in-memory project file map, with strict file/size limits and no network or arbitrary package resolution. React 18 projects can use the included React, JSX and ReactDOM runtime inside the isolated preview; the runtime is bundled with Forge and does not load from a CDN. Users can download the generated JavaScript/CSS outputs or run the latest matching build in the isolated Live Preview iframe. Edits make a saved build stale until the user rebuilds it.

This is still a local-first builder rather than a full cloud app platform. The chat client is not live by default: a secure server-side AI Worker is supplied in `worker/`, but it must be deployed and configured by an eligible adult before a model can answer. The browser bundler supports React 18 TSX/JSX and relative project imports. It does not install arbitrary npm packages, provide a complete Vite/Next.js build pipeline, or type-check projects. Cloud sync, authentication, live backend provisioning, cloud hosting and one-click production publishing are not connected yet. The interface must not imply otherwise.

## Planned stack

- React + TypeScript + Vite
- CSS-based design system
- Supabase for backend capabilities when explicitly configured
- Cloudflare Pages or another static host for the frontend

## Local development

Requires Node.js 22 or a compatible supported version.

```bash
npm install
npm test
npx playwright install chromium
npm run test:e2e
npm run typecheck
npm run build
npm run dev
```

Code Studio stores edits in the current browser's local storage. New file paths are checked for unsafe segments, duplicate names and portability issues. Imported backups validate project files, editor settings, schema drafts, release checklists and checkpoints before restoration. Backend Studio validates table/column names and PostgreSQL types before allowing SQL export. Run `npm test` to execute the built-in safety checks; GitHub Actions runs these checks alongside TypeScript validation, the production build and Chromium browser smoke tests. The browser tests cover project creation, visual editing and preview, safe project import with recovery, keyboard shortcuts, unsafe-path rejection, workspace backup/restore, local asset isolation and source transpilation. Checkpoints keep up to 15 local snapshots per project and create a safety snapshot before a restore. Workspace restore validates project IDs, storage keys, structured data and size before writing, and attempts to roll back if browser storage rejects the import. Use Code Studio to export project files or Settings to export and restore a complete workspace backup; local changes do not sync between devices.

See [deployment notes](docs/DEPLOYMENT.md) for what the current static export includes and what it does not.

See [architecture notes](docs/ARCHITECTURE.md) for the local storage model and security boundaries.

See [AI chat setup](docs/AI-CHAT-SETUP.md) for the secure server endpoint, adult-managed activation steps and cost controls. See [external integration readiness](docs/INTEGRATION-READINESS.md) before connecting an AI provider or cloud account.

## Principles

1. Users should understand what the platform is doing.
2. Source code and project exports should remain accessible.
3. Free-tier limits must be visible before users hit them.
4. Recovery and access to existing work must never be paywalled.
5. Security and reliability are core product features, not add-ons.

## License

No open-source licence has been selected yet. Until one is added, standard copyright applies.
