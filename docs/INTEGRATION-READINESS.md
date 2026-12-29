# External integration readiness

Project Forge is intentionally local-first until external services are approved and configured by an eligible account owner.

## Stage 2 — AI generation

The Forge chat screen supports a configurable endpoint. A server-side Cloudflare Worker proxy is now included under `worker/`, with request validation, CORS allowlisting, input/output moderation, bounded context, and a rate-limit binding. It is not deployed or connected to a model yet.

Do not connect the Gemini API to this product. The current Gemini API Additional Terms require API users to be at least 18 and prohibit API clients directed at, or likely to be accessed by, under-18 users. Forge is intended to be usable by students and beginners, so this provider is not suitable for the product's intended audience.

OpenAI's current developer guidance explicitly addresses applications serving minors and calls for age-appropriate disclosures, content safeguards, monitoring/reporting and heightened care. The Worker applies moderation to user input and generated output, but this is only one safety layer; it is not a complete compliance programme.

Before activation:
- The eligible adult account owner must review the current Services Agreement and under-18 guidance and confirm that the intended use is permitted.
- Keep provider credentials only in an encrypted server-side secret; never put API keys in browser code or Git.
- Deploy the Worker with an exact origin allowlist and its Cloudflare rate-limit binding enabled.
- Configure provider usage limits and an explicit budget. API inference is usage-priced; do not assume it is free.
- Publish a privacy notice and a way to report problems before inviting users.
- Keep the local planner available if the model service is unavailable.

See [AI chat setup](AI-CHAT-SETUP.md) for implementation details. The Worker is a scaffold only; no endpoint, provider account, API key, secret or billing configuration has been activated.

Official reference: https://ai.google.dev/gemini-api/terms

## Stage 3 — accounts and cloud saving

No cloud project or account has been created or connected. The existing LIFE RPG backend is out of scope and must remain untouched.

Supabase is a possible backend, but its current Terms describe the service as primarily for professional/business use and require the customer to have authority to accept the agreement. Any account and project must therefore be created and controlled by an eligible adult or organisation, not by a minor acting as the account holder.

Before enabling cloud sync:
- An eligible adult account owner must approve the provider, project and data-processing terms.
- Use a separate Project Forge backend; never reuse LIFE RPG.
- Decide what data is stored and obtain any required consent before collecting information from younger users.
- Enable Row Level Security on every exposed table, grant only required privileges, and test both allowed and denied access for each operation.
- Use only a publishable key in the browser. Never expose a secret/service-role key.
- Add conflict handling, export, deletion and recovery before calling cloud sync production-ready.
- Review the provider's free quotas and possible overage charges; do not assume a free tier means unlimited usage.

Official references:
- https://supabase.com/terms
- https://supabase.com/docs/guides/auth/quickstarts/react
- https://supabase.com/docs/guides/database/postgres/row-level-security

## Current status

- React 18 TSX/JSX preview and complete project-scoped deletion cleanup: implemented on the development branch. GitHub Actions run #224 passed the safety tests, type checks, production build and Chromium browser tests on commit `cd9a524c91c18b208f30551641f79cb1805de4d0`. A subsequent documentation-only clarification records the cleanup behaviour.
- Genuine AI model: secure Worker proxy scaffold and frontend endpoint client implemented; model connection remains inactive until an adult-owned host/provider setup, encrypted secret, rate limit and budget are configured.
- Cloud accounts and cross-device sync: not connected; adult ownership, consent and a separate backend project are prerequisites.
- No external account, project, billing setup, secret or public deployment has been created by this work.
