/** The actual CLI option parser, shared with source-bound catalog metadata. */
export function parseGateCliOptions(argv) {
  const FLAGS = new Set(['single-case', 'no-wide-font', 'require-focus', 'require-showcase', 'spa-fallback']);
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    if (FLAGS.has(key)) args[key] = true;
    else args[key] = argv[i + 1];
    if (!FLAGS.has(key)) i += 1;
  }
  const num = (k) => (args[k] === undefined ? undefined : Number(args[k]));
  const options = {
    url: args.url,
    serve: args.serve,
    basePath: args['base-path'],
    expectBrand: args['expect-brand'],
    routes: args.routes,
    workbench: args.workbench,
    appRoute: args['app-route'],
    sizes: args.sizes,
    themes: args.themes,
    langs: args.langs,
    caseSample: args['case-sample'],
    singleCase: args['single-case'] === true,
    requireFocus: args['require-focus'] === true,
    requireShowcase: args['require-showcase'] === true,
    spaFallback: args['spa-fallback'] === true,
    idleMs: num('idle-ms'),
    settleMs: num('settle-ms'),
    textFloor: num('text-floor'),
    instrumentMin: num('instrument-min'),
    stageFillMin: num('stage-fill-min'),
    stageFloor: num('stage-floor'),
    wideFontSizes: args['wide-font-sizes'],
    wideFont: args['no-wide-font'] === true ? false : undefined,
    out: args.out,
  };
  for (const k of Object.keys(options)) if (options[k] === undefined) delete options[k];
  return options;
}
