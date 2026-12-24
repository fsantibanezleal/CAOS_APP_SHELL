// The documentation pages of the gate's fixture (ADR-0017 section 2.1): every page carries the areas its page must have,
// in plain, truthful filler about the fixture itself (a test product that exists to exercise the gate). The self-test
// plants one defect per floor through `plant` (`window.__PLANT__`); clean, every floor holds in both languages.
import { useEffect, useRef, type ReactNode } from 'react';
import { BarChart, Callout, DocSection, Equation, ExecutiveView, Figure, Glossary, InlineMath, PlotCard, SubTabs, Tabs, pick, type BiText } from '../../src/index';
import { UPlotChart } from '../../src/chart';
import executiveData from './executive/executive.json';
import { SECTION_TITLES } from '../../src/content/executive';

type Lang = 'en' | 'es';
const REFS = ['km1927', 'hethcote2000', 'eneuro2020'];

export const PARAGRAPH = {
  en: 'The model divides the population into those who can be infected, those who are infected, and those who have recovered. Each day, contacts between the first two groups produce new infections in proportion to the contact rate, and a fixed share of the infected recover. The epidemic grows while the effective reproduction number stays above one, peaks when the susceptible share falls to the inverse of the basic reproduction number, and ends with part of the population never infected.',
  es: 'El modelo divide la población entre quienes pueden contagiarse, quienes están contagiados y quienes se recuperaron. Cada día, los contactos entre los dos primeros grupos producen contagios nuevos en proporción a la tasa de contacto, y una fracción fija de los contagiados se recupera. La epidemia crece mientras el número reproductivo efectivo es mayor que uno, alcanza su pico cuando la fracción susceptible cae al inverso del número reproductivo básico, y termina con parte de la población sin contagiarse.',
};

const LEDES: Record<string, BiText> = {
  introduction: {
    en: 'This page introduces the fixture product, a small epidemic simulator that exists only to exercise the gate of the shell. It says what the product models, what it leaves out, and how to read its two views, one for a decision maker and one for an engineer. It is not a real forecast.',
    es: 'Esta página presenta el producto de prueba, un pequeño simulador de epidemias que existe solo para ejercitar el verificador del shell. Dice qué modela el producto, qué deja fuera y cómo leer sus dos vistas, una para quien decide y otra para quien construye. No es un pronóstico real.',
  },
  methodology: {
    en: 'This page describes the six method families of the fixture product, four classical and two learned, one per topic. Each topic states what the build computes, the equations it uses and where the description stops being exact. The learned methods here are stand-ins; the fixture trains nothing and predicts nothing real.',
    es: 'Esta página describe las seis familias de métodos del producto de prueba, cuatro clásicas y dos aprendidas, una por tema. Cada tema dice qué calcula el producto, qué ecuaciones usa y dónde la descripción deja de ser exacta. Los métodos aprendidos son marcadores de posición; el producto de prueba no entrena nada ni predice nada real.',
  },
  implementation: {
    en: 'This page explains how the fixture product is built: the architecture, how a result is reproduced, the two engines, the live and precompute boundary, the data contract and the deployment. Every part is deliberately small, because the product exists to exercise the gate and not to serve readers.',
    es: 'Esta página explica cómo se construye el producto de prueba: la arquitectura, cómo se reproduce un resultado, los dos motores, el límite entre lo vivo y lo precalculado, el contrato de datos y el despliegue. Cada parte es deliberadamente pequeña, porque el producto existe para ejercitar el verificador y no para atender lectores.',
  },
  experiments: {
    en: 'This page lists the experiments of the fixture product: two questions, the metrics that answer them, the protocol that keeps them honest and the datasets they use. All of it is synthetic and small on purpose, so the gate can measure its content in seconds. Nothing here is a claim about a real epidemic.',
    es: 'Esta página enumera los experimentos del producto de prueba: dos preguntas, las métricas que las responden, el protocolo que las mantiene honestas y los conjuntos de datos que usan. Todo es sintético y pequeño a propósito, para que el verificador mida su contenido en segundos. Nada de esto afirma algo sobre una epidemia real.',
  },
  benchmark: {
    en: 'This page compares what the fixture product computes with what it should compute, reading its numbers from one committed artifact. It shows the results, a robustness curve, a live control and the provenance of every row, and it states the limits. It is a test page: the numbers are fixtures, not measurements.',
    es: 'Esta página compara lo que calcula el producto de prueba con lo que debería calcular, leyendo sus cifras de un artefacto versionado. Muestra los resultados, una curva de robustez, un control en vivo y la procedencia de cada fila, y declara los límites. Es una página de prueba: las cifras son datos de prueba, no mediciones.',
  },
};

/** The lede of a page; the floor-lede-short plant cuts the experiments lede under the floor. */
export const ledeOf = (id: string, lang: Lang, plant: string) => (plant === 'floor-lede-short' && id === 'experiments' ? pick({ en: 'A short lede.', es: 'Un lede corto.' }, lang) : pick(LEDES[id], lang));

// ------------------------------------------------------------------------------------------------ the building blocks
const para = (lang: Lang, tag: string, n: number) =>
  pick(
    {
      en: `Paragraph ${n} of the ${tag} part, from a test product that exists only to exercise the gate. ${PARAGRAPH.en}`,
      es: `Párrafo ${n} de la parte ${tag}, de un producto de prueba que existe solo para ejercitar el verificador. ${PARAGRAPH.es}`,
    },
    lang,
  );

const Paras = ({ lang, tag, n, from = 1 }: { lang: Lang; tag: string; n: number; from?: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <p key={i}>{para(lang, tag, from + i)}</p>
    ))}
  </>
);

const EQUATIONS = [
  { tex: '\\frac{dS}{dt} = -\\beta \\frac{S I}{N}', en: 'Rate of change of the susceptible group.', es: 'Tasa de cambio del grupo susceptible.' },
  { tex: '\\frac{dI}{dt} = \\beta \\frac{S I}{N} - \\gamma I', en: 'Rate of change of the infected group.', es: 'Tasa de cambio del grupo contagiado.' },
  { tex: '\\frac{dR}{dt} = \\gamma I', en: 'Rate of change of the recovered group.', es: 'Tasa de cambio del grupo recuperado.' },
  { tex: 'R_0 = \\frac{\\beta}{\\gamma}', en: 'The basic reproduction number.', es: 'El número reproductivo básico.' },
];
const Eqs = ({ lang, n, from = 0 }: { lang: Lang; n: number; from?: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const e = EQUATIONS[(from + i) % EQUATIONS.length];
      return <Equation key={i} tex={e.tex} caption={pick(e, lang)} />;
    })}
  </>
);

