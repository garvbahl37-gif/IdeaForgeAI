import { config } from '../config.js';
import { HttpError } from '../middleware/error.js';

const OFFLINE = "The analysis service isn't reachable. Start it with ml/run.sh and try again.";

async function call(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${config.mlUrl}${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(config.mlTimeoutMs),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError') {
      throw new HttpError(504, 'The analysis took too long. Try again, or shorten the description.');
    }
    throw new HttpError(503, OFFLINE);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : null;
    if (res.status === 422) throw new HttpError(400, detail ?? 'The idea could not be analysed as written.');
    throw new HttpError(502, detail ?? 'The analysis service returned an error.');
  }
  return data;
}

export const ml = {
  health: () => call('/health'),
  corpusMap: () => call('/corpus/map'),
  search: (text, k) => call('/search', { method: 'POST', body: { text, k } }),
  evaluate: (idea) => call('/evaluate', { method: 'POST', body: idea }),
};
