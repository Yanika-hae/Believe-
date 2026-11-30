// @vitest-environment node
// Contenus de départ : migration à jour avec la source JSON, insertion réelle sur PostgreSQL, visibilité selon l'offre (A1 gratuit, A2 Pro).
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
// @ts-expect-error module JavaScript sans types
import { OUT, buildSql } from '../../scripts/gen-academy-sql.mjs'
import { A, C, freshDb, rows, service, signUp, user } from './pgkit'

const content = JSON.parse(readFileSync('src/content/academy.json', 'utf8'))
let db: PGlite
beforeAll(async () => { db = await freshDb(); await signUp(db, A, 'a@test.dev'); await signUp(db, C, 'c@test.dev'); await rows(db, service, "UPDATE public.profiles SET subscription_tier = 'pro' WHERE id = $1", [C]) }, 60_000)

describe('Contenus de départ', () => {
  it('la migration correspond exactement à src/content/academy.json (relancer le générateur sinon)', () => {
    expect(readFileSync(OUT, 'utf8')).toBe(buildSql(content))
  })
  it('insérés en base (22 leçons d’élégance, 6 leçons de langue, 40 mots, 7 fiches), rejouables sans doublon', async () => {
    await db.exec(buildSql(content))
    const n = async (t: string) => (await rows<{ n: number }>(db, service, `SELECT count(*)::int AS n FROM public.${t}`))[0].n
    expect([await n('elegance_lessons'), await n('language_lessons'), await n('vocabulary_words'), await n('library_books')]).toEqual([22, 6, 40, 7])
  })
  it('gratuit : A1 visible, A2 réservé à Pro ; fiches de lecture réservées (1 par mois à débloquer)', async () => {
    const lv = async (uid: string) => (await rows<{ cefr_level: string }>(db, user(uid), 'SELECT DISTINCT cefr_level FROM public.language_lessons ORDER BY 1')).map(r => r.cefr_level)
    expect(await lv(A)).toEqual(['A1']); expect(await lv(C)).toEqual(['A1', 'A2'])
    expect(await rows(db, user(A), 'SELECT id FROM public.library_books WHERE is_premium')).toEqual([]); expect(await rows(db, user(A), 'SELECT id FROM public.library_books')).toHaveLength(2)
    expect(await rows(db, user(C), 'SELECT id FROM public.library_books')).toHaveLength(7)
  })
})
