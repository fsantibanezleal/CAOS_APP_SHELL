export type GateLang = 'en' | 'es';
export interface Bilingual { en: string; es: string }
export type DocRoute = '/introduction' | '/methodology' | '/implementation' | '/experiments' | '/benchmark';
export type RuleKey = 'dense' | 'equations' | 'figures' | 'callouts' | 'glossary' | 'steps' | 'controls' | 'refs' | 'stats' | 'rows' | 'rowsNoStat' | 'items' | 'thinItems' | 'qa' | 'honest' | 'honestOrStrong' | 'table' | 'chart' | 'tableOrChart' | 'tableOrCode';
export type MetricKey = Exclude<RuleKey, 'honestOrStrong' | 'table' | 'chart' | 'tableOrChart' | 'tableOrCode'> | 'tables' | 'charts' | 'codes' | 'strong';
export type RuleRequirements = Partial<Record<RuleKey, number>>;
export type SectionMeasurements = Partial<Record<MetricKey, number>>;
export interface RuleDefinition { noun: string; min?: boolean; max?: boolean; exact?: boolean; of?: string[] }
export const RULES: Record<RuleKey, RuleDefinition>;
export const DENSE_WORDS: 40;
export const LEDE_WORDS: 35;
export const REASON_MIN: 12;
export const REASON_WORDS: 2;
export const METHOD_KINDS: string[];
export interface AreaDefinition { what: Bilingual; requires: RuleRequirements; view?: string; perTopic?: boolean; kinds?: string[] }
export interface FloorDefinition { what: string; measure: string; min: number; noun: string }
export interface PageDefinition { name: string; views?: string[]; areas: Record<string, AreaDefinition>; floors: Record<string, FloorDefinition> }
export const PAGES: Record<DocRoute, PageDefinition>;
export const COMMON_FLOORS: Record<string, FloorDefinition>;
export const DOC_ROUTES: DocRoute[];
export function failedRules(measurement: SectionMeasurements, rule: RuleRequirements): string[];
export function describeRule(rule: RuleRequirements): string;
export function waivable(route: DocRoute): string[];
export const NOT_WAIVABLE_NOTE: string;
export const EXECUTIVE_FLOORS: string[];
export const EXEC_SCHEMA_VERSION: '2.1.0';
export interface ExecutiveLimits {
  maxWords: number; minParagraphWords: number; minLabelPx: number;
  equation: RegExp; citations: RegExp[]; fileCitations: RegExp[]; promotional: RegExp[];
}
export const EXEC_LIMITS: ExecutiveLimits;
export type ExecutiveFloorKey = 'headline_figures' | 'pain.paragraphs' | 'pain.bearers' | 'pain.figures' | 'pain.causes' | 'context.paragraphs' | 'context.forces' | 'context.evidence' | 'situation.roles' | 'situation.state_of_the_art' | 'trends.items' | 'proposal.paragraphs' | 'proposal.four_cs' | 'proposal.actions' | 'proposal.risks' | 'proposal.unknowns';
export const EXEC_FLOORS: Record<ExecutiveFloorKey, [number, number]>;
export const EXEC_SECTIONS: { title: Bilingual }[];
export const EXEC_RUBRIC_LABELS: string[];
export const EXEC_RUBRIC_QUESTIONS: string[];
export const EXEC_ILLUSTRATIONS: { name: string; section: number }[];
export const EXEC_FOUR_CS: { name: Bilingual; definition: Bilingual }[];
export const EXEC_LINKS: { technical: Bilingual; app: Bilingual };
export function execSentenceLimit(path: string): number | undefined;
export function execMinWords(path: string): number | undefined;
export function execSourceTextProblems(text: string, maxSentences?: number): string[];
export interface ExecutiveIllustration {
  name: string | null; section: number; file: string | null; state: string | null; why: string;
  svg: boolean; img: number; chart: number; caption: boolean;
  literal: string[]; outside: string[]; small: string[]; labels: number;
}
export interface ExecutiveFacts {
  count: number;
  schema: string | null; valid: string | null; errors: string;
  inOpenView: boolean; docSections: number; docSectionTitles: string[]; strangers: string[];
  sections: { n: number; title: string; keyFirst: boolean; keyMessage: string }[];
  landing?: { present: boolean; title: string; statement: string };
  items?: Record<string, number>;
  cs?: { name: string; def: string; applies: string }[];
  links?: { kind: string | null; text: string; href: string | null }[];
  fields?: { path: string | null; text: string; readable: boolean }[];
  narrow?: string[]; column?: number; text?: string; tabs?: string[]; activeTab: number;
  notes?: { href: string | null; title: string; note: string }[];
  cites?: (string | null)[];
  illustrations?: ExecutiveIllustration[];
}
/** Missing views and count-zero observations are explicitly supported by the check. */
export type ExecutiveObservation = ExecutiveFacts | { count: 0 } | null | undefined;
export function executiveFailures(list: readonly ExecutiveObservation[] | null | undefined, lang: GateLang): string[];
export interface FloorWaiver { floor: string; reason: string }
export function parseWaivers(attr: unknown): FloorWaiver[];
export function reasonStats(reason: string): { chars: number; words: number };
export type MergedSection<T> = { [K in keyof T]: T[K] extends number ? number : T[K] };
export function mergeSections<T extends object>(list: readonly T[]): MergedSection<T>;
export interface DocSectionFacts extends SectionMeasurements {
  title: string; area: string | null; kind: string | null; topic: string; topicKey: string; view: string | null;
  denseKeys?: string[]; equationKeys?: string[]; figureKeys?: string[]; calloutKeys?: string[]; honestKeys?: string[]; strongKeys?: string[];
}
export interface DocPageFacts {
  ledeWords: number; ledeWidth?: number; columnWidth?: number; waiver: string | null;
  topics: { label: string; key: string; head?: string | null }[];
  views?: string[]; view: string | null; viewEquations: number; viewGlossaries: number;
  sections: DocSectionFacts[]; executive?: ExecutiveObservation;
  figures: string[]; equations: string[];
}
export interface DocFloorResult { failures: { trail: string; message: string }[]; waivers: (FloorWaiver & { valid: boolean })[]; topics: number }
export function docFloorFailures(options: { route: string; lang: GateLang; states: readonly DocPageFacts[]; expectedTopics: number }): DocFloorResult;
export const FLIP_LIMITS: { title: BilingualNumber; back: BilingualNumber };
export interface BilingualNumber { en: number; es: number }
export const ANIMATION_MAX_SECONDS: 10;
export interface SvgAnimation { animated: boolean; css: boolean; smil: boolean; reducedBlock: boolean; neutralises: boolean; seconds: number }
export function analyseSvgAnimation(text: unknown): SvgAnimation;
export function animationFailures(animation: SvgAnimation | null | undefined, name: string): string[];
