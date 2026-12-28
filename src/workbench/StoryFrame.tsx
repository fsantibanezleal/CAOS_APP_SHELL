import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useShellLang } from '../lib/lang';
import { type BiText, pick } from '../lib/text';

export type StoryAccent = 1 | 2 | 3 | 4 | 5;

export interface StoryStep {
  id: string;
  number: number;
  verb: BiText;
  headline: BiText;
  summary: BiText;
  href: string;
  accent: StoryAccent;
  stage: ReactNode;
  panel: ReactNode;
}

export interface StoryFrameProps {
  steps: StoryStep[];
  activeId: string;
  onStepChange: (id: string) => void;
  onExit?: () => void;
  labels?: Partial<{ steps: BiText; previous: BiText; next: BiText; play: BiText; pause: BiText; exit: BiText; openPanel: BiText; closePanel: BiText; panel: BiText; panelExpandedNote: BiText }>;
  /** The default docks evidence beside the drawing. Disclosure starts closed on desktop; mobile keeps evidence below the stage. */
  panelLayout?: 'docked' | 'disclosure';
  autoAdvanceMs?: number;
  mobileStageMinHeight?: number;
  className?: string;
}

const DEFAULT_LABELS = {
  steps: { en: 'Story steps', es: 'Pasos de la historia' },
  previous: { en: 'Previous step', es: 'Paso anterior' },
  next: { en: 'Next step', es: 'Paso siguiente' },
  play: { en: 'Play story', es: 'Reproducir historia' },
  pause: { en: 'Pause story', es: 'Pausar historia' },
  exit: { en: 'Return to exploration', es: 'Volver a explorar' },
  openPanel: { en: 'Show evidence', es: 'Mostrar evidencia' },
  closePanel: { en: 'Close evidence', es: 'Cerrar evidencia' },
  panel: { en: 'Recorded evidence', es: 'Evidencia registrada' },
  panelExpandedNote: { en: 'Evidence expanded; drawing space is reduced.', es: 'Evidencia ampliada; se reduce el espacio del dibujo.' },
} as const;

/**
 * A guided 3 to 6 step story over the same state as a product App. The product owns each step's real view and panel;
 * the shell owns the stepper, deep links, keyboard behavior, pause-on-interaction, and semantic structure (ADR-0082).
 */
