// Lecture prudente des variables serveur (module pur : la source des variables est injectée, Deno.env en production).

export type EnvGet = (k: string) => string | undefined

/**
 * Plafond lu dans l'environnement : absent ou vide = valeur par défaut, 0 = sans limite,
 * valeur illisible, décimale ou négative = valeur par défaut (une faute de frappe ne supprime jamais une limite).
 */
export function limitFrom(v: string | undefined, def: number): number {
  if (v === undefined || v.trim() === '') return def
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 ? n : def
}

export function listFrom(v: string | undefined): string[] {
  return (v ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
}

export const denoEnv: EnvGet = k => (typeof Deno !== 'undefined' ? Deno.env.get(k) : undefined)
