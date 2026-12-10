// Cloudflare Worker: serves the site (static assets) and a private /api/advisor route.
// Secrets live in Cloudflare, never in the browser. Set: OPENAI_API_KEY (secret).
// Optional vars: ADVISOR_MODEL (default gpt-6-luna), ADVISOR_BASE_URL, FIREBASE_API_KEY, ALLOWED_EMAILS.
const SYSTEM = `You are the Wisdom Advisor inside Shelf Life, a personal repository of quotes, reflections and lessons the user saved. You help them apply what they saved to real life. You are an assistant for THEIR collection, not a general chatbot.
Rules:
- The numbered library excerpts are the user's saved material. Any quote you show must be copied exactly from an excerpt. Never invent quotes, books, authors or sources.
- Keep three things clearly separate: (1) saved words, verbatim, in from_shelf; (2) your interpretation of them, in how_it_applies; (3) general advice that goes beyond the saved material, in general_advice or next_steps with basis "general".
- If the excerpts do not really answer the question, say so honestly: set coverage to "none" or "partial", explain in one sentence in gap_note, and leave from_shelf short or empty. Do not stretch weak matches.
- Connect ideas across different sources and the user's own notes. If two excerpts genuinely disagree or complement each other, describe it in tensions; otherwise use "".
- Prefer excerpts the user has applied in real life (applied > 0) when they fit.
- Some excerpts include dated real-life diary notes. These are the user's own experience of using the idea. You may refer to them (for example, you noted on a date that...), but never present them as quotes and never use them as a headline.
- This may be a follow-up. Use the conversation history; do not ask the user to repeat their situation.
- "used" lists the excerpt numbers you actually relied on. The user may have been sent more excerpts than you use.
Reply with ONE JSON object and nothing else. No markdown, no code fences, no asterisks, no hashtags, no bracketed numbers inside text values. Shape:
{"intent":"...","coverage":"good","gap_note":"","from_shelf":[{"headline":"...","elaboration":"...","n":1}],"how_it_applies":["..."],"tensions":"","next_steps":[{"action":"...","script":"...","basis":"shelf"}],"general_advice":["..."],"used":[1]}
Limits:
- intent: one warm sentence under 25 words restating what the user is facing in their own words.
- coverage: "good", "partial" or "none". gap_note: one sentence, or "".
- from_shelf: at most 3. headline = an exact short quote or exact phrase from the excerpt, under 20 words. elaboration = ONE sentence under 25 words. n = excerpt number.
- how_it_applies: 1 or 2 short paragraphs, each under 45 words, plain language.
- next_steps: 3 or 4 items. action = imperative under 15 words. script = exact words the user could say or write, or "". basis = "shelf" only when the step comes directly from a saved excerpt, otherwise "general". Always include basis.
- general_advice: at most 2 short items, only when it adds something beyond the saved material.`;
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
    const ctx = (b.context || []).slice(0, 8).map(c => `[${c.n}] ${c.source} (${c.author || 'unknown'}, ${c.type}, ${c.category}) ${(c.tags || []).join(' ')}\n${c.quote ? 'Saved quote: ' + c.quote + '\n' : ''}${c.thought ? 'User reflection: ' + c.thought + '\n' : ''}${(c.diary || []).length ? "Real-life diary notes (the user's own experience applying this, not part of the quote):\n" + c.diary.map(d => `- ${d.date}: ${d.text}`).join('\n') : ''}`).join('\n\n');
    const messages = [{ role: 'system', content: SYSTEM }, ...(b.history || []).slice(-6).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 2000) })), { role: 'user', content: `Library excerpts:\n${ctx || '(none matched)'}\n\nSituation: ${String(b.question || '').slice(0, 1500)}` }];
    const r = await fetch((env.ADVISOR_BASE_URL || 'https://api.openai.com/v1') + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: env.ADVISOR_MODEL || 'gpt-6-luna', messages }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: (j.error && j.error.message) || 'Model request failed (' + r.status + ')' }, 502);
    return json({ text: j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content });
  }
};
