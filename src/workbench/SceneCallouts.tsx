import { useMemo, useState, useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { useShellLang } from '../lib/lang';
import { type BiText, pick } from '../lib/text';

export type CalloutState = 'alarm' | 'warning' | 'normal' | 'selected' | 'inactive';
export interface SceneCalloutDef {
  id: string;
  eyebrow: BiText;
  value: string;
  /** Every displayed quantity carries its physical unit (or a domain ratio name). */
  unit: BiText;
  state: CalloutState;
  anchor: { x: number; y: number };
  /** Provenance or derivation for the displayed value, in the reader's language. */
  source: BiText;
  trend?: 'up' | 'down' | 'flat';
}
export interface CalloutBox { id: string; left: number; top: number; width: number; height: number; anchorX: number; anchorY: number; }
/** Measured card heights in CSS pixels by callout id; a callout without one is laid out at the nominal height. */
export type CalloutHeights = Readonly<Record<string, number>>;

/**
 * The state as a word with a glyph of its own shape (ADR-0082 rule 8: a state is never shown by colour alone). The border
 * colour stays as well; the glyph is in the text colour, so the shape and the word carry the state without it.
 */
const STATE_LABELS: Record<CalloutState, { glyph: string; en: string; es: string }> = {
  alarm: { glyph: '▲', en: 'alarm', es: 'alarma' },
  warning: { glyph: '◆', en: 'warning', es: 'aviso' },
  normal: { glyph: '●', en: 'normal', es: 'normal' },
  selected: { glyph: '◎', en: 'selected', es: 'seleccionado' },
  inactive: { glyph: '○', en: 'inactive', es: 'inactivo' },
};

const overlaps = (a: CalloutBox, b: CalloutBox) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
const coversAnchor = (box: CalloutBox, x: number, y: number, clearance = 8) =>
  x >= box.left - clearance && x <= box.left + box.width + clearance && y >= box.top - clearance && y <= box.top + box.height + clearance;
const anchoredWidth = (compact: boolean) => compact ? 142 : 184;

/** Deterministic callout placement, exported so a product can test its scene geometry before rendering. */
export function layoutSceneCallouts(items: SceneCalloutDef[], width: number, height: number, compact = false, heights?: CalloutHeights): CalloutBox[] {
  const w = anchoredWidth(compact);
  const nominal = compact ? 56 : 68;
  const margin = 8;
  const boxes: CalloutBox[] = [];
  for (const item of items) {
    const h = heights?.[item.id] ?? nominal;
    const x = Math.max(0, Math.min(width, item.anchor.x * width));
    const y = Math.max(0, Math.min(height, item.anchor.y * height));
    const d = compact ? 82 : 112;
    const candidates = [
      [x + d, y - h / 2], [x - d - w, y - h / 2], [x + d, y - h / 2 - h - 12], [x - d - w, y - h / 2 - h - 12],
      [x - w / 2, y - d - h], [x - w / 2, y + d],
    ].map(([left, top]) => ({ id: item.id, left: Math.max(margin, Math.min(width - w - margin, left!)), top: Math.max(margin, Math.min(height - h - margin, top!)), width: w, height: h, anchorX: x, anchorY: y }));
    const ranked = candidates.map((candidate) => ({ candidate, score:
      boxes.reduce((score, box) => score + (overlaps(candidate, box) ? 1_000_000 : 0), 0) +
      items.reduce((score, subject) => score + (coversAnchor(candidate, subject.anchor.x * width, subject.anchor.y * height) ? 10_000_000 : 0), 0) +
      Math.hypot(candidate.left + w / 2 - x, candidate.top + h / 2 - y) }));
    ranked.sort((a, b) => a.score - b.score);
    boxes.push(ranked[0]!.candidate);
  }
  return boxes;
}

/** Whether two leaders (anchor to card centre) cross at a point inside both. */
function leadersCross(a: CalloutBox, b: CalloutBox) {
  const [x1, y1, x2, y2] = [a.anchorX, a.anchorY, a.left + a.width / 2, a.top + a.height / 2];
  const [x3, y3, x4, y4] = [b.anchorX, b.anchorY, b.left + b.width / 2, b.top + b.height / 2];
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
}

/** Every order of 0..n-1, the identity first and then in lexicographic order, so a tie keeps the order closest to the given one. */
function* orders(n: number, prefix: number[] = []): Generator<number[]> {
  if (prefix.length === n) { yield prefix; return; }
  for (let i = 0; i < n; i += 1) if (!prefix.includes(i)) yield* orders(n, [...prefix, i]);
}

/**
 * Callout cards in a reserved top band; leaders retain their individual scene anchors. The cards are read in the order of
 * their anchors' x (stable for equal x) and placed in rows from left to right, each row as tall as its tallest card, so a card
 * that grew when its text wrapped never covers the next row (known defect 60). `heights` are the measured card heights
 * (SceneCallouts measures its cards and lays them out again when one changes); without them the nominal heights are used.
 * When that order would make two leaders cross (anchors at different depths), the slot order with the fewest crossings is
 * taken instead, the anchor order winning every tie. The boxes are returned in anchor x order.
 */
export function layoutCalloutHeader(items: SceneCalloutDef[], width: number, height: number, compact = false, heights?: CalloutHeights): CalloutBox[] {
  return layoutHeader(items, width, height, compact, (id) => heights?.[id]);
}

function layoutHeader(items: SceneCalloutDef[], width: number, height: number, compact: boolean, heightAt: (id: string, width: number) => number | undefined): CalloutBox[] {
  const nominalW = compact ? 164 : 184, nominalH = compact ? 54 : 68, margin = 8, gap = compact ? 6 : 8;
  // a compact card may narrow to 140 px to keep two columns on a phone; below that, one column
  const minW = compact ? 140 : nominalW;
  const sorted = items.map((item, index) => ({ item, index })).sort((a, b) => a.item.anchor.x - b.item.anchor.x || a.index - b.index).map(({ item }) => item);
  if (!sorted.length) return [];
  const columns = Math.max(1, Math.min(sorted.length, Math.floor((width - margin * 2 + gap) / (minW + gap))));
  const place = (slots: SceneCalloutDef[]) => {
    const boxes: CalloutBox[] = [];
    let top = margin;
    for (let start = 0; start < slots.length; start += columns) {
      const row = slots.slice(start, start + columns);
      const cell = (width - margin * 2 - gap * (row.length - 1)) / row.length;
      const w = Math.max(0, Math.min(nominalW, cell));
      const rowBoxes = row.map((item, column) => ({ id: item.id, left: margin + column * (cell + gap) + (cell - w) / 2, top, width: w, height: heightAt(item.id, w) ?? nominalH, anchorX: item.anchor.x * width, anchorY: item.anchor.y * height }));
      boxes.push(...rowBoxes);
      top += Math.max(...rowBoxes.map((box) => box.height)) + gap;
    }
    return boxes;
  };
  const crossings = (boxes: CalloutBox[]) => { let count = 0; for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) if (leadersCross(boxes[i]!, boxes[j]!)) count += 1; return count; };
  let best = place(sorted);
  let fewest = crossings(best);
  // at most 6 callouts are searched (720 orders, ADR-0082 asks for 3 to 6 per view); more keep the anchor order
  if (fewest > 0 && sorted.length <= 6) {
    for (const order of orders(sorted.length)) {
      const boxes = place(order.map((i) => sorted[i]!));
      const count = crossings(boxes);
      if (count < fewest) { best = boxes; fewest = count; if (count === 0) break; }
    }
  }
  const at = new Map(best.map((box) => [box.id, box]));
  return sorted.map((item) => at.get(item.id)!);
}

