import { LANGUAGES, useI18n } from '../i18n.jsx';

const flags = {
  pt: (
    <svg viewBox="0 0 30 20" aria-hidden="true">
      <rect width="12" height="20" fill="#046a38" />
      <rect x="12" width="18" height="20" fill="#da291c" />
      <circle cx="12" cy="10" r="4.6" fill="none" stroke="#ffe900" strokeWidth="1.6" />
      <path d="M10 7.6h4v3.4a2 2 0 0 1-4 0z" fill="#fff" stroke="#da291c" strokeWidth=".8" />
    </svg>
  ),
  en: (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <clipPath id="flag-uk-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#flag-uk-t)" stroke="#c8102e" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  ),
};

export default function LanguageToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="lang-toggle" role="group" aria-label={t('lang.label')}>
      {LANGUAGES.map((code) => (
        <button
          key={code}
          className={lang === code ? 'selected' : ''}
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          aria-label={t(`lang.${code}`)}
          title={t(`lang.${code}`)}
        >
          {flags[code]}
        </button>
      ))}
    </div>
  );
}
