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
Responsive workspace shell, design system, navigation, project model, local prototype state and documentation.
### Phase 2 — Real project workflow
Persistent project storage, file tree, code editing, import/export, preview/build pipeline and tests.
### Phase 3 — Intelligence
AI planning and generation with explicit provider configuration, project context, debugging and explainability.
### Phase 4 — Backend and release
Secure backend provisioning, authentication, deployments, custom domains, monitoring and rollback.
### Phase 5 — Collaboration and ecosystem
Teams, permissions, reusable components, templates and a carefully governed marketplace.

## Current implementation boundary
The first frontend commit is a prototype. It stores demo project state in React memory only. It does not yet provide account login, cloud persistence, AI generation, a code compiler, backend provisioning or production deployment.