type CardSize = { height: number; width: number };
type CardMeasurements = ReadonlyMap<string, readonly CardSize[]>;
type Measurement = { generation: object; cards: CardMeasurements };
const emptyMeasurements: CardMeasurements = new Map();
const sameWidth = (a: number, b: number) => Math.abs(a - b) < 0.001;
const measureAt = (cards: CardMeasurements, id: string, width: number) =>
  cards?.get(id)?.find((size) => sameWidth(size.width, width))?.height;
const assignedWidths = (boxes: CalloutBox[]) => JSON.stringify(boxes.map(({ id, width }) => [id, width]).sort());

function readCardMeasurements(layer: HTMLDivElement, previous: CardMeasurements): CardMeasurements {
  let next: Map<string, readonly CardSize[]> | undefined;
  for (const card of layer.querySelectorAll<HTMLElement>(':scope > [data-caos-callout]')) {
    const id = card.dataset.caosCallout!;
    const style = getComputedStyle(card);
    // Resolved CSS sizes preserve fractional layout pixels without applying a Story ancestor's transform.
    const contentBox = style.boxSizing === 'content-box';
    const borderWidth = contentBox ? parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth) +
      parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) : 0;
    const borderHeight = contentBox ? parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth) +
      parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 0;
    const width = parseFloat(card.style.width);
    const measuredWidth = parseFloat(style.width) + borderWidth;
    const height = parseFloat(style.height) + borderHeight;
    const sizes = previous.get(id);
    // Subpixel CSS layout may quantize a specified width slightly; never accept a different assigned width.
    if (!(width > 0 && height > 0 && Math.abs(width - measuredWidth) < 0.032 && card.getClientRects().length)) {
      if (sizes) { next ??= new Map(previous); next.delete(id); }
      continue;
    }
    const same = sizes?.find((sample) => sameWidth(sample.width, width));
    if (same && same.height === height) continue;
    next ??= new Map(previous);
    // A height change at the same width means cached heights at other widths may also have changed.
    next.set(id, same ? [{ width, height }] : [...sizes ?? [], { width, height }]);
  }
  return next ?? previous;
}

