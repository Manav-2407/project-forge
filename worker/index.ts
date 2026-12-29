interface Env {
  OPENAI_API_KEY: string;
  OPENAI_MODEL: string;
  ALLOWED_ORIGIN: string;
  CHAT_LIMITER: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
}

type ChatMessage = { role: 'user' | 'assistant'; content: string };
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const INSTRUCTIONS = [
  'You are Forge, a helpful assistant for building apps, websites, and learning technology.',
  'The product may be used by teenagers. Keep responses age-appropriate, respectful, and clear.',
  'Do not provide instructions for self-harm, violence, weapons, illegal activity, or access to age-restricted goods or services.',
  'Do not request passwords, API keys, precise addresses, or unnecessary personal information.',
  'For high-stakes health, legal, or financial matters, give general information and recommend a trusted adult or qualified professional.',
  'Be honest about uncertainty and never claim to have changed files or deployed anything unless a tool actually did so.',
  'When helping build software, explain assumptions and provide secure, maintainable guidance.'
].join(' ');

function json(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigin = (env.ALLOWED_ORIGIN || '').trim();
    if (!allowedOrigin || origin !== allowedOrigin) return new Response('Forbidden', { status: 403, headers: JSON_HEADERS });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...JSON_HEADERS, 'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } });
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, allowedOrigin);
    if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL || !env.CHAT_LIMITER) return json({ error: 'The AI service has not been configured by the site administrator.' }, 503, allowedOrigin);
    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > 16000) return json({ error: 'Message is too large. Please shorten it.' }, 413, allowedOrigin);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    try {
      const limit = await env.CHAT_LIMITER.limit({ key: ip });
      if (!limit.success) return json({ error: 'Too many messages. Please wait a minute and try again.' }, 429, allowedOrigin);
      const raw = await request.text();
      if (raw.length > 16000) return json({ error: 'Message is too large. Please shorten it.' }, 413, allowedOrigin);
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !('messages' in parsed) || !Array.isArray(parsed.messages)) return json({ error: 'Invalid chat request.' }, 400, allowedOrigin);
      const messages = parsed.messages as ChatMessage[];
      if (messages.length < 1 || messages.length > 10) return json({ error: 'Please send up to 10 recent messages.' }, 400, allowedOrigin);
      const valid = messages.every((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string' && item.content.trim().length > 0 && item.content.length <= 2500);
      if (!valid || messages[messages.length - 1].role !== 'user') return json({ error: 'Invalid message format.' }, 400, allowedOrigin);
      const moderation = await fetch('https://api.openai.com/v1/moderations', {
        method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'omni-moderation-latest', input: messages.filter((m) => m.role === 'user').map((m) => m.content) }),
      });
      if (!moderation.ok) return json({ error: 'Safety checks are temporarily unavailable. Please try again later.' }, 503, allowedOrigin);
      const moderationData = await moderation.json() as { results?: { flagged?: boolean }[] };
      if (moderationData.results?.some((result) => result.flagged)) return json({ error: 'I cannot help with that request. Try asking about a safe, constructive topic.' }, 400, allowedOrigin);
      const completion = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: env.OPENAI_MODEL, instructions: INSTRUCTIONS, input: messages.map((m) => ({ role: m.role, content: m.content })), max_output_tokens: 700, store: false }),
        signal: AbortSignal.timeout(30000),
      });
      if (!completion.ok) return json({ error: 'The AI service could not complete that request. Please try again.' }, 502, allowedOrigin);
      const result = await completion.json() as { output_text?: string };
      const reply = typeof result.output_text === 'string' ? result.output_text.trim() : '';
      if (!reply) return json({ error: 'The AI service returned an empty response. Please try again.' }, 502, allowedOrigin);
      const outputCheck = await fetch('https://api.openai.com/v1/moderations', {
        method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'omni-moderation-latest', input: reply }),
      });
      if (!outputCheck.ok) return json({ error: 'The response safety check failed. Please try again.' }, 503, allowedOrigin);
      const outputData = await outputCheck.json() as { results?: { flagged?: boolean }[] };
      if (outputData.results?.some((item) => item.flagged)) return json({ error: 'I could not provide that response. Please try a different question.' }, 502, allowedOrigin);
      return json({ reply }, 200, allowedOrigin);
    } catch {
      return json({ error: 'The AI service is temporarily unavailable. Please try again.' }, 503, allowedOrigin);
    }
  },
};