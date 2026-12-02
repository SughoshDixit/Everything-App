/**
 * Firebase Cloud Functions v2 Gemini Proxy Blueprint (`kuchh-bhii`)
 *
 * NOTE: The Firebase project `kuchh-bhii` is currently on the Spark (free) plan, which
 * does not allow outbound Google API calls from Cloud Functions without Blaze billing.
 * Until Blaze is enabled and this function is deployed, the web/Android app uses the
 * CI-injected `VITE_GEMINI_API_KEY` directly in `src/services/geminiAiService.ts`.
 *
 * Deployment steps (once Blaze is enabled on `kuchh-bhii`):
 *   1. `npm --prefix functions install firebase-functions firebase-admin`
 *   2. `firebase functions:secrets:set GEMINI_API_KEY`
 *   3. `firebase deploy --only functions:geminiProxy`
 *   4. Add the deployed HTTPS URL as GitHub Actions secret `VITE_GEMINI_PROXY_URL`
 *      and remove `VITE_GEMINI_API_KEY` from client builds.
 */

import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

const geminiApiKey = defineSecret('GEMINI_API_KEY');

const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite'
]);

interface ProxyRequestBody {
  model?: string;
  contents?: unknown;
  systemInstruction?: unknown;
  generationConfig?: unknown;
}

export const geminiProxy = onRequest(
  {
    region: 'asia-south1',
    cors: true,
    secrets: [geminiApiKey],
    timeoutSeconds: 60,
    memory: '256MiB'
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: { message: 'Method Not Allowed. Use POST.' } });
      return;
    }

    const body = (req.body || {}) as ProxyRequestBody;
    const requestedModel = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
      ? body.model
      : 'gemini-3.5-flash-lite';

    if (!body.contents) {
      res.status(400).json({ error: { message: 'Missing `contents` payload.' } });
      return;
    }

    const apiKey = geminiApiKey.value();
    if (!apiKey) {
      res.status(500).json({ error: { message: 'GEMINI_API_KEY secret is not configured.' } });
      return;
    }

    const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${requestedModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstreamPayload: Record<string, unknown> = {
      contents: body.contents
    };
    if (body.systemInstruction) {
      upstreamPayload.systemInstruction = body.systemInstruction;
    }
    if (body.generationConfig) {
      upstreamPayload.generationConfig = body.generationConfig;
    }

    try {
      const upstreamRes = await fetch(upstreamUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(upstreamPayload)
      });

      const responseText = await upstreamRes.text();
      res.status(upstreamRes.status).type('application/json').send(responseText);
    } catch (error) {
      res.status(502).json({
        error: {
          message: error instanceof Error ? error.message : 'Upstream Gemini proxy failure.'
        }
      });
    }
  }
);