/**
 * Overlay anchored value labels on a stage; normalized anchors are reprojected by the product as the camera moves.
 * The layer measures its cards and lays them out on their real heights. In the header placement it sets
 * `--caos-callout-band` (px) on the layer and calls `onLayout` with the band height: the distance from the top of the
 * layer to the bottom of the lowest card, which a product reserves above its drawing instead of a nominal band.
 * Since 0.26.0 the band is reported only for a settled layout (known defect 65): every card measured at the width it is
 * drawn with now (a height taken in an earlier layout, a 0 px stage or a card out of layout, is not used for the band), and
 * the layout unchanged for one frame. Until the first such layout the property is not set; after it, it holds the last
 * settled band until the next one, so a product that pads its drawing by it never sees a transient value. Cards and leaders
 * stay hidden while their current content is being measured, even when a previously settled band is still reserved.
 */
export function SceneCallouts({ items, className, placement = 'anchored', onLayout }: { items: SceneCalloutDef[]; className?: string; placement?: 'anchored' | 'header'; onLayout?: (info: { bandHeight: number }) => void }) {
  const lang = useShellLang();
  const host = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [waitingForSlots, setWaitingForSlots] = useState<object | null>(null);
  const [band, setBand] = useState<number | null>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => { const rect = entries[0]?.contentRect; if (rect) setSize({ width: rect.width, height: rect.height }); });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const compact = size.width < 640;
  const hasStageSize = size.width > 0 && size.height > 0;
  // Anchors affect placement but not card content. Include the stage width so old sizes cannot accumulate across resizes.
  const content = JSON.stringify([lang, placement, className, size.width, hasStageSize, items.map((item) =>
    [item.id, pick(item.eyebrow, lang), item.value, pick(item.unit, lang), item.state, pick(item.source, lang), item.trend])]);
  const generation = useMemo(() => ({ content }), [content]);
  const cards = measurement?.generation === generation ? measurement.cards : emptyMeasurements;
  const layoutFor = (measured: CardMeasurements) => {
    const heightAt = (id: string, width: number) => measureAt(measured, id, width);
    if (placement === 'header') return layoutHeader(items, size.width, size.height, compact, heightAt);
    const width = anchoredWidth(compact);
    const heights = Object.fromEntries(items.flatMap(({ id }) => {
      const height = heightAt(id, width);
      return height === undefined ? [] : [[id, height]];
    }));
    return layoutSceneCallouts(items, size.width, size.height, compact, heights);
  };
  const boxes = useMemo(() => layoutFor(cards), [items, placement, size, compact, cards]);
  const widths = assignedWidths(boxes);
  const committed = useRef({ generation, cards, widths, layoutFor });
  useLayoutEffect(() => { committed.current = { generation, cards, widths, layoutFor }; });

  // Finish React-driven content and slot changes before paint, even when the displayed value changes every frame.
  useLayoutEffect(() => {
    if (!host.current || !hasStageSize) return;
    const next = readCardMeasurements(host.current, cards);
    if (next !== cards) setMeasurement({ generation, cards: next });
  }, [generation, widths, hasStageSize]);

  useLayoutEffect(() => {
    const node = host.current;
    if (!node || !hasStageSize) return;
    let active = true;
    let frame: number | null = null;
    const observer = new ResizeObserver(() => {
      const current = committed.current;
      if (!active || current.generation !== generation || frame !== null) return;
      const next = readCardMeasurements(node, current.cards);
      if (next === current.cards) return;
      if (assignedWidths(current.layoutFor(next)) === current.widths) {
        // External font/style changes can grow a card before paint. Updating positions does not resize observed boxes.
        flushSync(() => setMeasurement({ generation, cards: next }));
        return;
      }
      // If slot widths would change, hide first and apply them outside this observer delivery.
      flushSync(() => setWaitingForSlots(generation));
      frame = requestAnimationFrame(() => {
        frame = null;
        if (!active || committed.current.generation !== generation) return;
        const next = readCardMeasurements(node, committed.current.cards);
        flushSync(() => {
          setMeasurement({ generation, cards: next });
          setWaitingForSlots(null);
        });
      });
    });
    node.querySelectorAll<HTMLElement>(':scope > [data-caos-callout]').forEach((card) => observer.observe(card, { box: 'border-box' }));
    return () => {
      active = false;
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [generation, hasStageSize]);
  const nominalH = placement === 'anchored' ? (compact ? 56 : 68) : (compact ? 54 : 68);
  const bandHeight = placement === 'header' && boxes.length ? Math.max(...boxes.map((box) => box.top + box.height)) : 0;
  // A partial header row can change a card's width when leader order changes. Keep both measured widths for this generation.
  const ready = hasStageSize && waitingForSlots !== generation && boxes.every((box) => measureAt(cards, box.id, box.width) !== undefined);
  const layoutSignature = JSON.stringify([size.width, size.height, boxes.map(({ id, left, top, width, height }) => [id, left, top, width, height])]);
  const report = useRef(onLayout);
  report.current = onLayout;
  const reported = useRef<number | null>(null);
  // a layout that holds for one frame is settled: the band is set and reported once per real change
  useLayoutEffect(() => {
    if (placement !== 'header' || !ready) return undefined;
    const frame = requestAnimationFrame(() => {
      if (!host.current || readCardMeasurements(host.current, committed.current.cards) !== committed.current.cards) return;
      setBand(bandHeight);
      if (reported.current === null || Math.abs(reported.current - bandHeight) > 0.01) {
        reported.current = bandHeight;
        report.current?.({ bandHeight });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [placement, ready, layoutSignature, bandHeight]);
  // Visibility leaves the cards in layout for observation, and the old band still reserves the drawing area.
  const style: CSSProperties = ready ? {} : { visibility: 'hidden' };
  if (placement === 'header' && band !== null) Object.assign(style, { '--caos-callout-band': `${band}px` });
  return <div ref={host} className={['caos-callout-layer', className].filter(Boolean).join(' ')} style={style} aria-label={lang === 'es' ? 'Valores fijados a los componentes' : 'Values anchored to components'} data-caos-callout-layer="" data-placement={placement}>
    <svg className="caos-callout-leaders" aria-hidden="true" viewBox={`0 0 ${Math.max(1, size.width)} ${Math.max(1, size.height)}`} preserveAspectRatio="none">{boxes.map((box) => <line key={box.id} x1={box.anchorX} y1={box.anchorY} x2={box.left + box.width / 2} y2={box.top + box.height / 2} data-caos-callout-leader={box.id}/>)}</svg>
    {boxes.map((box) => { const item = items.find((candidate) => candidate.id === box.id)!; const state = Object.prototype.hasOwnProperty.call(STATE_LABELS, item.state) ? STATE_LABELS[item.state] : null; return <article key={box.id} className="caos-scene-callout" data-caos-callout={item.id} data-callout-value={item.value} data-callout-unit={pick(item.unit, lang)} data-callout-state={item.state} data-callout-source={pick(item.source, lang)} data-callout-anchor-x={item.anchor.x} data-callout-anchor-y={item.anchor.y} style={{ left: box.left, top: box.top, width: box.width, minHeight: nominalH }}>
      <span className="caos-callout-eyebrow" title={pick(item.eyebrow, lang)}>{pick(item.eyebrow, lang)}</span><strong title={`${item.value} ${pick(item.unit, lang)}`}>{item.value} <small>{pick(item.unit, lang)}</small></strong>{item.trend && <span className={`caos-callout-trend trend-${item.trend}`} aria-label={item.trend}>{item.trend === 'up' ? '↑' : item.trend === 'down' ? '↓' : '→'}</span>}{state && <span className="caos-callout-state" data-callout-state-label=""><span className="caos-callout-state-glyph" aria-hidden="true" data-callout-state-glyph="">{state.glyph}</span>{state[lang]}</span>}<small className="caos-callout-source" title={pick(item.source, lang)}>{pick(item.source, lang)}</small>
    </article>; })}
  </div>;
}
