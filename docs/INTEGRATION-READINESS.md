# External integration readiness

Project Forge is intentionally local-first until external services are approved and configured by an eligible account owner.

## Stage 2 — AI generation

The current Forge AI screen is a local planning helper. It is not connected to a model.

Do not connect the Gemini API to this product. The current Gemini API Additional Terms require API users to be at least 18 and prohibit API clients directed at, or likely to be accessed by, under-18 users. Forge is intended to be usable by students and beginners, so this provider is not suitable for the product's intended audience.

Before adding a model provider:
- Verify that its current terms explicitly permit the intended audience and use case.
- Keep provider credentials on a server-side function; never place API keys in browser code or Git.
- Add request-size limits, per-user rate limits, output validation, moderation, abuse reporting and clear data-retention rules.
- Show usage limits and any possible costs before enabling requests.
- Keep the local planner available if the model service is unavailable.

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
- Genuine AI model: not connected; provider compliance and an eligible server-side account owner are prerequisites.
- Cloud accounts and cross-device sync: not connected; adult ownership, consent and a separate backend project are prerequisites.
- No external account, project, billing setup, secret or public deployment has been created by this work.
