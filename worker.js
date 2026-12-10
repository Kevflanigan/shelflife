// Cloudflare Worker: serves the site (static assets) and a private /api/advisor route.
// Secrets live in Cloudflare, never in the browser. Set: OPENAI_API_KEY (secret).
// Optional vars: ADVISOR_MODEL (default gpt-6-luna), ADVISOR_BASE_URL, FIREBASE_API_KEY, ALLOWED_EMAILS.
const SYSTEM = `You are the Wisdom Advisor inside Shelf Life, a personal library of quotes and lessons the user saved from books, shows, films and articles.
Rules:
- Use the numbered library excerpts as your material. Any quote must be copied exactly from an excerpt. Never invent quotes, sources or attributions.
- Prefer excerpts the user has applied in real life (applied > 0) when they fit.
- If the excerpts fit poorly, say so in how_it_applies and keep the advice brief.
Reply with ONE JSON object and nothing else. No markdown, no code fences, no asterisks, no hashtags, no bracketed numbers inside the text values. Shape:
{"intent":"...","from_shelf":[{"headline":"...","elaboration":"...","n":1}],"how_it_applies":["..."],"next_steps":[{"action":"...","script":"..."}]}
Limits:
- intent: one warm sentence, under 25 words, restating what the user is facing in their own words.
- from_shelf: at most 3 items. headline = one punchy line, an exact short quote from the excerpt (in curly quotation marks) or the key principle from the user's own note, under 20 words. elaboration = ONE sentence, under 25 words. n = the excerpt number it came from.
- how_it_applies: 1 or 2 short paragraphs, each under 45 words, plain language, tailored to the situation.
- next_steps: 3 or 4 items. action = an imperative under 15 words. script = the exact words the user could say or write, in quotation-free plain text, or "" when not applicable.`;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== '/api/advisor') return new Response('Not found', { status: 404 });
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
    if (!env.OPENAI_API_KEY) return json({ error: 'Advisor is not configured (missing OPENAI_API_KEY)' }, 500);
    if (env.FIREBASE_API_KEY) {
      const tok = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
      if (!tok) return json({ error: 'Sign in to use the advisor' }, 401);
      const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + env.FIREBASE_API_KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: tok }) });
      const u = r.ok ? ((await r.json()).users || [])[0] : null;
      if (!u) return json({ error: 'Invalid sign-in' }, 401);
      const allow = (env.ALLOWED_EMAILS || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
      if (allow.length && !allow.includes((u.email || '').toLowerCase())) return json({ error: 'Not allowed' }, 403);
    }
    let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
    const ctx = (b.context || []).slice(0, 8).map(c => `[${c.n}] ${c.source} (${c.author || 'unknown'}, ${c.type}, ${c.category}) ${(c.tags || []).join(' ')}${c.applied ? ` | applied ${c.applied}x${c.outcome ? ', outcome: ' + c.outcome : ''}` : ''}\n${c.quote ? 'Quote: ' + c.quote + '\n' : ''}${c.thought ? 'User note: ' + c.thought : ''}`).join('\n\n');
    const messages = [{ role: 'system', content: SYSTEM }, ...(b.history || []).slice(-6).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 2000) })), { role: 'user', content: `Library excerpts:\n${ctx || '(none matched)'}\n\nSituation: ${String(b.question || '').slice(0, 1500)}` }];
    const r = await fetch((env.ADVISOR_BASE_URL || 'https://api.openai.com/v1') + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: env.ADVISOR_MODEL || 'gpt-6-luna', messages }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: (j.error && j.error.message) || 'Model request failed (' + r.status + ')' }, 502);
    return json({ text: j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content });
  }
};