/** A captioned figure whose labels stay inside its drawing. */
const Fig = ({ lang, label }: { lang: Lang; label: { en: string; es: string } }) => (
  <Figure caption={pick({ en: `A schematic of ${label.en}.`, es: `Un esquema de ${label.es}.` }, lang)}>
    <svg className="fig-svg" viewBox="0 0 320 120" role="img" aria-label={pick(label, lang)}>
      <rect x="10" y="20" width="300" height="80" rx="6" fill="var(--color-surface-2)" stroke="var(--color-border)" />
      <text x="24" y="52" fontSize="13" fill="var(--color-fg)">
        {pick(label, lang)}
      </text>
      <text x="24" y="78" fontSize="11" fill="var(--color-fg-subtle)">
        {pick({ en: 'a drawing of the test product', es: 'un dibujo del producto de prueba' }, lang)}
      </text>
    </svg>
  </Figure>
);

const Honest = ({ lang, tag }: { lang: Lang; tag: string }) => (
  <Callout variant="honest" title={pick({ en: 'What is exact here', es: 'Qué es exacto aquí' }, lang)}>
    {pick({ en: `The ${tag} part is exact for the fixture and illustrative for any real epidemic; the fixture predicts nothing.`, es: `La parte ${tag} es exacta para el producto de prueba e ilustrativa para cualquier epidemia real; el producto de prueba no predice nada.` }, lang)}
  </Callout>
);

const Note = ({ lang }: { lang: Lang }) => (
  <Callout variant="note" title={pick({ en: 'Where it works and where it fails', es: 'Dónde funciona y dónde falla' }, lang)}>
    {pick({ en: 'It works for a well-mixed population of fixed size and fails when people move between groups.', es: 'Funciona para una población bien mezclada de tamaño fijo y falla cuando las personas pasan de un grupo a otro.' }, lang)}
  </Callout>
);

/** CSS that makes the text of the executive view unreadable while it stays in the page, one per plant (each used to pass the old gate). */
const HIDE_STYLE: Record<string, string> = {
  'area-hidden-textindent': '.caos-exec p, .caos-exec dd, .caos-exec li > div { text-indent: -10000px; white-space: nowrap; }',
  'area-hidden-tinyfont': '.caos-exec [data-exec-field] { font-size: 1px !important; line-height: 16px; }',
  'area-hidden-clippath': '.caos-exec [data-exec-field] { clip-path: inset(0 0 100% 0); }',
  'area-hidden-filler': '.caos-exec [data-exec-field] { opacity: 0; }',
  // the lede held to a narrow measure, and the executive view held to a fraction of the column (Felipe, 2026-10-13)
  'lede-narrow': '.lede { max-width: 40ch; }',
  'exec-narrow': '.caos-exec { max-width: 40rem; }',
  // sub-tabs 2 to 5 cannot be reached: the gate's walk never opens them
  'exec-tab-unreachable': '.caos-exec [data-exec-tabs] [role="tab"]:not(.active) { display: none; }',
};
const HIDE_ES = '.caos-exec p, .caos-exec dd, .caos-exec span, .caos-exec strong { color: transparent !important; }';

/** The text a plant writes into a rendered field, bypassing the component's own validation (the gate must catch it on the page). */
const WORDS31 = Array.from({ length: 31 }, (_, i) => `word${i}`).join(' ');
const CLEAN_KEY = { en: 'Wards learn they are short of staff only days before the shift, and planned surgery pays for it.', es: 'Las salas saben que les falta personal solo días antes del turno, y la cirugía programada lo paga.' };
const DOM_PLANT: Record<string, Record<'en' | 'es', string>> = {
  'exec-long-sentence': { en: `${WORDS31}.`, es: `${WORDS31}.` },
  'exec-es-only-long': { en: CLEAN_KEY.en, es: `${WORDS31}.` },
  'exec-citation-inline': { en: 'Admissions rose (Smith et al., 2019).', es: 'Los ingresos subieron (Smith et al., 2019).' },
  'exec-equation-text': { en: 'Admissions follow $x = y$.', es: 'Los ingresos siguen $x = y$.' },
  // the rubric's labels and questions printed on the page (Felipe, 2026-10-13: ideas and language, never the labels)
  'exec-rubric-label': { en: 'AI Transformation Story', es: 'Posicionamiento 4C' },
  'exec-rubric-question': { en: 'Built for a C-suite exec?', es: '¿Confiaría en ellos frente a un ejecutivo?' },
  'exec-rubric-label-es': { en: 'AI Transformation Story', es: 'Posicionamiento 4C' },
  'exec-rubric-question-es': { en: 'Built for a C-suite exec?', es: '¿Confiaría en ellos frente a un ejecutivo?' },
  // promotional or client-bound wording (Felipe, 2026-10-13): one plant per word, written into the key message of the rendered view
  'exec-promo-our-client': { en: 'Our client cuts agency hours in every ward.', es: CLEAN_KEY.es },
  'exec-promo-nuestro-cliente': { en: CLEAN_KEY.en, es: 'Nuestro cliente reduce las horas de agencia en cada sala.' },
  'exec-promo-contact-us': { en: 'Contact us to see the ward forecast.', es: CLEAN_KEY.es },
  'exec-promo-contactenos': { en: CLEAN_KEY.en, es: 'Contáctenos para ver el pronóstico por sala.' },
  'exec-promo-buy': { en: 'Buy the forecast before winter.', es: CLEAN_KEY.es },
  'exec-promo-comprar': { en: CLEAN_KEY.en, es: 'Hay que comprar el pronóstico antes del invierno.' },
  'exec-promo-price': { en: 'The price falls as wards join.', es: CLEAN_KEY.es },
  'exec-promo-precio': { en: CLEAN_KEY.en, es: 'El precio baja a medida que se suman salas.' },
  'exec-promo-offer': { en: 'The offer ends in December.', es: CLEAN_KEY.es },
  'exec-promo-oferta': { en: CLEAN_KEY.en, es: 'La oferta termina en diciembre.' },
};

