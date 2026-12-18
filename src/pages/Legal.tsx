import { card, cx, PageHeader } from '../components/ui';
import { LEGAL, type LegalDocId } from '../lib/legal';
import { useStore } from '../lib/store';

const BULLET = '• ';

/** A legal text (terms or privacy policy). Kyrgyz readers get the Russian version. */
export default function Legal({ doc }: { doc: LegalDocId }) {
  const { lang, user } = useStore();
  const content = LEGAL[doc][lang === 'en' ? 'en' : 'ru'];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={content.title} to={user ? '/settings' : '/login'} />
      <p className="mb-3 text-sm text-muted">{content.updated}</p>
      <p role="note" className={cx(card, 'mb-5 p-4 text-sm')}>{content.note}</p>
      <div className="space-y-6">
        {content.sections.map((section, index) => {
          const items = section.body.filter((line) => line.startsWith(BULLET));
          const paragraphs = section.body.filter((line) => !line.startsWith(BULLET));
          return (
            <section key={section.title}>
              <h2 className="mb-2 text-lg font-extrabold">{index + 1}. {section.title}</h2>
              {paragraphs.map((text) => <p key={text} className="mb-2 leading-relaxed text-muted">{text}</p>)}
              {items.length > 0 && (
                <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-muted marker:text-accent">
                  {items.map((text) => <li key={text}>{text.slice(BULLET.length)}</li>)}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
