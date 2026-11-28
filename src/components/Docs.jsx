import { useI18n } from '../i18n.jsx';
import ViewIcon from './ViewIcon.jsx';
import './docs.css';

export default function Docs({ onOpen }) {
  const { t } = useI18n();

  const open = (event, view) => {
    event.preventDefault();
    onOpen(view);
  };

  return (
    <div className="docs">
      <header className="docs-head">
        <span className="docs-eyebrow">{t('docs.eyebrow')}</span>
        <h1 className="docs-title">{t('docs.title')}</h1>
        <p className="docs-lede">{t('docs.lede')}</p>
      </header>

      {t('docs.sections').map((section) => (
        <section key={section.id} className="docs-section" aria-labelledby={`docs-${section.id}`}>
          <h2 id={`docs-${section.id}`}>{section.title}</h2>
          {section.text && <p>{section.text}</p>}
          {section.items && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
          {section.views && (
            <div className="docs-views">
              {section.views.map((item) => (
                <article key={item.view} className="docs-view">
                  <h3><ViewIcon view={item.view} /> {t(`nav.${item.view}`)}</h3>
                  <p>{item.text}</p>
                  <ul>{item.items.map((line) => <li key={line}>{line}</li>)}</ul>
                  <a href={`#${item.view}`} onClick={(event) => open(event, item.view)}>{t('home.open')} →</a>
                </article>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
