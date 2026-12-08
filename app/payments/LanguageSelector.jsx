import React from 'react';
import { LANGS, LANG_LABELS, getLang, setLang, t, useLanguage } from './i18n.js';

// Persistent language selector. The language lives in ?lang= + localStorage,
// never in the hash, so invite links (#entrada=…) and routes keep working.
export default function LanguageSelector() {
  useLanguage();
  const current = getLang();
  return (
    <div className="pay-lang" role="group" aria-label={t('lang.label')}>
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          className={lang === current ? 'active' : ''}
          aria-pressed={lang === current}
          onClick={() => setLang(lang)}
        >
          {LANG_LABELS[lang]}
        </button>
      ))}
    </div>
  );
}
