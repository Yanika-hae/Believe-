// Génère la migration SQL des contenus de départ à partir de src/content/academy.json (source unique, aussi utilisée hors ligne par l'application).
// Lancer : node scripts/gen-academy-sql.mjs   — un test vérifie que la migration est à jour.
import { readFileSync, writeFileSync } from 'node:fs'

export const OUT = 'supabase/migrations/20261130000600_academy_content.sql'
const q = v => (v === null || v === undefined ? 'NULL' : typeof v === 'boolean' || typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'")
const j = v => q(JSON.stringify(v)) + '::jsonb'

export function buildSql(c) {
  const out = ['-- Contenus de départ de l’Académie et de la Bibliothèque (généré par scripts/gen-academy-sql.mjs depuis src/content/academy.json : ne pas modifier à la main).', '-- ON CONFLICT DO NOTHING : rejouable, et les contenus modifiés ensuite depuis le Back-Office ne sont jamais écrasés.', '']
  for (const e of c.elegance) out.push(`INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES (${q(e.id)}, ${q(e.category)}, ${q(e.title)}, ${q(e.content)}, ${e.daily_order}, ${q(e.is_premium)}) ON CONFLICT (id) DO NOTHING;`)
  out.push('')
  for (const l of c.languages) {
    out.push(`INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES (${q(l.id)}, ${q(l.language_code)}, ${q(l.cefr_level)}, ${q(l.title)}, ${j(l.content_json)}, ${q(l.audio_url)}, ${q(l.is_premium)}) ON CONFLICT (id) DO NOTHING;`)
    for (const w of l.words) out.push(`INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES (${q(w.id)}, ${q(l.id)}, ${q(w.term)}, ${q(w.translation)}, ${q(w.phonetic)}, ${q(w.context_sentence)}) ON CONFLICT (id) DO NOTHING;`)
  }
  out.push('')
  for (const b of c.books) out.push(`INSERT INTO public.library_books (id, title, author, domain, summary, key_points_json, takeaways_json, debate_topics_json, quotes_json, current_events_link, is_premium) VALUES (${q(b.id)}, ${q(b.title)}, ${q(b.author)}, ${q(b.domain ?? 'Culture générale')}, ${q(b.summary)}, ${j(b.key_points)}, ${j(b.takeaways)}, ${j(b.debate_topics)}, ${j(b.quotes ?? [])}, ${q(b.current_events_link)}, ${q(b.is_premium)}) ON CONFLICT (id) DO NOTHING;`)
  return out.join('\n') + '\n'
}

if (process.argv[1] && process.argv[1].endsWith('gen-academy-sql.mjs')) {
  writeFileSync(OUT, buildSql(JSON.parse(readFileSync('src/content/academy.json', 'utf8'))))
  console.log('Écrit : ' + OUT)
}
