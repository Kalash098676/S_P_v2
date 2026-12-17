import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let client = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;
/** Tests swap in a fake client here. */
export const setGeminiClient = (c) => { client = c; };
export const aiEnabled = () => Boolean(client);

const withTimeout = (promise, ms) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms); })]).finally(() => clearTimeout(timer));
};

/**
 * Asks Gemini and returns the parsed result, or null when AI is unavailable.
 * One retry, on the fallback model. Callers always handle null, so the app
 * keeps working without AI.
 */
export async function askGemini({ contents, system, schema, parse, timeoutMs = 12_000, maxTokens = 2048 }) {
  if (!client) return null;
  for (const model of [env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL]) {
    const abort = new AbortController();
    try {
      const res = await withTimeout(client.models.generateContent({
        model,
        contents,
        config: {
          abortSignal: abort.signal, systemInstruction: system, maxOutputTokens: maxTokens, temperature: 0.2,
          ...(schema && { responseMimeType: 'application/json', responseJsonSchema: schema }),
        },
      }), timeoutMs);
      const text = res.text?.trim();
      if (!text) throw new Error('empty answer');
      return parse ? parse(schema ? JSON.parse(text) : text) : text;
    } catch (err) {
      abort.abort();
      console.warn(`[gemini] ${model}: ${String(err.message).slice(0, 200)}`);
      if ([400, 401, 403].includes(err.status)) return null; // retrying cannot help
    }
  }
  return null;
}
