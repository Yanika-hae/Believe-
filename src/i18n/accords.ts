// Accords du français : un seul point de bascule (cf. `grammar()` dans features/gender). Le texte d’origine est écrit au féminin ;
// pour un homme on l’accorde au masculin, et pour « Préférer ne pas préciser » on choisit des tournures neutres.
// Les pages légales n’utilisent pas `tr()` : elles restent neutres.
import type { Grammar } from '../features/gender/gender'

type Rule = [from: string, m: string, n: string]
/** Expressions d’abord (article compris), puis mots seuls. Respecte la casse de la première lettre. */
const RULES: Rule[] = [
  ['une amie', 'un ami', 'un proche'], ['ton amie', 'ton ami', 'ton proche'], ['mon amie', 'mon ami', 'mon proche'], ['son amie', 'son ami', 'son proche'], ['une proche', 'un proche', 'un proche'],
  ['tes amies', 'tes amis', 'tes proches'], ['mes amies', 'mes amis', 'mes proches'], ['ses amies', 'ses amis', 'ses proches'], ['vos amies', 'vos amis', 'vos proches'],
  ['amies', 'amis', 'proches'], ['amie', 'ami', 'proche'],
  ['majeure', 'majeur', 'majeur(e)'], ['fière', 'fier', 'fier(ère)'], ['connectée', 'connecté', 'connecté(e)'], ['bloquée', 'bloqué', 'bloqué(e)'], ['invitée', 'invité', 'invité(e)'],
  ['prête', 'prêt', 'prêt(e)'], ['seule', 'seul', 'seul(e)'], ['inscrite', 'inscrit', 'inscrit(e)'], ['ajoutée', 'ajouté', 'ajouté(e)'], ['abonnée', 'abonné', 'abonné(e)'],
]
const cache = new Map<string, RegExp>()
const rx = (w: string) => { let r = cache.get(w); if (!r) cache.set(w, r = new RegExp('(?<![\\p{L}])' + w + '(?![\\p{L}])', 'giu')); return r }

export function accord(fr: string, g: Grammar): string {
  if (g === 'f') return fr
  let out = fr
  for (const [from, m, n] of RULES) out = out.replace(rx(from), (hit: string) => { const to = g === 'm' ? m : n; return hit[0] === hit[0].toUpperCase() && hit[0] !== hit[0].toLowerCase() ? to[0].toUpperCase() + to.slice(1) : to })
  return out
}
