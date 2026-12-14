// Accessibilité (axe-core, WCAG 2.1 A/AA) des écrans de la communauté, en français et en anglais, avec de fausses réponses Supabase simulées
// dans le navigateur (aucun vrai serveur). Prérequis : le build de démonstration servi sur le port 4318 :
//   VITE_SUPABASE_URL=https://demo.supabase.co VITE_SUPABASE_ANON_KEY=demo-anon-key-0123456789-not-a-secret npx vite build --outDir /tmp/demo-dist
//   npx vite preview --outDir /tmp/demo-dist --port 4318
// Lancer : node scripts/a11y-social.cjs   (sortie non nulle s'il reste une violation)
const { chromium } = require('playwright')
const U = 'http://localhost:4318/'
let bad = 0
const uid = '00000000-0000-4000-8000-00000000000a', bid = '00000000-0000-4000-8000-00000000000b', cid = '00000000-0000-4000-8000-00000000000c'
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = 'h.' + b64({ sub: uid, role: 'authenticated', exp: 4102444800, email: 'demo@believe.test' }) + '.s'
const session = { access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 99999, expires_at: 4102444800, user: { id: uid, aud: 'authenticated', email: 'demo@believe.test', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Ava Martin' }, created_at: '2026-11-01T00:00:00Z' } }
const now = Date.now(), iso = m => new Date(now - m * 60000).toISOString()
const profile = { id: uid, email: 'demo@believe.test', full_name: 'Ava Martin', language: 'fr', goal: 'elegance', subscription_tier: 'free', pro_trial_ends_at: null, is_migrated: true, role: 'user', referral_code: 'AVA2026X' }
const rpc = {
  my_friends: [{ friendship_id: cid, user_id: bid, name: 'Bella', status: 'accepted', incoming: false, can_view_stories: true, blocked_by_me: false }, { friendship_id: cid.replace(/c$/, 'd'), user_id: '00000000-0000-4000-8000-0000000000ee', name: 'Chloé', status: 'pending', incoming: true, can_view_stories: true, blocked_by_me: false }],
  story_feed: [{ id: cid, user_id: bid, name: 'Bella', media_url: bid + '/s.svg', media_type: 'image', created_at: iso(90), expires_at: iso(-1300), mine: false }],
  my_conversations: [{ conversation_id: cid, title: 'Bella', is_group: false, last_at: iso(5), last_text: 'On se retrouve à 18 h ?', other_id: bid }, { conversation_id: bid, title: 'Équipe lecture', is_group: true, last_at: iso(180), last_text: 'Merci pour la fiche !', other_id: null }],
  conversation_names: [{ user_id: uid, name: 'Ava' }, { user_id: bid, name: 'Bella' }],
  challenge_board: [{ user_id: bid, name: 'Bella', score: 4, status: 'active', me: false }, { user_id: uid, name: 'Ava', score: 3, status: 'active', me: true }],
  touch_activity: null,
}
const tables = {
  messages: [{ id: bid, conversation_id: cid, sender_id: bid, content: 'Coucou ! Tu as vu la leçon de maquillage ?', created_at: iso(30), deleted_at: null, is_hidden_by_moderation: false }, { id: cid, conversation_id: cid, sender_id: uid, content: 'Oui, j’adore ! On se retrouve à 18 h ?', created_at: iso(5), deleted_at: null, is_hidden_by_moderation: false }],
  challenges: [{ id: cid, type: 'streak_7d', title: '7 jours de prière', join_code: 'K7M2QX', config_json: {}, created_by: uid }],
  user_notices: [], referrals: [], shopping_items: [], library_books: [], subscriptions: [], moderation_reports: [],
}
;(async () => {
  const br = await chromium.launch()
  for (const lang of ['fr', 'en']) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: lang === 'fr' ? 'fr-FR' : 'en-US' })
    await ctx.route('https://demo.supabase.co/**', async r => {
      const u = new URL(r.request().url()), m = r.request().method(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-methods': '*' } })
      const json = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(d) })
      if (u.pathname.startsWith('/rest/v1/rpc/')) return json(rpc[u.pathname.split('/').pop()] ?? null)
      if (u.pathname.startsWith('/rest/v1/')) {
        const t = u.pathname.split('/').pop(), one = (r.request().headers()['accept'] || '').includes('vnd.pgrst.object')
        if (t === 'profiles') return json(one ? profile : [profile])
        const rows = tables[t] ?? []; return json(one ? (rows[0] ?? null) : rows, one && !rows[0] ? 406 : 200)
      }
      if (u.pathname.includes('/storage/v1/object/sign/') && m === 'POST') return json({ signedURL: '/object/sign/stories-media/s.svg?token=t' })
      if (u.pathname.includes('/storage/v1/object/sign/')) return r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: cors, body: '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F472B6"/><stop offset="1" stop-color="#7C3AED"/></linearGradient></defs><rect width="540" height="960" fill="url(#g)"/><text x="270" y="480" font-size="46" fill="#fff" text-anchor="middle" font-family="sans-serif">Ma tenue du jour</text></svg>' })
      if (u.pathname.startsWith('/functions/v1/')) return json({ ok: true, plan: null, degraded: true })
      return json({})
    })
    const p = await ctx.newPage()
    await p.goto(U); await p.evaluate(([s, l]) => { localStorage.setItem('believe:sb-auth', JSON.stringify(s)); localStorage.setItem('believe:lang', l); const st = JSON.parse(localStorage.getItem('believe:v2') || 'null'); if (st) { const d = new Date().toISOString().slice(0, 10); st.ui.onboard = true; st.ui.verseDay = d; st.ui.growSeen = d; st.ui.lionName = 'Zara'; localStorage.setItem('believe:v2', JSON.stringify(st)) } }, [session, lang])
    for (const [h, f] of [['#/communaute', 'communaute'], ['#/amis', 'amis'], ['#/messages/' + cid, 'conversation'], ['#/messages', 'messages'], ['#/defis', 'defis'], ['#/evolution', 'evolution']]) {
      await p.goto(U + h); await p.reload(); await p.waitForTimeout(1500)
      if (f === 'defis') { await p.getByRole('button', { name: /7 jours de prière|7 days of prayer/ }).first().click().catch(() => {}); await p.waitForTimeout(600) }
      if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8') + '\n;void 0')
      const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }))
      for (const v of r.violations) console.log(lang, f, v.impact, v.id, v.nodes.length, v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))
      console.log(lang, f, 'violations:', r.violations.length); bad += r.violations.length
    }
    await ctx.close()
  }
  await br.close()
  if (bad) process.exit(1)
})().catch(e => { console.error(e); process.exit(1) })
