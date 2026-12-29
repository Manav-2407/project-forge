# Forge AI chat — adult-managed activation

## What is implemented

- The frontend can call a configurable chat endpoint using `VITE_FORGE_AI_ENDPOINT`.
- `worker/index.ts` is a server-side Cloudflare Worker proxy for the OpenAI Responses API.
- User and assistant messages are size-limited; only the last 10 messages are accepted.
- Input and output are checked with OpenAI's Moderation API.
- The Worker does not intentionally store prompts or responses and requests `store: false`.
- CORS is restricted to the configured Forge website origin.
- A Cloudflare rate-limit binding is required (12 requests per IP per minute by default).
- The API key stays in an encrypted Worker secret, never in browser code or Git.

## Important: not live yet

Project Forge is hosted as a static GitHub Pages site. GitHub Pages cannot run this Worker. The Worker files are deployment-ready scaffolding, but the endpoint must be deployed to a separate server-side host and the frontend rebuilt with its endpoint URL. No account, API key, secret, billing setting, or external service has been created or changed by this commit.

## Adult owner checklist

1. Review OpenAI's current Services Agreement and under-18 API guidance. Forge is intended for students, so the adult account owner must confirm the use case and required safeguards before enabling it.
2. Decide whether any API spend is acceptable. API inference is usage-priced; do not assume it is free. Keep the service disabled until the owner explicitly approves a budget and configures provider-side usage limits.
3. Create and control the Cloudflare account and Worker. Add a rate-limit namespace and retain the configured limit.
4. Set `ALLOWED_ORIGIN` to the exact deployed Forge origin and set `OPENAI_MODEL` to a model permitted for the approved use case.
5. Add `OPENAI_API_KEY` only as an encrypted Worker secret from the adult owner's dashboard. Never send it in chat or commit it to Git.
6. Deploy the Worker from this folder with Wrangler. Then configure the GitHub Pages build with `VITE_FORGE_AI_ENDPOINT` pointing to the Worker URL and rebuild/redeploy the frontend.
7. Test moderation, rate limiting, CORS rejection, provider failure, and the browser chat before enabling it for users.

## Deployment commands (adult account owner)

```bash
cd worker
npx wrangler secret put OPENAI_API_KEY
npx wrangler deploy
```

Configure the rate-limit namespace ID in `wrangler.toml` before deployment. Configure the frontend build variable in the Pages/GitHub Actions environment; do not place secrets in Vite variables because they are bundled into public browser code.

## Privacy and safety

Do not invite users to submit passwords, API keys, precise addresses, financial account details, or sensitive personal information. Publish a clear privacy notice and contact/report route before public launch. Moderation is a safety layer, not a guarantee. Review the current OpenAI guidance for applications serving minors and applicable Indian privacy and child-safety requirements.

## Official references

- https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- https://developers.openai.com/api/docs/guides/safety-best-practices
- https://openai.com/policies/services-agreement/
- https://developers.openai.com/api/docs/pricing
- https://developers.cloudflare.com/workers/configuration/bindings/rate-limiting/