const clip = (list: any[], n: number) => list.splice(n);
const unquantified = (d: any) => d.pain.causes.forEach((cause: any) => {
  cause.weight = null;
  cause.weight_note = {
    en: 'Published evidence does not quantify the relative contributions of these causes.',
    es: 'La evidencia publicada no cuantifica las contribuciones relativas de estas causas.',
  };
});
/** The data file of the fixture, with the defect of a data plant (the page then shows the validator's reason, or the gate catches the rule). */
const DATA_PLANT: Record<string, (d: any) => void> = {
  'legit-unquantified-shares': unquantified,
  'legit-unquantified-mixed': (d) => { unquantified(d); d.pain.causes[0].weight = 35; },
  'exec-unquantified-no-note': (d) => { unquantified(d); delete d.pain.causes[0].weight_note; },
  'exec-invalid-data': (d) => {
    delete d.title;
    d.tagline = 'an extra field';
  },
  // the floors of the structure, one plant each: too few rows (and too many for the headline figures)
  'exec-headline-one': (d) => clip(d.headline_figures, 1),
  'exec-headline-four': (d) => d.headline_figures.push(JSON.parse(JSON.stringify(d.headline_figures[0]))),
  'exec-pain-one-paragraph': (d) => clip(d.pain.paragraphs, 1),
  'exec-pain-bearers-two': (d) => clip(d.pain.bearers, 2),
  'exec-pain-figures-one': (d) => clip(d.pain.figures, 1),
  'exec-pain-causes-two': (d) => clip(d.pain.causes, 2),
  'exec-pain-causes-over': (d) => d.pain.causes.forEach((c: any) => (c.weight = 60)),
  'exec-context-forces-two': (d) => clip(d.context.forces, 2),
  'exec-context-no-evidence': (d) => clip(d.context.evidence, 0),
  'exec-situation-roles-two': (d) => clip(d.situation.roles, 2),
  'exec-situation-sota-two': (d) => clip(d.situation.state_of_the_art, 2),
  'exec-situation-no-status': (d) => delete d.situation.status,
  'exec-trends-two': (d) => clip(d.trends.items, 2),
  'exec-trend-kind': (d) => (d.trends.items[0].kind = 'fashion'),
  'exec-trend-horizon': (d) => (d.trends.items[0].horizon = 'next_week'),
  'exec-trend-no-signal-source': (d) => delete d.trends.items[0].signal.source,
  'exec-proposal-actions-two': (d) => clip(d.proposal.actions, 2),
  'exec-proposal-no-risks': (d) => clip(d.proposal.risks, 0),
  'exec-proposal-no-unknowns': (d) => clip(d.proposal.unknowns, 0),
  'exec-action-owner-stranger': (d) => (d.proposal.actions[0].owner = { en: 'The minister', es: 'La ministra' }),
  'exec-key-message-missing': (d) => delete d.context.key_message,
  'exec-paragraph-short': (d) => (d.pain.paragraphs[0].en = 'Too short to be a paragraph of substance.'),
  // the 4 C's of the proposal
  'exec-four-cs-fifth': (d) => d.proposal.four_cs.push({ c: { en: 'Cause', es: 'Causa' }, applies: { en: 'It ties to the problem.', es: 'Se ata al problema.' } }),
  'exec-four-cs-missing': (d) => delete d.proposal.four_cs,
  'exec-four-cs-renamed': (d) => (d.proposal.four_cs[1].c.en = 'Contexts'),
  'exec-four-cs-reordered': (d) => ([d.proposal.four_cs[0], d.proposal.four_cs[1]] = [d.proposal.four_cs[1], d.proposal.four_cs[0]]),
  'exec-four-cs-no-applies': (d) => delete d.proposal.four_cs[2].applies,
  // the sources are links
  'exec-source-no-url': (d) => delete d.sources[0].url,
  'exec-source-http': (d) => (d.sources[0].url = 'http://example.org/report'),
  'exec-source-file-citation': (d) => (d.sources[0].note = { en: 'Report file 2026080375, section 2', es: 'Informe archivo 2026080375, sección 2' }),
  'exec-source-unknown-id': (d) => (d.pain.figures[0].source = 'nothing'),
  'exec-source-uncited': (d) => d.sources.push({ id: 'spare', title: { en: 'A spare source', es: 'Una fuente de repuesto' }, url: 'https://example.org/spare' }),
};

function executiveDataFor(plant: string) {
  const d = JSON.parse(JSON.stringify(executiveData));
  DATA_PLANT[plant]?.(d);
  return d;
}

/** The executive view of the fixture: the shell's ExecutiveView on the fixture data file, plus the plants of the gate's executive check. */
function ExecutiveFixture({ lang, plant }: { lang: Lang; plant: string }) {
  const box = useRef<HTMLDivElement | null>(null);
  const injected = DOM_PLANT[plant];
  useEffect(() => {
    // write the plant into the key message of the rendered view whenever it is on the page (the sub-tabs render one section at
    // a time), and change the structure of the view the way a plant needs: a source note written as prose with no link, the key
    // message moved off the top, the landing block or the onward links removed, the technical link reworded
    const apply = () => {
      const root = box.current;
      if (!root) return;
      const el = root.querySelector('[data-exec-field="pain.key_message"]');
      if (el && injected && el.textContent !== injected[lang]) el.textContent = injected[lang];
      const note = root.querySelector('[data-exec-notes] > li');
      const prose = lang === 'en' ? 'Stability report, section 2, page 14, file 2026080375.' : 'Informe de estabilidad, sección 2, página 14, archivo 2026080375.';
      if (note && plant === 'exec-note-no-link' && note.textContent !== prose) note.textContent = prose;
      if (plant === 'exec-key-not-first') {
        for (const section of root.querySelectorAll('[data-exec-section]')) {
          const key = section.querySelector('[data-exec-key-message]');
          if (key && key !== section.lastElementChild) section.appendChild(key);
        }
      }
      if (plant === 'exec-no-landing') root.querySelector('[data-exec-landing]')?.remove();
      if (plant === 'exec-links-missing') root.querySelector('[data-exec-links]')?.remove();
      const technical = root.querySelector('[data-exec-link="technical"]');
      if (plant === 'exec-link-wording' && technical && technical.textContent !== 'Read more') technical.textContent = 'Read more';
    };
    apply();
    if (!box.current) return undefined;
    const watch = new MutationObserver(apply);
    watch.observe(box.current, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [injected, lang, plant]);
  if (plant === 'exec-sections-stacked') {
    // the sections stacked in one scroll, the way shell 0.12.0 showed them: they are not sub-tabs
    return (
      <div className="caos-exec" data-executive-view="" data-executive-schema="2.1.0" data-executive-valid="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <section key={n} className="caos-exec-section" data-exec-section={n} aria-label={pick(SECTION_TITLES[n - 1], lang)}>
            <p className="caos-exec-key" data-exec-key-message="">
              {pick(CLEAN_KEY, lang)}
            </p>
          </section>
        ))}
        <aside>
          <ol data-exec-notes="" />
        </aside>
      </div>
    );
  }
  if (plant === 'exec-old-areas') {
    // the four areas of shell 0.11, composed by hand: they are not an executive view
    return (
      <>
        <DocSection title={{ en: 'The initiative', es: 'La iniciativa' }} area="initiative" noRefsReason={{ en: 'A business summary of the fixture.', es: 'Un resumen de negocio del producto de prueba.' }}>
          <Paras lang={lang} tag={pick({ en: 'initiative', es: 'iniciativa' }, lang)} n={1} />
        </DocSection>
        <DocSection title={{ en: 'The outcomes', es: 'Los resultados' }} area="outcomes" noRefsReason={{ en: 'A business summary of the fixture.', es: 'Un resumen de negocio del producto de prueba.' }}>
          <Paras lang={lang} tag={pick({ en: 'outcomes', es: 'resultados' }, lang)} n={1} />
        </DocSection>
      </>
    );
  }
  const css = HIDE_STYLE[plant] ?? (plant === 'floor-exec-transparent-es' && lang === 'es' ? HIDE_ES : undefined);
  return (
    <div ref={box}>
      {css && <style>{css}</style>}
      <ExecutiveView data={executiveDataFor(plant)} base="/" />
      {plant === 'exec-fifth-section' && (
        <DocSection title={{ en: 'A fifth section', es: 'Una quinta sección' }} noRefsReason={{ en: 'A planted section that cites nothing.', es: 'Una sección plantada que no cita nada.' }}>
          <Paras lang={lang} tag="fifth" n={1} />
        </DocSection>
      )}
      {plant === 'exec-stranger-text' && <p>{pick({ en: 'A paragraph a product placed beside the executive view.', es: 'Un párrafo que un producto puso junto a la vista ejecutiva.' }, lang)}</p>}
      {plant === 'floor-exec-equation' && <Equation tex="R_0 = \frac{\beta}{\gamma}" caption={pick({ en: 'A planted equation.', es: 'Una ecuación plantada.' }, lang)} />}
    </div>
  );
}