export function StoryFrame({ steps, activeId, onStepChange, onExit, labels = {}, panelLayout = 'docked', autoAdvanceMs = 5000, mobileStageMinHeight = 300, className }: StoryFrameProps) {
  if (!Number.isInteger(mobileStageMinHeight) || mobileStageMinHeight < 300 || mobileStageMinHeight > 900) {
    throw new RangeError("StoryFrame mobileStageMinHeight must be an integer from 300 through 900 CSS pixels");
  }
  const lang = useShellLang();
  const [playing, setPlaying] = useState(false);
  const activeIndex = Math.max(0, steps.findIndex((step) => step.id === activeId));
  const active = steps[activeIndex];
  const copy = useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels]);
  const stepper = useRef<HTMLElement | null>(null);
  const panelId = useId();
  const panelRef = useRef<HTMLElement | null>(null);
  const panelToggleRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocus = useRef<'panel' | 'trigger' | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 760px)').matches);
  const disclosure = panelLayout === 'disclosure';
  const desktopDisclosure = disclosure && !narrow;
  const panelVisible = !desktopDisclosure || panelOpen;

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(max-width: 760px)');
    const changed = () => {
      if (!media.matches && !panelOpen && panelRef.current?.contains(document.activeElement)) pendingFocus.current = 'trigger';
      setNarrow(media.matches);
    };
    changed();
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, [panelOpen]);

  useLayoutEffect(() => {
    if (pendingFocus.current === 'panel' && panelVisible) {
      const target = panelRef.current?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]');
      (target ?? panelRef.current)?.focus();
      pendingFocus.current = null;
    } else if (pendingFocus.current === 'trigger' && desktopDisclosure) {
      panelToggleRef.current?.focus();
      pendingFocus.current = null;
    }
  }, [panelOpen, panelVisible, desktopDisclosure]);

  function showPanel(open: boolean) {
    setPlaying(false);
    pendingFocus.current = open ? 'panel' : 'trigger';
    setPanelOpen(open);
  }

  // The phone step row is paged one complete tab at a time; desktop retains its minimal reveal behavior. Resize and
  // font changes can alter the active tab's position, so keep its leading edge aligned without scrolling the document.
  useEffect(() => {
    const row = stepper.current;
    const link = row?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!row || !link) return;
    let mounted = true;
    const alignActive = () => {
      if (!mounted) return;
      const r = row.getBoundingClientRect(), l = link.getBoundingClientRect();
      const offset = l.left - r.left;
      if (window.matchMedia('(max-width: 760px)').matches) {
        if (Math.abs(offset) > 0.5) row.scrollLeft += offset;
      } else if (l.left < r.left) row.scrollLeft -= r.left - l.left;
      else if (l.right > r.right) row.scrollLeft += Math.min(l.right - r.right, l.left - r.left);
    };
    const resize = new ResizeObserver(alignActive);
    resize.observe(row);
    resize.observe(link);
    document.fonts.addEventListener('loadingdone', alignActive);
    alignActive();
    void document.fonts.ready.then(alignActive);
    return () => {
      mounted = false;
      resize.disconnect();
      document.fonts.removeEventListener('loadingdone', alignActive);
    };
  }, [activeId]);

  useEffect(() => {
    if (steps.length < 3 || steps.length > 6) console.error('[caos-app-shell] A showcase story has 3 to 6 steps (ADR-0082 rule 3)');
  }, [steps.length]);

  useEffect(() => {
    if (!playing || steps.length < 2) return;
    const timer = window.setTimeout(() => {
      if (activeIndex >= steps.length - 1) setPlaying(false);
      else onStepChange(steps[activeIndex + 1]!.id);
    }, Math.max(1000, autoAdvanceMs));
    return () => window.clearTimeout(timer);
  }, [activeIndex, autoAdvanceMs, onStepChange, playing, steps]);

  function move(delta: number) {
    setPlaying(false);
    const next = Math.max(0, Math.min(steps.length - 1, activeIndex + delta));
    if (steps[next]) onStepChange(steps[next]!.id);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    else if (event.key === 'Home') { event.preventDefault(); setPlaying(false); onStepChange(steps[0]!.id); }
    else if (event.key === 'End') { event.preventDefault(); setPlaying(false); onStepChange(steps[steps.length - 1]!.id); }
    else if (event.key === ' ') { event.preventDefault(); setPlaying((value) => !value); }
  }

  if (!active) return null;
  return (
    <section className={['caos-story', 'page-body', 'wide', className].filter(Boolean).join(' ')} style={{ '--caos-story-stage-minimum': `${mobileStageMinHeight}px` } as CSSProperties} data-story="" data-story-step={active.id} data-step-accent={active.accent} data-story-panel-layout={disclosure ? 'disclosure' : undefined} data-story-panel-open={disclosure ? panelOpen : undefined} aria-label={pick(copy.steps, lang)} tabIndex={0} onKeyDown={onKeyDown} onKeyDownCapture={event => {
      if (event.key === 'Escape' && desktopDisclosure && panelOpen) {
        event.preventDefault();
        event.stopPropagation();
        showPanel(false);
      }
    }}>
      <header className="caos-story-header">
        <div className="caos-story-heading">
          <span className="caos-story-verb">{active.number.toString().padStart(2, '0')} · {pick(active.verb, lang)}</span>
          <h1 className="caos-story-headline" data-story-headline="">{pick(active.headline, lang)}</h1>
          <p title={pick(active.summary, lang)}>{pick(active.summary, lang)}</p>
        </div>
        <div className="caos-story-actions">
          <div className="caos-story-controls" aria-label={pick(copy.steps, lang)}>
            <button type="button" onClick={() => move(-1)} disabled={activeIndex === 0}>{pick(copy.previous, lang)}</button>
            <button type="button" onClick={() => { setPlaying((value) => !value); }} aria-pressed={playing}>{pick(playing ? copy.pause : copy.play, lang)}</button>
            <button type="button" onClick={() => move(1)} disabled={activeIndex === steps.length - 1}>{pick(copy.next, lang)}</button>
          </div>
          {onExit && <button type="button" className="caos-story-exit" onClick={() => { setPlaying(false); onExit(); }}>{pick(copy.exit, lang)}</button>}
          {desktopDisclosure && <button ref={panelToggleRef} type="button" data-story-panel-toggle="" aria-controls={panelId} aria-expanded={panelOpen} onClick={() => showPanel(!panelOpen)}>{pick(panelOpen ? copy.closePanel : copy.openPanel, lang)}</button>}
        </div>
      </header>
      <nav ref={stepper} className="caos-story-stepper" role="tablist" aria-label={pick(copy.steps, lang)}>
        {steps.map((step) => (
          <Link key={step.id} role="tab" aria-selected={step.id === active.id} aria-current={step.id === active.id ? 'step' : undefined} to={step.href} data-story-link={step.id} className={step.id === active.id ? 'caos-story-step is-active' : 'caos-story-step'} onClick={() => { setPlaying(false); onStepChange(step.id); }}>
            <span className="caos-story-step-number">{step.number}</span><span className="caos-story-step-verb" title={pick(step.verb, lang)}>{pick(step.verb, lang)}</span><span className="caos-story-step-headline" title={pick(step.headline, lang)}>{pick(step.headline, lang)}</span>
          </Link>
        ))}
      </nav>
      <div key={active.id} className="caos-story-layout" data-stage-layout="" data-story-transition={active.id}>
        <section className="caos-story-stage" data-stage="" data-drawn="1" aria-label={pick(active.verb, lang)} onPointerDown={() => setPlaying(false)} onKeyDownCapture={(event) => { if (event.target !== event.currentTarget) setPlaying(false); }}>{active.stage}</section>
        <aside ref={panelRef} id={disclosure ? panelId : undefined} className="caos-story-panel" data-stage-panel="" data-story-panel-state={desktopDisclosure && panelOpen ? 'expanded' : undefined} aria-label={pick(disclosure ? copy.panel : active.verb, lang)} tabIndex={disclosure ? -1 : undefined} hidden={!panelVisible} onPointerDown={() => setPlaying(false)} onKeyDownCapture={(event) => { if (event.target !== event.currentTarget) setPlaying(false); }}>
          {disclosure && <><div data-story-panel-actions=""><strong>{pick(copy.panel, lang)}</strong>{desktopDisclosure && <button type="button" data-story-panel-close="" onClick={() => showPanel(false)}>{pick(copy.closePanel, lang)}</button>}</div>{desktopDisclosure && panelOpen && <p data-story-panel-note="">{pick(copy.panelExpandedNote, lang)}</p>}</>}
          {active.panel}
        </aside>
      </div>
    </section>
  );
}
