// Choix de la langue (Paramètres > Réglages) : langue de l'appareil par défaut, ou français / anglais au choix.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LANG_KEY, setLang, type Lang } from '../../i18n'

type Choice = Lang | 'system'
const stored = (): Choice => { try { const v = localStorage.getItem(LANG_KEY); return v === 'fr' || v === 'en' ? v : 'system' } catch { return 'system' } }

export function LanguageCard() {
  const { t } = useTranslation()
  const [v, setV] = useState<Choice>(stored)
  const pick = (c: Choice) => { setLang(c); setV(c) }
  return (
    <fieldset className="card">
      <legend><h2 style={{ margin: 0 }}>{t('lang.label')}</h2></legend>
      {(['system', 'fr', 'en'] as const).map(c => (
        <label key={c} className="chk">
          <input type="radio" name="lang" checked={v === c} onChange={() => pick(c)} />
          <span>{c === 'system' ? t('lang.system') : t(`lang.${c}`)}</span>
        </label>
      ))}
    </fieldset>
  )
}