const GLOSSARY = [
  ['S(t)', { en: 'susceptible people at day t', es: 'personas susceptibles el día t' }],
  ['I(t)', { en: 'infected people at day t', es: 'personas contagiadas el día t' }],
  ['R(t)', { en: 'recovered people at day t', es: 'personas recuperadas el día t' }],
  ['N', { en: 'the fixed population size', es: 'el tamaño fijo de la población' }],
  ['β', { en: 'the contact rate', es: 'la tasa de contacto' }],
  ['γ', { en: 'the recovery rate', es: 'la tasa de recuperación' }],
  ['R0', { en: 'the basic reproduction number', es: 'el número reproductivo básico' }],
  ['Re', { en: 'the effective reproduction number', es: 'el número reproductivo efectivo' }],
  ['t', { en: 'time in days', es: 'tiempo en días' }],
  ['Ipeak', { en: 'the largest infected count', es: 'el mayor número de contagiados' }],
] as const;

/** The governing mathematics: three captioned equations and the symbol glossary. `area` is what the section declares. */
function MathSection({ lang, plant, area }: { lang: Lang; plant: string; area: string | undefined }) {
  const glossary = GLOSSARY.slice(0, plant === 'floor-glossary-nine' ? 9 : 10).map(([term, def]) => ({ term, definition: def }));
  return (
    <DocSection title={{ en: 'The governing mathematics', es: 'La matemática que gobierna' }} area={area} refs={REFS}>
      <Eqs lang={lang} n={3} />
      {plant === 'floor-glossary-hidden' ? (
        // ten items in the page, one of them visible
        <dl className="caos-glossary" data-glossary="" aria-label={pick({ en: 'Symbols', es: 'Símbolos' }, lang)}>
          {GLOSSARY.map(([term, def], i) => (
            <div className="caos-glossary-item" data-glossary-item="" key={term} style={i === 0 ? undefined : { display: 'none' }}>
              <dt>{term}</dt>
              <dd>{pick(def, lang)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <Glossary entries={glossary} ariaLabel={{ en: 'Symbols', es: 'Símbolos' }} />
      )}
    </DocSection>
  );
}

function Technical({ lang, plant }: { lang: Lang; plant: string }) {
  const mathArea = plant === 'floor-five-sections' || plant === 'floor-waiver-other' ? undefined : 'math';
  return (
    <>
      <DocSection title={{ en: 'The problem', es: 'El problema' }} area="problem" refs={REFS}>
        <Paras lang={lang} tag={pick({ en: 'problem', es: 'problema' }, lang)} n={2} />
      </DocSection>
      <DocSection title={{ en: 'The principles', es: 'Los principios' }} area="principles" refs={REFS}>
        <Paras lang={lang} tag={pick({ en: 'principles', es: 'principios' }, lang)} n={2} />
      </DocSection>
      {plant === 'floor-math-outside' ? (
        // the area is declared outside both views; the technical view keeps its three equations in a section with no area
        <DocSection title={{ en: 'The equations', es: 'Las ecuaciones' }} refs={REFS}>
          <Eqs lang={lang} n={3} />
        </DocSection>
      ) : (
        <MathSection lang={lang} plant={plant} area={mathArea} />
      )}
      <DocSection title={{ en: 'The pipeline', es: 'El flujo' }} area="pipeline" refs={REFS}>
        <Fig lang={lang} label={{ en: 'the pipeline', es: 'el flujo' }} />
        {plant === 'floor-steps-hidden' ? (
          <ol>
            <li>{pick({ en: 'Read the artifact', es: 'Leer el artefacto' }, lang)}</li>
            <li style={{ display: 'none' }}>{pick({ en: 'Integrate the model', es: 'Integrar el modelo' }, lang)}</li>
            <li style={{ display: 'none' }}>{pick({ en: 'Draw the result', es: 'Dibujar el resultado' }, lang)}</li>
            <li style={{ display: 'none' }}>{pick({ en: 'Report the state', es: 'Informar el estado' }, lang)}</li>
          </ol>
        ) : plant === 'floor-steps-empty' ? (
          <ol>
            <li />
            <li />
            <li />
            <li />
          </ol>
        ) : plant === 'floor-pipeline-unordered' || plant === 'floor-waiver-other' ? (
          <ul>
            <li>{pick({ en: 'Read the artifact', es: 'Leer el artefacto' }, lang)}</li>
            <li>{pick({ en: 'Integrate the model', es: 'Integrar el modelo' }, lang)}</li>
            <li>{pick({ en: 'Draw the result', es: 'Dibujar el resultado' }, lang)}</li>
            <li>{pick({ en: 'Report the state', es: 'Informar el estado' }, lang)}</li>
          </ul>
        ) : (
          <ol>
            <li>{pick({ en: 'Read the artifact', es: 'Leer el artefacto' }, lang)}</li>
            <li>{pick({ en: 'Integrate the model', es: 'Integrar el modelo' }, lang)}</li>
            <li>{pick({ en: 'Draw the result', es: 'Dibujar el resultado' }, lang)}</li>
            <li>{pick({ en: 'Report the state', es: 'Informar el estado' }, lang)}</li>
          </ol>
        )}
      </DocSection>
      <DocSection title={{ en: 'What is exact', es: 'Qué es exacto' }} area="honesty" refs={REFS}>
        <p>{para(lang, pick({ en: 'honesty', es: 'honestidad' }, lang), 1)}</p>
        {plant !== 'floor-honesty-none' && <Honest lang={lang} tag={pick({ en: 'honesty', es: 'honestidad' }, lang)} />}
      </DocSection>
      {plant === 'floor-area-unknown' && (
        <DocSection title={{ en: 'An extra part', es: 'Una parte extra' }} area="extras" refs={REFS}>
          <Paras lang={lang} tag="extra" n={1} />
        </DocSection>
      )}
    </>
  );
}

function Introduction({ lang, plant }: { lang: Lang; plant: string }) {
  if (plant === 'floor-no-executive') return <Technical lang={lang} plant={plant} />;
  const tabs = [
    { id: 'executive', label: pick({ en: 'Executive', es: 'Ejecutiva' }, lang), content: <ExecutiveFixture lang={lang} plant={plant} /> },
    { id: 'technical', label: pick({ en: 'Technical', es: 'Técnica' }, lang), content: <Technical lang={lang} plant={plant} /> },
  ];
  const views = (
    <Tabs
      ariaLabel={pick({ en: 'Views of the introduction', es: 'Vistas de la introducción' }, lang)}
      tabs={plant === 'floor-exec-second' ? [tabs[1], tabs[0]] : tabs}
      // refs-mid needs a references block in the open view, and only the technical view cites works
      initial={plant === 'floor-exec-not-default' || plant === 'refs-mid' ? 'technical' : undefined}
    />
  );
  // the math section above the views: it shows in the executive view too
  return plant === 'floor-math-outside' ? (
    <>
      <MathSection lang={lang} plant={plant} area="math" />
      {views}
    </>
  ) : (
    views
  );
}

// ----------------------------------------------------------------------------------------------------- Methodology
type Method = { id: string; label: BiText; kind: 'classical' | 'learned'; extra?: ReactNode };

function MethodSection({ lang, m, plant }: { lang: Lang; m: Method; plant: string }) {
  const is = (p: string) => plant === p && m.id === 'theory';
  const eqs = plant === 'floor-method-equations' && m.id === 'numerics' ? 1 : 2;
  const dense = is('floor-method-dense') ? 3 : is('floor-hidden') ? 2 : 4;
  const tag = pick(m.label as { en: string; es: string }, lang);
  return (
    <DocSection
      title={m.label}
      area="method"
      kind={m.kind}
      refs={is('floor-method-norefs') ? undefined : REFS}
      noRefsReason={is('floor-method-norefs') ? { en: 'A planted method that cites nothing and says so.', es: 'Un método plantado que no cita nada y lo dice.' } : undefined}
    >
      {is('legit-math-comma') ? (
        <>
          <MathParagraph lang={lang} />
          <Paras lang={lang} tag={tag} n={3} from={2} />
        </>
      ) : is('math-over-text') ? (
        // the tolerance for the invisible parts of KaTeX must not admit its glyphs: math drawn over a dense paragraph still hides it
        <>
          <Paras lang={lang} tag={tag} n={1} />
          <div style={{ position: 'relative' }}>
            <p>{para(lang, tag, 2)}</p>
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
              <InlineMath tex={'\\Huge \\mathrm{' + 'MMMMMMMMMMMMMMMMMMMMMMMM'.repeat(6) + '}'} />
            </span>
          </div>
          <Paras lang={lang} tag={tag} n={2} from={3} />
        </>
      ) : is('long-document-covered') ? (
        // a long document in which one of the four dense paragraphs lies under an opaque cover: it must still not count
        <>
          <Paras lang={lang} tag={tag} n={1} />
          <div style={{ position: 'relative' }}>
            <p>{para(lang, tag, 2)}</p>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'var(--color-bg)' }} />
          </div>
          <Paras lang={lang} tag={tag} n={2} from={3} />
        </>
      ) : is('floor-duplicate') ? Array.from({ length: 4 }, (_, i) => <p key={i}>{para(lang, tag, 1)}</p>) : <Paras lang={lang} tag={tag} n={dense} />}
      {is('floor-hidden') && (
        <>
          <p style={{ display: 'none' }}>{para(lang, tag, 91)}</p>
          <p style={{ display: 'none' }}>{para(lang, tag, 92)}</p>
        </>
      )}
      <Eqs lang={lang} n={eqs} />
      {!(plant === 'floor-method-figure' && m.id === 'numerics') && <Fig lang={lang} label={{ en: `the ${(m.label as { en: string }).en} method`, es: `el método ${(m.label as { es: string }).es}` }} />}
      <Honest lang={lang} tag={tag} />
      {is('floor-method-honest') && <Honest lang={lang} tag={`${tag} (second)`} />}
      {is('legit-method-view-tabs') && (
        // view tabs of one figure inside the method section: they belong to the section, they are not topics
        <SubTabs
          ariaLabel={pick({ en: 'Views of the method', es: 'Vistas del método' }, lang)}
          tabs={[
            { id: 'one-d', label: '1D', content: <p>{pick({ en: 'In one dimension the groups mix evenly along a line and the epidemic moves as a front.', es: 'En una dimensión los grupos se mezclan por igual a lo largo de una línea y la epidemia avanza como un frente.' }, lang)}</p> },
            { id: 'two-d', label: '2D', content: <p>{pick({ en: 'In two dimensions the front becomes a ring that spreads out from the first infected place.', es: 'En dos dimensiones el frente se vuelve un anillo que se extiende desde el primer lugar contagiado.' }, lang)}</p> },
          ]}
        />
      )}
    </DocSection>
  );
}

const MARGIN_REGION = (lang: Lang) => (
  <div>
    <div style={{ height: 400 }}>
      <p>{pick(PARAGRAPH, lang)}</p>
    </div>
    <div role="region" aria-label={pick({ en: 'Nearly as tall as the page', es: 'Casi tan alto como la página' }, lang)} tabIndex={0} style={{ height: 'calc(100vh - 91px)' }}>
      <p>{pick(PARAGRAPH, lang)}</p>
    </div>
  </div>
);

/**
 * Issue 196: a document whose real scroll extent is far over the old fixed budget of 600 samples. Every scrollport is a
 * short region that holds a long run of blank space between two readable paragraphs, so the walk has many positions to
 * visit and every word is still readable. The count scales with the number of regions, as DinHot's tables and slides do.
 */
const LongScrollports = ({ lang, regions = 4 }: { lang: Lang; regions?: number }) => (
  <div>
    {Array.from({ length: regions }, (_, i) => (
      <div key={i} role="region" aria-label={pick({ en: `Long listing ${i + 1}`, es: `Listado largo ${i + 1}` }, lang)} tabIndex={0} style={{ height: 200, overflowY: 'auto' }}>
        <p>{pick({ en: `Listing ${i + 1} opens here.`, es: `El listado ${i + 1} abre aquí.` }, lang)}</p>
        <div aria-hidden="true" style={{ height: 15000 }} />
        <p>{pick({ en: `Listing ${i + 1} ends here.`, es: `El listado ${i + 1} termina aquí.` }, lang)}</p>
      </div>
    ))}
  </div>
);

/** A dense paragraph whose inline math ends in a subscript and is followed at once by a comma (DinHot, Methodology, Trap metrics). */
const MathParagraph = ({ lang }: { lang: Lang }) => (
  <p>
    {pick({ en: 'The reported trapping depth uses the signed power', es: 'La profundidad de atrapamiento informada usa la potencia con signo' }, lang)} <InlineMath tex="P_{\mathrm{trap}}" />
    {pick({ en: ', while the efficiency uses the raw', es: ', mientras que la eficiencia usa la potencia bruta' }, lang)} <InlineMath tex="P_{\mathrm{in}}" />
    {pick({ en: ' of the same run, so both read from one record. Each day, contacts between the first two groups produce new infections in proportion to the contact rate, and a fixed share of the infected recover, which is the whole model of this fixture.', es: ' de la misma corrida, así que ambas salen de un solo registro. Cada día, los contactos entre los dos primeros grupos producen contagios nuevos en proporción a la tasa de contacto, y una fracción fija de los contagiados se recupera, que es todo el modelo de este producto de prueba.' }, lang)}
  </p>
);

function Methodology({ lang, plant }: { lang: Lang; plant: string }) {
  const methods: Method[] = [
    { id: 'theory', label: { en: 'Theory', es: 'Teoría' }, kind: 'classical', extra: plant === 'legit-long-document' || plant === 'long-document-covered' ? <LongScrollports lang={lang} /> : undefined },
    { id: 'numerics', label: { en: 'Numerics', es: 'Numérica' }, kind: 'classical' },
    // taller than the page's scroll box and shorter than the window: reachable (known shell defect 18)
    { id: 'notes', label: { en: 'Notes', es: 'Notas' }, kind: 'classical', extra: <div style={{ height: 'calc(100vh - 40px)' }}><p>{pick(PARAGRAPH, lang)}</p></div> },
    // a focusable block below the fold, a few pixels shorter than the page's scroll box (known shell defect 25)
    { id: 'margins', label: { en: 'Margins', es: 'Márgenes' }, kind: 'classical', extra: MARGIN_REGION(lang) },
    { id: 'surrogate', label: { en: 'Surrogate', es: 'Sustituto' }, kind: 'learned' },
    { id: 'ood', label: { en: 'Novelty', es: 'Novedad' }, kind: plant === 'floor-method-learned' ? 'classical' : 'learned' },
  ];
  const shown = plant === 'floor-method-topics' ? methods.slice(0, 5) : methods;
  return (
    <Tabs
      ariaLabel={pick({ en: 'Methodology parts', es: 'Partes de la metodología' }, lang)}
      tabs={shown.map((m) => ({
        id: m.id,
        label: pick(m.label, lang),
        content: (
          <>
            {m.extra}
            <MethodSection lang={lang} m={m} plant={plant} />
          </>
        ),
      }))}
    />
  );
}

// -------------------------------------------------------------------------------------------------- Implementation
/** The five parts of the old long section, kept so the sticky list has a long section to stay in view of (G12). */
const LongParts = ({ lang }: { lang: Lang }) => (
  <>
    {[1, 2, 3, 4, 5].map((k) => (
      <DocSection key={k} title={{ en: `Part ${k}`, es: `Parte ${k}` }} refs={k === 5 ? undefined : REFS} noRefsReason={k === 5 ? { en: 'A summary of the parts above.', es: 'Un resumen de las partes anteriores.' } : undefined}>
        <p>{pick(PARAGRAPH, lang)}</p>
        {k === 1 && <Eqs lang={lang} n={1} from={1} />}
      </DocSection>
    ))}
  </>
);

function Implementation({ lang, plant }: { lang: Lang; plant: string }) {
  const lbl = (en: string, es: string) => pick({ en, es }, lang);
  const sub = (label: string, tabs: { id: string; label: string; content: ReactNode }[]) => (
    <SubTabs orientation="vertical" ariaLabel={label} tabs={tabs} />
  );
  const arch = plant !== 'floor-impl-architecture';
  const lanesEs = plant === 'floor-es-area' && lang === 'es';
  const core = [
    {
      id: 'architecture',
      label: lbl('Architecture', 'Arquitectura'),
      content: (
        <>
          {arch ? (
            <DocSection title={{ en: 'The architecture', es: 'La arquitectura' }} area="architecture" refs={REFS}>
              <Fig lang={lang} label={{ en: 'the architecture', es: 'la arquitectura' }} />
            </DocSection>
          ) : (
            <DocSection title={{ en: 'The architecture', es: 'La arquitectura' }} refs={REFS}>
              <Paras lang={lang} tag="architecture" n={1} />
            </DocSection>
          )}
          <LongParts lang={lang} />
        </>
      ),
    },
    {
      id: 'reproducibility',
      label: lbl('Reproducibility', 'Reproducibilidad'),
      content: (
        <DocSection title={{ en: 'Reproducibility', es: 'Reproducibilidad' }} area="reproducibility" refs={REFS}>
          <Paras lang={lang} tag="reproducibility" n={1} />
          <Note lang={lang} />
        </DocSection>
      ),
    },
    {
      id: 'engine-sir',
      label: lbl('Engine: SIR', 'Motor: SIR'),
      content: (
        <DocSection title={{ en: 'The SIR engine', es: 'El motor SIR' }} area="engine" refs={REFS}>
          <Paras lang={lang} tag="engine" n={2} />
          <Eqs lang={lang} n={1} />
          <Note lang={lang} />
        </DocSection>
      ),
    },
    {
      id: 'engine-step',
      label: lbl('Engine: step', 'Motor: paso'),
      content: (
        <DocSection title={{ en: 'The stepping engine', es: 'El motor de pasos' }} area="engine" refs={REFS}>
          {plant === 'legit-engine-subtabs' ? (
            // everything the area asks for, spread over the sub-tabs of the section
            <SubTabs
              ariaLabel={lbl('Parts of the engine', 'Partes del motor')}
              tabs={[
                {
                  id: 'steps',
                  label: lbl('Steps', 'Pasos'),
                  content: (
                    <>
                      <Paras lang={lang} tag="stepping" n={2} />
                      <Eqs lang={lang} n={2} from={1} />
                      <Note lang={lang} />
                    </>
                  ),
                },
                { id: 'constants', label: lbl('Constants', 'Constantes'), content: <pre>{'{ "dt": 0.1, "beta": 0.3, "gamma": 0.1 }'}</pre> },
              ]}
            />
          ) : (
            <>
              <Paras lang={lang} tag="stepping" n={2} />
              <Eqs lang={lang} n={2} from={1} />
              <Note lang={lang} />
            </>
          )}
        </DocSection>
      ),
    },
  ];
  const ops = [
    {
      id: 'lanes',
      label: lbl('Lanes', 'Carriles'),
      content: lanesEs ? (
        <DocSection title={{ en: 'The lanes', es: 'Los carriles' }} refs={REFS}>
          <Paras lang={lang} tag="lanes" n={1} />
        </DocSection>
      ) : (
        <DocSection title={{ en: 'The lanes', es: 'Los carriles' }} area="lanes" refs={REFS}>
          <Paras lang={lang} tag="lanes" n={2} />
        </DocSection>
      ),
    },
    {
      id: 'contract',
      label: lbl('Contract', 'Contrato'),
      content: (
        <DocSection title={{ en: 'The artifact contract', es: 'El contrato del artefacto' }} area="contract" refs={REFS}>
          <Paras lang={lang} tag="contract" n={1} />
          <pre>{'{ "cases": 3 }'}</pre>
        </DocSection>
      ),
    },
    {
      id: 'deployment',
      label: lbl('Deployment', 'Despliegue'),
      content: (
        <DocSection title={{ en: 'Deployment', es: 'Despliegue' }} area="deployment" refs={REFS}>
          <Paras lang={lang} tag="deployment" n={1} />
        </DocSection>
      ),
    },
    {
      id: 'notes',
      label: lbl('Notes', 'Notas'),
      content: (
        <DocSection title={{ en: 'Notes', es: 'Notas' }} refs={REFS}>
          <Paras lang={lang} tag="notes" n={1} />
        </DocSection>
      ),
    },
  ];
  return (
    <Tabs
      ariaLabel={lbl('Implementation groups', 'Grupos de la implementación')}
      tabs={[
        { id: 'core', label: lbl('Core', 'Núcleo'), content: sub(lbl('Core parts', 'Partes del núcleo'), core) },
        { id: 'operations', label: lbl('Operations', 'Operación'), content: sub(lbl('Operations parts', 'Partes de la operación'), ops) },
      ]}
    />
  );
}

// ---------------------------------------------------------------------------------------------------- Experiments
function Experiments({ lang, plant }: { lang: Lang; plant: string }) {
  const lbl = (en: string, es: string) => pick({ en, es }, lang);
  const datasets = plant !== 'floor-exp-datasets';
  const tabs = [
    { id: 'q1', label: lbl('Question 1', 'Pregunta 1'), content: <DocSection title={{ en: 'Does the peak move?', es: '¿Se mueve el pico?' }} area="question" refs={REFS}><Paras lang={lang} tag="question one" n={2} /></DocSection> },
    { id: 'q2', label: lbl('Question 2', 'Pregunta 2'), content: <DocSection title={{ en: 'Does the step matter?', es: '¿Importa el paso?' }} area="question" refs={REFS}><Paras lang={lang} tag="question two" n={2} /></DocSection> },
    { id: 'metrics', label: lbl('Metrics', 'Métricas'), content: <DocSection title={{ en: 'The metrics', es: 'Las métricas' }} area="metrics" refs={REFS}><Eqs lang={lang} n={2} from={2} /></DocSection> },
    { id: 'protocol', label: lbl('Protocol', 'Protocolo'), content: <DocSection title={{ en: 'The protocol', es: 'El protocolo' }} area="protocol" refs={REFS}><Fig lang={lang} label={{ en: 'the held-out protocol', es: 'el protocolo con datos retenidos' }} /></DocSection> },
    {
      id: 'datasets',
      label: lbl('Datasets', 'Datos'),
      content: (
        <DocSection title={{ en: 'The datasets', es: 'Los conjuntos de datos' }} area={datasets ? 'datasets' : undefined} refs={REFS}>
          {datasets ? (
            <table>
              <thead>
                <tr>
                  <th>{lbl('Set', 'Conjunto')}</th>
                  <th>{lbl('Access', 'Acceso')}</th>
                  <th>{lbl('Status', 'Estado')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{lbl('Synthetic', 'Sintético')}</td>
                  <td>{lbl('Mirrored', 'Copiado')}</td>
                  <td>{lbl('Live', 'Vivo')}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <Paras lang={lang} tag="datasets" n={1} />
          )}
        </DocSection>
      ),
    },
    {
      id: 'notes',
      label: lbl('Notes', 'Notas'),
      content: (
        <DocSection title={{ en: 'Notes', es: 'Notas' }} refs={REFS}>
          <Paras lang={lang} tag="notes" n={1} />
          <figure className="figure">
            <svg className="fig-svg" viewBox="0 0 320 120" role="img" aria-label="A figure below the fold">
              <rect x="10" y="20" width="300" height="80" rx="6" fill="var(--color-surface-2)" stroke="var(--color-border)" />
              <text x="24" y="52" fontSize="13" fill="var(--color-fg)">{lbl('A figure below the fold', 'Una figura bajo el pliegue')}</text>
              <text x="24" y="78" fontSize="11" fill="var(--color-fg-subtle)">{lbl('its labels stay inside it', 'sus rótulos quedan dentro')}</text>
            </svg>
            <figcaption className="figure-caption">{lbl('A documentation figure after the notes.', 'Una figura de documentación tras las notas.')}</figcaption>
          </figure>
        </DocSection>
      ),
    },
  ];
  return <Tabs ariaLabel={lbl('Experiments parts', 'Partes de los experimentos')} tabs={tabs} />;
}

// ------------------------------------------------------------------------------------------------------- Benchmark
function Benchmark({ lang, plant, status }: { lang: Lang; plant: string; status: ReactNode }) {
  const lbl = (en: string, es: string) => pick({ en, es }, lang);
  const table = (a: string, b: string) => (
    <table>
      <thead>
        <tr>
          <th>{lbl('Row', 'Fila')}</th>
          <th>{a}</th>
          <th>{b}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{lbl('Peak day', 'Día del pico')}</td>
          <td>41</td>
          <td>41</td>
        </tr>
      </tbody>
    </table>
  );
  return (
    <>
      <DocSection title={{ en: 'The results', es: 'Los resultados' }} area="results" refs={REFS}>
        {table(lbl('Fixture', 'Prueba'), lbl('Expected', 'Esperado'))}
      </DocSection>
      <DocSection title={{ en: 'The robustness', es: 'La robustez' }} area="robustness" refs={REFS}>
        {plant === 'legit-chart-narrow-hint' || plant === 'legit-bars-narrow-hint' ? (
          // shell 0.26.1 (SHC-106, issue 224, known defect 45; CEFOP_DinHot): the area's one chart is narrower than its Spanish hint at rest; the
          // readout wraps, so the document walk reads the hint whole and the chart counts toward the floor
          <div style={{ maxWidth: 280 }}>
            <PlotCard title={{ en: 'Peak day against the contact rate', es: 'Día del pico contra la tasa de contacto' }} lane="offline" provenance="synthetic">
              {plant === 'legit-chart-narrow-hint' ? (
                <UPlotChart
                  height={200}
                  title={{ en: 'Peak day against the contact rate', es: 'Día del pico contra la tasa de contacto' }}
                  x={{ values: [0.2, 0.3, 0.4, 0.5], label: { en: 'Contact rate', es: 'Tasa de contacto' }, format: { decimals: 1 } }}
                  y={{ label: { en: 'Peak day', es: 'Día del pico' }, format: { decimals: 0 } }}
                  series={[{ label: { en: 'Peak day', es: 'Día del pico' }, values: [60, 48, 41, 36] }]}
                />
              ) : (
                <BarChart
                  title={{ en: 'Peak day by contact rate', es: 'Día del pico por tasa de contacto' }}
                  axis={{ label: { en: 'Peak day', es: 'Día del pico' }, format: { decimals: 0 } }}
                  data={[
                    { id: 'low', label: { en: 'Low rate', es: 'Tasa baja' }, value: 60 },
                    { id: 'mid', label: { en: 'Middle rate', es: 'Tasa media' }, value: 48 },
                    { id: 'high', label: { en: 'High rate', es: 'Tasa alta' }, value: 41 },
                    { id: 'top', label: { en: 'Top rate', es: 'Tasa máxima' }, value: 36 },
                  ]}
                />
              )}
            </PlotCard>
          </div>
        ) : (
          <svg className="fig-svg" data-chart="" viewBox="0 0 320 140" role="img" aria-label={lbl('Peak day against the contact rate', 'Día del pico contra la tasa de contacto')}>
            <polyline points="40,110 120,80 200,60 280,30" fill="none" stroke="var(--color-accent)" strokeWidth="2" />
            <text x="40" y="132" fontSize="11" fill="var(--color-fg-subtle)">{lbl('contact rate', 'tasa de contacto')}</text>
            <text x="40" y="16" fontSize="11" fill="var(--color-fg-subtle)">{lbl('peak day', 'día del pico')}</text>
          </svg>
        )}
      </DocSection>
      <DocSection title={{ en: 'The live panel', es: 'El panel en vivo' }} area="live" refs={REFS}>
        {plant.startsWith('pill-control') ? (
          // SHG-120 (issue 302): the panel's one control is a pill of one digit, 30 by 32 px, pushed down by a fraction of a pixel
          // (`pill-control-<tenths>`), 0.3 px to the right, the horizontal fraction at which a corner sample can miss; `pill-control-covered` lays
          // another element over its top left corner
          <div style={{ position: 'relative', paddingTop: (Number(plant.split('-')[2]) || 0) / 10, paddingLeft: 0.3 }}>
            <button type="button" data-control="contact" style={{ display: 'block', boxSizing: 'border-box', width: 30, height: 32, padding: 0, borderRadius: 15, border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-fg)' }}>1</button>
            {plant === 'pill-control-covered' && <span style={{ position: 'absolute', left: 0, top: 0, width: 10, height: 10, background: 'var(--color-bad)' }} />}
          </div>
        ) : plant === 'floor-live-button' ? (
          // a button that is not a registered control of the panel
          <button type="button">{lbl('Copy the setting', 'Copiar el ajuste')}</button>
        ) : (
        <label>
          {lbl('Contact rate', 'Tasa de contacto')} <input type="range" min={1} max={9} defaultValue={4} data-control="contact" />
        </label>
        )}
        {status}
      </DocSection>
      <DocSection title={{ en: 'The provenance', es: 'La procedencia' }} area="provenance" refs={REFS}>
        {table(lbl('Source', 'Fuente'), lbl('Access', 'Acceso'))}
      </DocSection>
      {plant !== 'floor-bench-caveat' && (
        <DocSection title={{ en: 'The caveat', es: 'La salvedad' }} area="caveat" refs={REFS}>
          <Honest lang={lang} tag={lbl('benchmark', 'comparación')} />
        </DocSection>
      )}
    </>
  );
}

/** What a documentation page of the fixture holds, for the plant named. `status` is the benchmark's artifact line. */
export function fixtureDoc(id: string, lang: Lang, plant: string, status: ReactNode): { lede: string; waivers: Array<{ floor: string; reason: BiText }>; body: ReactNode } {
  const waivers: Array<{ floor: string; reason: BiText }> = [];
  const noModel = { en: 'The fixture has no learned model to compare.', es: 'El producto de prueba no tiene modelo aprendido que comparar.' };
  if (id === 'benchmark') {
    // the clean fixture walks the waiver path: it has no learned model to compare against a baseline
    waivers.push({ floor: 'comparison', reason: plant === 'floor-waiver-reason' ? 'short' : plant === 'floor-waiver-punct' ? '............' : noModel });
    if (plant === 'floor-waiver-unknown') waivers.push({ floor: 'nonsense', reason: { en: 'A planted waiver naming no floor.', es: 'Una exención plantada que no nombra ningún piso.' } });
  }
  if (id === 'introduction' && plant === 'floor-waiver-other') waivers.push({ floor: 'math', reason: { en: 'A planted waiver for the math area only.', es: 'Una exención plantada solo para el área de matemática.' } });
  const body =
    id === 'introduction' ? <Introduction lang={lang} plant={plant} /> : id === 'methodology' ? <Methodology lang={lang} plant={plant} /> : id === 'implementation' ? <Implementation lang={lang} plant={plant} /> : id === 'experiments' ? <Experiments lang={lang} plant={plant} /> : <Benchmark lang={lang} plant={plant} status={status} />;
  return { lede: ledeOf(id, lang, plant), waivers, body };
}
