// Banc de test SQL : PostgreSQL 16 (PGlite, en mémoire) avec une reproduction minimale du socle Supabase
// (rôles anon / authenticated / service_role, schéma auth avec auth.uid() / auth.role(), schéma storage),
// puis application des VRAIES migrations de supabase/migrations dans l'ordre.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SUPABASE_STUB = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT, raw_user_meta_data JSONB DEFAULT '{}'::jsonb);
CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.role', true), '') $$;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT NOT NULL, public BOOLEAN DEFAULT false, file_size_limit BIGINT, allowed_mime_types TEXT[]);
CREATE TABLE storage.objects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT REFERENCES storage.buckets(id), name TEXT NOT NULL, owner UUID);
CREATE FUNCTION storage.foldername(name TEXT) RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated, service_role;
GRANT SELECT ON storage.buckets TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth, storage TO anon, authenticated, service_role;
`

export const MIGRATIONS_DIR = join(__dirname, '..', 'migrations')

export async function freshDb(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(SUPABASE_STUB)
  for (const f of readdirSync(MIGRATIONS_DIR).filter(n => n.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'))
  }
  return db
}

export type Who = { role: 'authenticated'; uid: string } | { role: 'anon' } | { role: 'service_role' }
export const user = (uid: string): Who => ({ role: 'authenticated', uid })
export const anon: Who = { role: 'anon' }
export const service: Who = { role: 'service_role' }

type Tx = Parameters<Parameters<PGlite['transaction']>[0]>[0]

/** Exécute `fn` dans une transaction, sous le rôle et l'identité indiqués (comme PostgREST avec un JWT). */
export async function as<T>(db: PGlite, who: Who, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async tx => {
    await tx.query('SELECT set_config($1, $2, true)', ['request.jwt.claim.role', who.role])
    await tx.query('SELECT set_config($1, $2, true)', ['request.jwt.claim.sub', who.role === 'authenticated' ? who.uid : ''])
    await tx.exec('SET LOCAL ROLE ' + who.role)
    return fn(tx)
  })
}

/** Renvoie le message d'erreur PostgreSQL, ou null si la requête a réussi. */
export async function fails(db: PGlite, who: Who, sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await as(db, who, tx => tx.query(sql, params))
    return null
  } catch (e) {
    return e instanceof Error ? e.message : String(e)
  }
}

export async function rows<T = Record<string, unknown>>(db: PGlite, who: Who, sql: string, params: unknown[] = []): Promise<T[]> {
  return as(db, who, async tx => (await tx.query<T>(sql, params)).rows)
}

/** Crée un compte (comme Supabase Auth) : le trigger handle_new_user crée le profil. */
export async function signUp(db: PGlite, id: string, email: string, meta: Record<string, string> = {}, opts: { accept?: boolean } = {}): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [id, email, JSON.stringify(meta)])
  // Par défaut, le compte de test a accepté les conditions (accès adulte) ; { accept: false } pour tester le refus.
  if (opts.accept !== false) await db.query("UPDATE public.profiles SET terms_version = 'test', terms_accepted_at = NOW(), adult_confirmed_at = NOW() WHERE id = $1", [id])
}

export const A = '00000000-0000-4000-8000-00000000000a'
export const B = '00000000-0000-4000-8000-00000000000b'
export const C = '00000000-0000-4000-8000-00000000000c'
