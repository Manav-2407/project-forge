# Project Forge — Product roadmap

## Product promise
From imagination to implementation. Help people turn an idea into an app or website, with a guided path for beginners and direct control for experienced builders.

## Experience modes
- **Easy:** guided prompts, plain-language explanations and safe defaults.
- **Builder:** visual editing, reusable components and responsive layout controls.
- **Developer:** source files, terminal, framework controls, Git integration and export.

## Core workspaces
1. Overview and project management
2. New project flow and template library
3. Forge AI planning and code assistance
4. Visual editor
5. Code studio
6. Backend studio (database, authentication, storage and integrations)
7. Live preview and responsive testing
8. Publish studio (hosting, domains, version history and rollback)
9. Settings, workspaces and collaboration

## Trust and reliability requirements
- Show limits and costs before a user commits to an action.
- Never charge users to recover their work or access their source code.
- Keep secrets out of client-side source and logs.
- Use least-privilege database policies and secure authentication.
- Provide export, backups, clear deletion controls and understandable error messages.
- Distinguish prototype UI from connected production functionality.

## Delivery phases
### Phase 1 — Foundation
Responsive workspace shell, design system, navigation, project model, browser-local project persistence and documentation. **Prototype foundation is in place.**
### Phase 2 — Real project workflow
Per-project browser-local file storage, editable file explorer, local autosave, file/project export, isolated HTML/CSS/classic-JavaScript preview with local asset bundling and network isolation and automated typecheck/build workflow. **Initial local workflow is implemented; automated file-path, workspace-backup and PostgreSQL schema validation tests are included in the quality-check workflow. Chromium end-to-end smoke tests now exercise project creation, visual editing/preview, project import/recovery, keyboard shortcuts and unsafe-path rejection. Workspace restore validates allowed storage keys and attempts rollback if a write fails. Cloud persistence and full framework build orchestration remain. The browser-local bundler handles TypeScript/TSX/JavaScript/JSX entry points and relative imports. React 18 apps run with hooks and ReactDOM inside the isolated Live Preview using a bundled runtime. A browser-local TypeScript/TSX/JSX transpiler now emits JavaScript files and reports syntax diagnostics.** Visual editing, schema planning, static HTML export, local idea briefs and workspace backup/restore are also available as local-only tools.
### Phase 3 — Intelligence
AI planning and generation with explicit provider configuration, project context, debugging and explainability. The current AI screen is a clearly labelled non-connected prototype.
### Phase 4 — Backend and release
A local schema designer and SQL export plus static HTML export and release checklist are implemented. Secure backend provisioning, authentication, hosted deployments, custom domains, monitoring and rollback remain planned.
### Phase 5 — Collaboration and ecosystem
Teams, permissions, reusable components, templates and a carefully governed marketplace.

## Current implementation boundary
The current frontend is a local-first prototype. Projects and source files are stored in the current browser; each project has a separate file workspace. The preview renders HTML/CSS/classic JavaScript and matching local TypeScript/JavaScript/React 18 bundles in an isolated iframe. It does not yet provide account login, cross-device cloud sync, real AI generation, arbitrary npm dependency resolution, backend provisioning or production deployment. The standalone syntax-transpile action in Code Studio emits JavaScript while preserving imports; it is not a complete application bundler. The separate browser bundler handles supported local imports and React 18 preview, but is not a full Vite/Next.js build pipeline.
