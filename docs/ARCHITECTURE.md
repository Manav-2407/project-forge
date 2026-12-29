# Project Forge — architecture notes

## Current runtime

- React + TypeScript + Vite frontend.
- Browser-local persistence using `localStorage`.
- Each project has a stable ID and its own file workspace.
- Visual editor writes HTML into the selected project's `index.html`.
- Code Studio edits the project's text files and supports validated project-file import/export with a recovery checkpoint before import.
- Preview bundles the selected project's HTML, linked local CSS and classic JavaScript into a sandboxed iframe. A restrictive Content Security Policy blocks network access. Matching local TypeScript/JavaScript bundles and React 18 TSX/JSX apps can also run inside that iframe.
- Code Studio's standalone syntax-transpile action can convert TypeScript, TSX, JavaScript and JSX syntax to JavaScript in the browser. That action alone does not type-check or resolve packages. The separate browser bundler supplies the supported React 18 runtime and bundles supported relative project imports for isolated preview.
- An isolated browser bundler uses esbuild WebAssembly to bundle TypeScript/TSX/JavaScript/JSX entry points and relative project-file imports. It runs in the browser, has file-count and byte limits, rejects unsafe paths and arbitrary package imports, and does not fetch dependencies from the network. React, ReactDOM and the automatic JSX runtime are supplied from pinned React 18 UMD assets bundled with Forge and injected into the sandboxed preview. Code Studio saves successful outputs with a source fingerprint; Live Preview runs only a bundle that still matches the current project files.
- The bundler supports `.ts`, `.tsx`, `.js`, `.jsx`, `.json` and `.css` modules. React imports are resolved only to the bundled React 18 runtime; all other bare npm package imports remain blocked. Type-checking and production-grade framework builds remain future work.
- Backend Studio stores a local schema draft and exports PostgreSQL SQL.
- Publish Studio stores a launch checklist and exports a standalone HTML file with local CSS and classic JavaScript bundled.
- Settings exports and restores a complete JSON workspace backup.

## Browser storage keys

| Key pattern | Purpose |
| --- | --- |
| `forge-projects-v1` | Project metadata |
| `forge-project-files-v1:<projectId>` | Project source files |
| `forge-visual-settings-v1:<projectId>` | Visual editor settings |
| `forge-schema-v1:<projectId>` | Database schema draft |
| `forge-publish-checks-v1:<projectId>` | Release checklist |
| `forge-project-plan-v1:<projectId>` | Locally generated project brief |
| `forge-history-v1:<projectId>` | Project version checkpoints |
| `forge-browser-bundle-v1:<projectId>` | Last successful local bundle, tied to a source fingerprint |

Local storage is not a database, is limited by the browser, and does not sync across devices. Users should export backups before clearing browser data. Deleting a project removes its project-scoped source files, visual settings, schema draft, release checklist, local plan, history checkpoints and last generated browser bundle while preserving workspace preferences and other projects.

## Security boundaries

- Preview runs inside an iframe sandbox.
- User-supplied HTML and CSS are treated as project content, not trusted application code.
- The browser bundler resolves only relative imports within the supplied project file map. Bare package imports and network resolution are rejected.
- Bundled output is code from the user's own project; it must continue to be displayed only in the existing isolated preview boundary, never evaluated in the Forge application context.
- Bundler input is limited to 100 files and 2 MB of text source per build.
- SQL identifiers are normalised and quoted before export; schema drafts are validated for supported types, duplicate names and primary-key consistency.
- Workspace restore validates project file paths, file sizes, visual settings, schema drafts, release checklist values and checkpoint contents before replacing local data.
- Workspace restore uses a tested rollback helper to recover the previous Forge-owned browser storage entries if a write fails.
- Schema export is a draft only; no live database is modified.
- API keys and private credentials must never be placed in frontend source or committed to Git.
- Any future server-side AI provider integration must keep credentials on a server-side function, enforce usage limits, and disclose costs before requests are made.

## Production integration sequence

1. Add type-checking and a deliberate dependency strategy; do not silently fetch arbitrary packages.
2. Add a real account and cloud persistence layer with per-user ownership and row-level security.
3. Add project version history, recovery and conflict handling across devices.
4. Add a server-side AI orchestration layer with a provider whose current terms permit the intended audience, plus transparent usage limits.
5. Add deployment integrations only after users explicitly connect and authorise a hosting provider.
6. Add monitoring, audit logs, export and deletion workflows.

## Current non-goals

This prototype does not provide multi-user accounts, cloud sync, real AI inference, arbitrary npm package installation/resolution, live database provisioning, custom domains, hosting, or one-click deployment. UI labels and documentation must continue to distinguish local prototype features from production services.
