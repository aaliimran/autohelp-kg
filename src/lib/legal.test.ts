import { describe, expect, it } from 'vitest';
import { LEGAL, type LegalDocId } from './legal';

const DOCS: LegalDocId[] = ['privacy', 'terms'];
const LANGS = ['ru', 'en'] as const;

describe('legal texts', () => {
  it('have the same structure in Russian and English', () => {
    for (const id of DOCS) {
      const ru = LEGAL[id].ru;
      const en = LEGAL[id].en;
      expect(en.sections.length, `${id}: number of sections`).toBe(ru.sections.length);
      ru.sections.forEach((section, i) => {
        expect(en.sections[i].body.length, `${id}: paragraphs in section ${i + 1}`).toBe(section.body.length);
        // A list item in one language must be a list item in the other.
        section.body.forEach((line, j) => expect(en.sections[i].body[j].startsWith('• '), `${id}: bullet ${i + 1}.${j + 1}`).toBe(line.startsWith('• ')));
      });
    }
  });

  it('have no empty titles or paragraphs, and are clearly marked as drafts with a date', () => {
    for (const id of DOCS) {
      for (const lang of LANGS) {
        const doc = LEGAL[id][lang];
        expect(doc.title.trim()).not.toBe('');
        expect(doc.updated).toMatch(/2026/);
        expect(doc.note.toLowerCase()).toMatch(/черновик|draft/);
        for (const section of doc.sections) {
          expect(section.title.trim()).not.toBe('');
          expect(section.body.length).toBeGreaterThan(0);
          for (const line of section.body) expect(line.trim().length).toBeGreaterThan(2);
        }
      }
    }
  });

  it('name every outside service the app really talks to, so the policy cannot silently go stale', () => {
    // If you add a service that receives user data, add it to this list and to the policy.
    const services = ['Vercel', 'OpenFreeMap', 'OSRM', 'Photon', 'Google Fonts', 'Supabase', 'Telegram'];
    for (const lang of LANGS) {
      const policy = LEGAL.privacy[lang].sections.map((s) => s.body.join(' ')).join(' ');
      for (const name of services) expect(policy, `${lang}: ${name}`).toContain(name);
    }
  });

  it('send people to the support bot and to 112 for emergencies', () => {
    for (const lang of LANGS) {
      const text = (id: LegalDocId) => LEGAL[id][lang].sections.map((s) => s.body.join(' ')).join(' ');
      expect(text('privacy')).toContain('@RoadHelpSupport_bot');
      expect(text('terms')).toContain('@RoadHelpSupport_bot');
      expect(text('terms')).toContain('112');
    }
  });

  it('never promise things the app cannot do yet', () => {
    // Account deletion is not a button yet, so the texts must route it through support.
    for (const lang of LANGS) {
      const rights = LEGAL.privacy[lang].sections.find((s) => /права|rights/i.test(s.title))!.body.join(' ');
      expect(rights).toMatch(/поддерж|support/i);
    }
  });
});
