// Complete finite source catalog. This module never invokes case, hook or execution ports.
// Private lexical kernels keep their separate ownership registries and refusal domains.
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { types, types as utilTypes } from 'node:util';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectGateSelftestDeclarations } from './gate-selftest-cases.mjs';
import { canonicalJSON, sha256, validateGateAssignment, GateSelectionError } from './release-qualification.mjs';

const kernel0 = (() => {
const fail = message => { throw Object.assign(new Error('Gate numeric metadata: ' + message), { code: 'ERR_GATE_CATALOG', reason: 'NUMBER' }); };
function finiteSupported(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) fail('only finite safe integers/nonintegers and negative zero are supported');
}
function encodeMetadataNumber(value) {
  finiteSupported(value);
  if (Number.isSafeInteger(value) && !Object.is(value, -0)) return { kind: 'number', value };
  const bytes = Buffer.alloc(8); bytes.writeDoubleBE(value);
  return { kind: 'float64', hex: bytes.toString('hex') };
}
function inspectMetadataNumber(tag) {
  if (!tag || typeof tag !== 'object' || types.isProxy(tag) || Array.isArray(tag) || ![Object.prototype, null].includes(Object.getPrototypeOf(tag))) fail('numeric tag must be plain data');
  const descriptors = Object.getOwnPropertyDescriptors(tag), keys = Reflect.ownKeys(descriptors);
  if (keys.length !== 2 || keys.some(key => typeof key !== 'string' || !Object.hasOwn(descriptors[key], 'value'))) fail('numeric tag has unknown/accessor fields');
  const kind = descriptors.kind?.value;
  if (kind === 'number') {
    if (!Object.hasOwn(descriptors, 'value')) fail('safe integer field missing');
    const value = descriptors.value.value;
    if (!Number.isSafeInteger(value) || Object.is(value, -0)) fail('integer tag requires a canonical safe integer');
    return value;
  }
  if (kind === 'float64') {
    const hex = descriptors.hex?.value;
    if (typeof hex !== 'string' || !/^[a-f0-9]{16}$/.test(hex)) fail('float64 needs exactly16 lowercase hexadecimal characters');
    const value = Buffer.from(hex, 'hex').readDoubleBE(); finiteSupported(value);
    if (Number.isSafeInteger(value) && !Object.is(value, -0)) fail('float64 alias of an ordinary integer is noncanonical');
    if (encodeMetadataNumber(value).hex !== hex) fail('noncanonical float64 bits');
    return value;
  }
  fail('unsupported numeric value-IR tag');
}

return Object.freeze({ encodeMetadataNumber, inspectMetadataNumber });
})();
export const { encodeMetadataNumber, inspectMetadataNumber } = kernel0;

const kernel1 = (() => {

const PIN = Object.freeze({ version: '5.9.3', bytes: 9112572, sha256: '3ae902c92cc44dace175c0e69e13a4b0899f6983c6121d76b9ab8dd5795e7675' });
const OWNED = new Map(), READERS = new WeakSet(), SESSIONS = new WeakMap();
const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (reason, message) => { throw Object.assign(new Error('Gate catalog reader: ' + message), { code: 'ERR_GATE_CATALOG', reason }); };
const inside = (root, path) => { const rel = relative(root, path); return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)); };
function readBounded(path, max) {
  const before = lstatSync(path);
  if (!before.isFile() || before.isSymbolicLink() || before.size < 1 || before.size > max) fail('SOURCE_BOUND', 'source file type/byte bound');
  const raw = readFileSync(path), after = lstatSync(path);
  if (raw.length !== before.size || before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ctimeMs !== after.ctimeMs || before.ino !== after.ino || before.dev !== after.dev) fail('SOURCE_DRIFT', 'file changed during bounded source read');
  return raw;
}
function sourceJSON(path) {
  try { return JSON.parse(readBounded(path, 8 * 1024 * 1024).toString('utf8')); }
  catch (error) { if (error.code === 'ERR_GATE_CATALOG') throw error; fail('SOURCE_JSON', 'package source JSON invalid'); }
}
function checkBoundary() {
  const forbidden = /^(?:--require|--import|--loader|--experimental-loader)(?:=|$)|^-r$/;
  if (process.execArgv.some(value => forbidden.test(value))) fail('LOADER_HOOK', 'fresh owned reader must not inherit an import/preload hook');
  if (process.env.NODE_OPTIONS && process.env.NODE_OPTIONS.trim() !== '') fail('LOADER_ENV', 'fresh owned reader requires explicit empty NODE_OPTIONS');
  if (process.env.NODE_PATH && process.env.NODE_PATH.trim() !== '') fail('MODULE_PATH', 'fresh reader forbids ancestor/custom NODE_PATH fallback');
}
function loadVerifiedReader({ sourceRoot, trustedCompilerProfile }) {
  checkBoundary();
  const root = realpathSync(sourceRoot), dependencies = realpathSync(join(root, 'node_modules'));
  if (!inside(root, dependencies)) fail('DEPENDENCY_ESCAPE', 'dependency root escapes source execution root');
  const require = createRequire(pathToFileURL(join(root, 'package.json')));
  const resolved = require.resolve('typescript'), entry = realpathSync(resolved);
  if (entry !== resolved || !inside(dependencies, entry)) fail('READER_PATH', 'actual resolved reader escapes its declared dependency root');
  const packageRoot = dirname(dirname(entry));
  const pkg = sourceJSON(join(packageRoot, 'package.json')), lock = sourceJSON(join(root, 'package-lock.json'));
  const locked = lock.packages?.['node_modules/typescript'];
  if (pkg.name !== 'typescript' || pkg.version !== PIN.version || locked?.version !== PIN.version || typeof locked.integrity !== 'string' || !locked.integrity.startsWith('sha512-')) fail('READER_VERSION', 'actual package/lock reader version/integrity differs');
  if (!trustedCompilerProfile || trustedCompilerProfile.path !== entry || trustedCompilerProfile.bytes !== PIN.bytes || trustedCompilerProfile.sha256 !== PIN.sha256 || trustedCompilerProfile.version !== PIN.version) fail('EXPECTED_PROFILE', 'independent expected reader profile mismatch');
  const raw = readBounded(entry, 16 * 1024 * 1024);
  if (raw.length !== PIN.bytes || hash(raw) !== PIN.sha256) fail('READER_BYTES', 'actually resolved compiler implementation differs before load/parse');
  const previous = OWNED.get(entry);
  if (previous) {
    previous.verify();
    return previous.reader;
  }
  if (require.cache[entry]) fail('FOREIGN_CACHE', 'reader was cached before this verified owner loaded it');
  const ts = require(entry);
  const module = require.cache[entry], createSourceFile = ts.createSourceFile;
  if (!module?.loaded || module.filename !== entry || module.exports !== ts || ts.version !== PIN.version || typeof createSourceFile !== 'function') fail('USED_READER', 'actual loaded compiler identity is unsupported');
  if (!raw.toString('utf8').includes(Function.prototype.toString.call(createSourceFile))) fail('USED_READER', 'used parser function is not present in the pinned implementation');
  const pkgHash = hash(readBounded(join(packageRoot, 'package.json'), 8 * 1024 * 1024));
  const lockHash = hash(readBounded(join(root, 'package-lock.json'), 8 * 1024 * 1024));
  function verify() {
    checkBoundary();
    const cached = require.cache[entry];
    if (cached !== module || cached?.exports !== ts || ts.createSourceFile !== createSourceFile || ts.version !== PIN.version) fail('CACHE_DRIFT', 'actual used compiler/cache identity changed');
    const current = readBounded(entry, 16 * 1024 * 1024);
    if (current.length !== PIN.bytes || hash(current) !== PIN.sha256 || hash(readBounded(join(packageRoot, 'package.json'), 8 * 1024 * 1024)) !== pkgHash || hash(readBounded(join(root, 'package-lock.json'), 8 * 1024 * 1024)) !== lockHash) fail('PROFILE_DRIFT', 'reader package/implementation/lock changed');
  }
  const reader = Object.freeze({
    profile: Object.freeze({ package: 'typescript', version: ts.version, module_sha256: PIN.sha256 }),
    createSession() {
      verify();
      let nodes = 0, bindings = 0, parsedBytes = 0, closed = false, failed = false;
      const ownedNodes = new WeakSet();
      const session = Object.freeze({
        api: ts,
        parse(text, label) {
          if (closed || failed) fail('SESSION', 'closed/failed syntax reader session');
          try {
          if (typeof text !== 'string' || typeof label !== 'string' || label.length < 1 || label.length > 2048 || /[\x00-\x1f\x7f]/.test(label)) fail('SESSION', 'invalid syntax input/label');
          const bytes = Buffer.byteLength(text);
          if (bytes > 8 * 1024 * 1024 || parsedBytes + bytes > 8 * 1024 * 1024) fail('SOURCE_BOUND', 'aggregate syntax input exceeds8MiB');
          parsedBytes += bytes;
          let source;
          try { source = createSourceFile(label, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS); }
          catch { fail('PARSE', 'compiler could not parse source'); }
          if (source.parseDiagnostics.length) fail('PARSE', 'actual compiler reported source diagnostics');
          const stack = [[source, 0]];
          while (stack.length) {
            const [node, depth] = stack.pop();
            if (++nodes > 262144 || depth > 64) fail('AST_BOUND', 'AST node/depth contract exceeded');
            ownedNodes.add(node);
            if (ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node) || (ts.isFunctionDeclaration(node) && node.name)) {
              if (++bindings > 8192) fail('BINDING_BOUND', 'lexical binding contract exceeded');
            }
            ts.forEachChild(node, child => { stack.push([child, depth + 1]); });
          }
          return source;
          } catch (error) { failed = true; throw error; }
        },
        finish() { if (closed || failed) fail('SESSION', 'reader session already closed/failed'); closed = true; verify(); return Object.freeze({ nodes, bindings, parsed_bytes: parsedBytes, profile: reader.profile }); },
      });
      SESSIONS.set(session, { reader, ownedNodes });
      return session;
    },
    verify,
  });
  READERS.add(reader); OWNED.set(entry, { reader, verify });
  verify();
  return reader;
}
function assertVerifiedReader(reader) { if (!READERS.has(reader)) fail('FOREIGN_READER', 'reader must belong to the actual verified loader'); }
function assertVerifiedSession(reader, session) { if (SESSIONS.get(session)?.reader !== reader) fail('FOREIGN_SESSION', 'syntax session must belong to its actual verified reader'); }
function assertOwnedSyntaxNode(session, node) { if (!SESSIONS.get(session)?.ownedNodes.has(node)) fail('FOREIGN_AST', 'syntax node must come from this actual owned parser session'); }

return Object.freeze({ loadVerifiedReader, assertVerifiedReader, assertVerifiedSession, assertOwnedSyntaxNode });
})();
export const { loadVerifiedReader, assertVerifiedReader, assertVerifiedSession, assertOwnedSyntaxNode } = kernel1;

const kernel2 = (() => {

const fail = (reason, message) => { throw Object.assign(new Error('Gate catalog expression: ' + message), { code: 'ERR_GATE_CATALOG', reason }); };
const SCOPES = new WeakMap(), ROLES = new WeakMap(), OPTIONAL = new WeakMap();
const JOIN = Symbol('source-verified-node-path-join');
const plain = value => {
  if (!value || typeof value !== 'object' || types.isProxy(value) || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value); return prototype === Object.prototype || prototype === null;
};
function role(value) { const token = Object.freeze({}); ROLES.set(token, Object.freeze(value)); return token; }
function createClosedEvaluator(reader, session) {
  assertVerifiedReader(reader); assertVerifiedSession(reader, session);
  const ts = session.api; let steps = 0, declared = 0;
  const indices = new WeakMap(), writesBySource = new WeakMap(), checkedDeclarations = new WeakSet();
  const scopeKinds = new Set([ts.SyntaxKind.SourceFile, ts.SyntaxKind.Block, ts.SyntaxKind.ForOfStatement,
    ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.FunctionExpression, ts.SyntaxKind.ArrowFunction,
    ts.SyntaxKind.MethodDeclaration, ts.SyntaxKind.GetAccessor, ts.SyntaxKind.SetAccessor, ts.SyntaxKind.Constructor]);
  const isScope = node => node && scopeKinds.has(node.kind);
  function enclosing(node) { for (let current = node; current; current = current.parent) if (isScope(current)) return current; return null; }
  function declarationOwner(node) {
    if (ts.isParameter(node)) return enclosing(node.parent);
    if (ts.isBindingElement(node)) {
      for (let current = node.parent; current; current = current.parent) {
        if (ts.isParameter(current)) return enclosing(current.parent);
        if (ts.isVariableDeclaration(current)) return enclosing(current.parent);
      }
    }
    return enclosing(node.parent);
  }
  function indexSource(source) {
    let index = indices.get(source); if (index) return index;
    index = new Map(); const stack = [source]; let count = 0;
    const add = (owner, name, declaration) => {
      if (!owner || !name) return;
      if (++count > 8192) fail('BINDING_BOUND', 'source lexical declaration bound');
      if (!index.has(owner)) index.set(owner, new Map());
      const names = index.get(owner); if (names.has(name)) names.set(name, null); else names.set(name, declaration);
    };
    while (stack.length) {
      const node = stack.pop(); assertOwnedSyntaxNode(session, node);
      if ((ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node) || ts.isImportSpecifier(node)) && node.name && ts.isIdentifier(node.name)) add(declarationOwner(node), node.name.text, node);
      else if (ts.isImportClause(node) && node.name) add(enclosing(node.parent), node.name.text, node);
      else if (ts.isNamespaceImport(node)) add(enclosing(node.parent), node.name.text, node);
      else if (ts.isFunctionDeclaration(node) && node.name) add(enclosing(node.parent), node.name.text, node);
      ts.forEachChild(node, child => { stack.push(child); });
    }
    indices.set(source, index); return index;
  }
  function expectedDeclaration(source, owner, name) {
    const index = indexSource(source);
    for (let current = owner; current; current = enclosing(current.parent)) {
      const names = index.get(current);
      if (names?.has(name)) { const result = names.get(name); if (!result) fail('AMBIGUOUS_BINDING', 'duplicate source declaration: ' + name); return result; }
    }
    return null;
  }
  function sourceWrites(source) {
    let targets = writesBySource.get(source); if (targets) return targets;
    targets = [];
    const addTarget = node => {
      assertOwnedSyntaxNode(session, node);
      if (ts.isIdentifier(node)) targets.push(node);
      else if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) addTarget(node.expression);
      else if (ts.isParenthesizedExpression(node) || ts.isSpreadElement(node) || ts.isSpreadAssignment(node)) addTarget(node.expression);
      else if (ts.isArrayLiteralExpression(node)) for (const entry of node.elements) addTarget(entry);
      else if (ts.isObjectLiteralExpression(node)) for (const entry of node.properties) {
        if (ts.isPropertyAssignment(entry)) addTarget(entry.initializer);
        else if (ts.isShorthandPropertyAssignment(entry)) addTarget(entry.name);
        else if (ts.isSpreadAssignment(entry)) addTarget(entry.expression);
      }
      else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) addTarget(node.left);
      else if (ts.isCallExpression(node)) {
        // A write through an unknown returned alias cannot establish a readonly
        // relation to any captured argument; refuse it conservatively.
        for (const argument of node.arguments) addTarget(argument);
      }
      if (targets.length > 262144) fail('AST_BOUND', 'source write-target bound');
    };
    const stack = [source]; let visited = 0;
    while (stack.length) {
      const node = stack.pop(); assertOwnedSyntaxNode(session, node);
      if (++visited > 262144) fail('AST_BOUND', 'source mutation traversal bound');
      if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) addTarget(node.left);
      else if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator)) addTarget(node.operand);
      else if (ts.isDeleteExpression(node)) addTarget(node.expression);
      else if ((ts.isForOfStatement(node) || ts.isForInStatement(node)) && !ts.isVariableDeclarationList(node.initializer)) addTarget(node.initializer);
      ts.forEachChild(node, child => { stack.push(child); });
    }
    writesBySource.set(source, targets); return targets;
  }
  function readonlyDeclaration(source, declaration) {
    if (checkedDeclarations.has(declaration)) return;
    const name = declaration.name.text;
    for (const reference of sourceWrites(source)) if (reference.text === name && expectedDeclaration(source, enclosing(reference.parent), name) === declaration) fail('SOURCE_MUTATION', 'interpreted source binding/capture is written: ' + name);
    checkedDeclarations.add(declaration);
  }
  const touch = (node, depth) => { assertOwnedSyntaxNode(session, node); if (++steps > 262144 || depth > 64) fail('EXPRESSION_BOUND', 'expression work/depth bound'); };
  function sourceOf(node) { assertOwnedSyntaxNode(session, node); return node.getSourceFile(); }
  function state(scope) { const value = SCOPES.get(scope); if (!value || value.session !== session) fail('FOREIGN_SCOPE', 'scope belongs to another source/session'); return value; }
  function createScope(owner, parent = null) {
    assertOwnedSyntaxNode(session, owner); if (!isScope(owner)) fail('SOURCE_SCOPE', 'scope needs its actual lexical source container');
    const source = sourceOf(owner), expectedParent = enclosing(owner.parent);
    if (parent ? state(parent).source !== source || state(parent).owner !== expectedParent : expectedParent !== null) fail('SOURCE_SCOPE', 'lexical parent must match actual source ancestry');
    const scope = Object.freeze({}); SCOPES.set(scope, { source, owner, parent, values: new Map(), session }); return scope;
  }
  function define(scope, declaration, value, optionalFields = []) {
    const target = state(scope); assertOwnedSyntaxNode(session, declaration);
    if (sourceOf(declaration) !== target.source || declarationOwner(declaration) !== target.owner || !declaration.name || !ts.isIdentifier(declaration.name)) fail('DECLARATION', 'binding needs its exact source identifier declaration/scope');
    if (!ts.isVariableDeclaration(declaration) && !ts.isBindingElement(declaration) && !ts.isParameter(declaration) && !ts.isImportSpecifier(declaration) && !ts.isFunctionDeclaration(declaration)) fail('DECLARATION', 'unsupported binding declaration');
    const name = declaration.name.text;
    readonlyDeclaration(target.source, declaration);
    if (name === 'undefined' || target.values.has(name) || ++declared > 8192) fail('BINDING', 'shadow/duplicate/binding bound');
    for (let ancestor = target.parent; ancestor; ancestor = state(ancestor).parent) if (state(ancestor).values.has(name)) fail('SHADOW', 'metadata-relevant shadowing is unsupported');
    if (optionalFields.length) {
      if (!plain(value) || optionalFields.some(key => typeof key !== 'string')) fail('CAPTURE', 'optional fields need an actual plain captured object');
      OPTIONAL.set(value, new Set(optionalFields));
    }
    target.values.set(name, { declaration, value }); return value;
  }
  function lookup(scope, name, reference = null) {
    const origin = state(scope), expected = expectedDeclaration(origin.source, reference ? enclosing(reference.parent) : origin.owner, name);
    for (let current = scope; current; current = state(current).parent) {
      const entry = state(current).values.get(name); if (entry) {
        if (entry.declaration !== expected) fail('LEXICAL_JOIN', 'assumed binding differs from nearest actual source declaration: ' + name);
        return entry.value;
      }
    }
    if (name === 'undefined' && expected === null) return undefined;
    fail('UNKNOWN_BINDING', 'unbound source identifier: ' + name);
  }
  function pathRoot(name) {
    if (!['source', 'work', 'node-executable'].includes(name)) fail('ROLE', 'unsupported internal path root');
    return role({ kind: 'path', root: name, segments: Object.freeze([]) });
  }
  function joinPath(values) {
    const base = ROLES.get(values[0]);
    if (!base || base.kind !== 'path') fail('PATH', 'join must start at a source-derived owned path');
    const segments = [...base.segments];
    for (const value of values.slice(1)) {
      if (typeof value !== 'string' || /[\x00-\x1f\x7f\\]/.test(value) || value.startsWith('/') || /^[A-Za-z]:/.test(value)) fail('PATH', 'unsupported literal path segment');
      for (const part of value.split('/')) {
        if (part === '..') fail('PATH', 'parent path escape');
        if (part && part !== '.') segments.push(part);
      }
    }
    if (segments.length > 64 || segments.some(value => value.length > 2048)) fail('PATH_BOUND', 'path role segment bound');
    return role({ kind: 'path', root: base.root, segments: Object.freeze(segments) });
  }
  function verifiedJoin(scope, declaration) {
    assertOwnedSyntaxNode(session, declaration);
    const imported = declaration.parent?.parent?.parent;
    if (!ts.isImportSpecifier(declaration) || declaration.name.text !== 'join' || declaration.propertyName || !imported || !ts.isImportDeclaration(imported) || imported.moduleSpecifier.text !== 'node:path') fail('JOIN_SOURCE', 'join must be the actual unaliased node:path import');
    return define(scope, declaration, JOIN);
  }
  function spaResource(directory) {
    const path = ROLES.get(directory); if (!path || path.kind !== 'path') fail('SPA', 'source-proved SPA needs an owned directory');
    const url = role({ kind: 'url', resource: 'spa', directory });
    return role({ kind: 'resource', resource: 'spa', url, directory });
  }
  function nodeProcess() { return role({ kind: 'process', execPath: pathRoot('node-executable') }); }
  function defineProcess(scope) {
    const target = state(scope); if (target.values.has('process')) fail('SHADOW', 'process source binding is ambiguous');
    target.values.set('process', { declaration: null, value: nodeProcess() });
  }
  function property(value, key) {
    const known = ROLES.get(value);
    if (known) {
      if (known.kind === 'resource' && key === 'url') return known.url;
      if (known.kind === 'process' && key === 'execPath') return known.execPath;
      fail('ROLE_PROPERTY', 'unsupported property on an internal source role');
    }
    if (!plain(value)) fail('PROPERTY', 'metadata access needs actual plain captured data');
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor) { if (OPTIONAL.get(value)?.has(key)) return undefined; fail('UNKNOWN_PROPERTY', 'source property is not declared captured data: ' + key); }
    if (!Object.hasOwn(descriptor, 'value')) fail('ACCESSOR', 'captured getter is unsupported');
    return descriptor.value;
  }
  // Inspect every branch before evaluating the selected finite value. Lazy
  // JavaScript evaluation never makes an unsupported metadata grammar valid.
  function validate(node, scope, depth = 0) {
    touch(node, depth); const context = state(scope);
    if (sourceOf(node) !== context.source || enclosing(node.parent) !== context.owner) fail('SOURCE_SCOPE', 'metadata syntax must use its actual lexical source scope');
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isNumericLiteral(node)
      || [ts.SyntaxKind.RegularExpressionLiteral, ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)) return;
    if (ts.isIdentifier(node)) { lookup(scope, node.text, node); return; }
    if (ts.isParenthesizedExpression(node)) return validate(node.expression, scope, depth + 1);
    if (ts.isPropertyAccessExpression(node)) return validate(node.expression, scope, depth + 1);
    if (ts.isArrayLiteralExpression(node)) {
      for (const entry of node.elements) validate(ts.isSpreadElement(entry) ? entry.expression : entry, scope, depth + 1); return;
    }
    if (ts.isObjectLiteralExpression(node)) {
      for (const entry of node.properties) {
        if (ts.isSpreadAssignment(entry)) validate(entry.expression, scope, depth + 1);
        else if (ts.isShorthandPropertyAssignment(entry) && !entry.objectAssignmentInitializer) validate(entry.name, scope, depth + 1);
        else if (ts.isPropertyAssignment(entry) && (ts.isIdentifier(entry.name) || ts.isStringLiteral(entry.name) || ts.isNumericLiteral(entry.name))) validate(entry.initializer, scope, depth + 1);
        else fail('PROPERTY_SYNTAX', 'unsupported metadata object branch');
      }
      return;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) { validate(node.left, scope, depth + 1); validate(node.right, scope, depth + 1); return; }
    if (ts.isConditionalExpression(node)) { validate(node.condition, scope, depth + 1); validate(node.whenTrue, scope, depth + 1); validate(node.whenFalse, scope, depth + 1); return; }
    if (ts.isTemplateExpression(node)) { for (const span of node.templateSpans) validate(span.expression, scope, depth + 1); return; }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'join' && lookup(scope, 'join', node.expression) === JOIN) { for (const argument of node.arguments) validate(argument, scope, depth + 1); return; }
    fail('UNSUPPORTED_SYNTAX', 'unsupported metadata branch: ' + ts.SyntaxKind[node.kind]);
  }
  function evaluate(node, scope, depth = 0) {
    if (depth === 0) validate(node, scope);
    touch(node, depth); const context = state(scope);
    if (sourceOf(node) !== context.source) fail('SOURCE_SCOPE', 'expression and scope source differ');
    if (enclosing(node.parent) !== context.owner) fail('SOURCE_SCOPE', 'expression must use its actual lexical scope');
    if (ts.isParenthesizedExpression(node)) return evaluate(node.expression, scope, depth + 1);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) { const value = Number(node.text.replaceAll('_', '')); if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) fail('NUMBER', 'unsafe source number'); return value; }
    if (node.kind === ts.SyntaxKind.RegularExpressionLiteral) {
      const delimiter = node.text.lastIndexOf('/'); if (delimiter < 1) fail('REGEXP', 'invalid source regular expression literal');
      try { return new RegExp(node.text.slice(1, delimiter), node.text.slice(delimiter + 1)); } catch { fail('REGEXP', 'unsupported source regular expression'); }
    }
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isIdentifier(node)) return lookup(scope, node.text, node);
    if (ts.isPropertyAccessExpression(node)) return property(evaluate(node.expression, scope, depth + 1), node.name.text);
    if (ts.isArrayLiteralExpression(node)) {
      if (node.elements.length > 512) fail('ARRAY_BOUND', 'source array bound');
      const array = [];
      for (const item of node.elements) {
        if (ts.isSpreadElement(item)) { const value = evaluate(item.expression, scope, depth + 1); if (!Array.isArray(value) || types.isProxy(value)) fail('SPREAD', 'array spread must be declared array data'); array.push(...value); }
        else array.push(evaluate(item, scope, depth + 1));
        if (array.length > 512) fail('ARRAY_BOUND', 'expanded source array bound');
      }
      return array;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const object = {};
      for (const entry of node.properties) {
        if (ts.isSpreadAssignment(entry)) {
          const value = evaluate(entry.expression, scope, depth + 1); if (value === undefined || value === null) continue;
          if (!plain(value)) fail('SPREAD', 'object spread requires declared plain data');
          for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
            if (!Object.hasOwn(descriptor, 'value') || !descriptor.enumerable || key === '__proto__') fail('SPREAD', 'unsupported source data descriptor');
            Object.defineProperty(object, key, { value: descriptor.value, enumerable: true, writable: true, configurable: true });
          }
        } else {
          if (ts.isShorthandPropertyAssignment(entry) && !entry.objectAssignmentInitializer) {
            const key = entry.name.text; if (key === '__proto__') fail('PROTOTYPE', 'source prototype assignment unsupported');
            Object.defineProperty(object, key, { value: evaluate(entry.name, scope, depth + 1), enumerable: true, writable: true, configurable: true });
          } else {
            if (!ts.isPropertyAssignment(entry) || (!ts.isIdentifier(entry.name) && !ts.isStringLiteral(entry.name) && !ts.isNumericLiteral(entry.name))) fail('PROPERTY_SYNTAX', 'unsupported source object property');
            const key = entry.name.text; if (key === '__proto__') fail('PROTOTYPE', 'source prototype assignment unsupported');
            Object.defineProperty(object, key, { value: evaluate(entry.initializer, scope, depth + 1), enumerable: true, writable: true, configurable: true });
          }
        }
      }
      return object;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
      const value = evaluate(node.left, scope, depth + 1); return value === null || value === undefined ? evaluate(node.right, scope, depth + 1) : value;
    }
    if (ts.isConditionalExpression(node)) return evaluate(node.condition, scope, depth + 1) ? evaluate(node.whenTrue, scope, depth + 1) : evaluate(node.whenFalse, scope, depth + 1);
    if (ts.isTemplateExpression(node)) {
      let value = node.head.text;
      for (const span of node.templateSpans) { const part = evaluate(span.expression, scope, depth + 1); if (part !== null && !['string', 'number', 'boolean', 'undefined'].includes(typeof part)) fail('TEMPLATE', 'unsupported implicit role/object conversion'); value += String(part) + span.literal.text; }
      return value;
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'join' && lookup(scope, 'join', node.expression) === JOIN) return joinPath(node.arguments.map(value => evaluate(value, scope, depth + 1)));
    fail('UNSUPPORTED_SYNTAX', 'unsupported metadata syntax: ' + ts.SyntaxKind[node.kind]);
  }
  function encode(value, depth = 0, ancestors = new Set()) {
    if (depth > 32) fail('VALUE_BOUND', 'tagged metadata depth');
    if (value === undefined) return { kind: 'undefined' };
    if (value === null) return { kind: 'null' };
    if (typeof value === 'number') return encodeMetadataNumber(value);
    if (['string', 'boolean'].includes(typeof value)) return { kind: typeof value, value };
    const known = ROLES.get(value);
    if (known?.kind === 'path') return { kind: 'owned-path', root: known.root, segments: [...known.segments] };
    if (known?.kind === 'url') return { kind: 'owned-url', resource: known.resource, directory: encode(known.directory, depth + 1, ancestors) };
    if (known) fail('ROLE_VALUE', 'resource/process roles are not serialized as a payload assertion');
    if (!value || typeof value !== 'object' || types.isProxy(value) || ancestors.has(value)) fail('VALUE', 'unsupported/cyclic/proxy capture');
    if (types.isRegExp(value)) {
      if (Reflect.ownKeys(value).some(key => key !== 'lastIndex')) fail('REGEXP', 'source capture regular expression has extra/mutated own properties');
      let flags = '';
      for (const [property, flag] of [['hasIndices', 'd'], ['global', 'g'], ['ignoreCase', 'i'], ['multiline', 'm'], ['dotAll', 's'], ['unicode', 'u'], ['unicodeSets', 'v'], ['sticky', 'y']]) {
        const getter = Object.getOwnPropertyDescriptor(RegExp.prototype, property)?.get;
        if (getter && getter.call(value)) flags += flag;
      }
      return { kind: 'regexp', source: Object.getOwnPropertyDescriptor(RegExp.prototype, 'source').get.call(value), flags };
    }
    ancestors.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    let encoded;
    if (Array.isArray(value)) {
      if (value.length > 512 || Reflect.ownKeys(descriptors).length !== value.length + 1) fail('ARRAY_BOUND', 'unsupported captured array structure');
      encoded = { kind: 'array', items: Array.from({ length: value.length }, (_, index) => { const descriptor = descriptors[index]; if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('ACCESSOR', 'captured array accessor/hole'); return encode(descriptor.value, depth + 1, ancestors); }) };
    } else {
      if (!plain(value) || Reflect.ownKeys(descriptors).some(key => typeof key !== 'string')) fail('VALUE', 'capture must be declared plain data');
      encoded = { kind: 'object', entries: Object.keys(descriptors).sort().map(key => { const descriptor = descriptors[key]; if (!Object.hasOwn(descriptor, 'value')) fail('ACCESSOR', 'captured getter'); return [key, encode(descriptor.value, depth + 1, ancestors)]; }) };
    }
    ancestors.delete(value); return encoded;
  }
  const assertUnboundGlobal = (scope, name, reference) => { const origin = state(scope); assertOwnedSyntaxNode(session, reference); if (sourceOf(reference) !== origin.source || expectedDeclaration(origin.source, enclosing(reference.parent), name) !== null) fail('SHADOW', 'global source role is lexically shadowed: ' + name); };
  const declarationFor = reference => {
    assertOwnedSyntaxNode(session, reference);
    if (!ts.isIdentifier(reference)) fail('DECLARATION', 'source reference must be an actual owned identifier');
    return expectedDeclaration(sourceOf(reference), enclosing(reference.parent), reference.text);
  };
  const inspectBinding = (scope, name, reference = null) => {
    const context = state(scope);
    if (reference) {
      assertOwnedSyntaxNode(session, reference);
      if (!ts.isIdentifier(reference) || reference.text !== name || sourceOf(reference) !== context.source) fail('SOURCE_SCOPE', 'binding inspection requires that actual source identifier');
    }
    const value = lookup(scope, name, reference);
    const declaration = expectedDeclaration(context.source, reference ? enclosing(reference.parent) : context.owner, name);
    return Object.freeze({ declaration, value });
  };
  const roleKind = value => ROLES.get(value)?.kind ?? null;
  const isMutableCapture = value => value !== null && ['object', 'function'].includes(typeof value) && !['path', 'url'].includes(roleKind(value));
  return Object.freeze({ createScope, define, lookup, inspectBinding, declarationFor, roleKind, isMutableCapture, assertUnboundGlobal, pathRoot, spaResource, defineProcess, verifiedJoin, evaluate, encode, steps: () => steps });
}

return Object.freeze({ createClosedEvaluator });
})();
export const { createClosedEvaluator } = kernel2;

const kernel3 = (() => {
const fail = (reason, message) => { throw Object.assign(new Error('Gate source join: ' + message), { code: 'ERR_GATE_CATALOG', reason }); };
function createSourceJoins(reader, session) {
  assertVerifiedSession(reader, session); const ts = session.api;
  const need = (condition, reason, message) => { if (!condition) fail(reason, message); };
  const id = (node, name) => node && ts.isIdentifier(node) && (name === undefined || node.text === name);
  const prop = (node, base, name) => node && ts.isPropertyAccessExpression(node) && id(node.expression, base) && id(node.name, name);
  const call = (node, name, count) => node && ts.isCallExpression(node) && id(node.expression, name) && node.arguments.length === count;
  const method = (node, base, name, count) => node && ts.isCallExpression(node) && prop(node.expression, base, name) && node.arguments.length === count;
  const string = (node, value) => node && ts.isStringLiteral(node) && (value === undefined || node.text === value);
  const fnlike = node => ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node) || ts.isConstructorDeclaration(node);
  const parameterNames = node => {
    need(node.parameters.every(parameter => id(parameter.name) && !parameter.initializer && !parameter.dotDotDotToken), 'HELPER_PARAMS', 'helper parameters must be direct source identifiers');
    return node.parameters.map(parameter => parameter.name.text);
  };
  function nodes(root, skipNested = false) {
    assertOwnedSyntaxNode(session, root); const result = [], stack = [root];
    while (stack.length) { const node = stack.pop(); result.push(node); if (result.length > 262144) fail('AST_BOUND', 'summary traversal bound'); if (skipNested && node !== root && fnlike(node)) continue; ts.forEachChild(node, child => { stack.push(child); }); }
    return result;
  }
  function unmodifiedBinding(fn, name, declaration) {
    for (const node of nodes(fn)) {
      if ((ts.isParameter(node) || ts.isVariableDeclaration(node) || ts.isBindingElement(node)) && id(node.name, name) && node !== declaration) fail('HELPER_SHADOW', 'helper role is shadowed by another binding');
      if (ts.isIdentifier(node) && node.text === name) {
        const parent = node.parent;
        if ((ts.isBinaryExpression(parent) && parent.left === node && parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment)
          || ((ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(parent.operator))) fail('HELPER_REASSIGNMENT', 'helper role is assigned after declaration');
      }
      if (ts.isIdentifier(node) && ['eval', 'Function', 'arguments'].includes(node.text)) fail('HELPER_DYNAMIC_SCOPE', 'dynamic helper lexical scope is unsupported');
    }
  }
  function functionNamed(sourceOrFunction, name) {
    const matches = nodes(sourceOrFunction).filter(node => ts.isFunctionDeclaration(node) && id(node.name, name));
    need(matches.length === 1, 'HELPER_DECLARATION', 'one actual function declaration is required: ' + name); return matches[0];
  }
  function makePlant(source) {
    const fn = functionNamed(source, 'makePlant'), names = parameterNames(fn);
    need(names.length === 3 && fn.body && ts.isBlock(fn.body), 'MAKE_PLANT', 'makePlant requires its three real parameters/body');
    const returns = nodes(fn.body, true).filter(ts.isReturnStatement);
    need(returns.length === 1 && returns[0] === fn.body.statements.at(-1) && id(returns[0].expression, names[1]), 'MAKE_PLANT_RETURN', 'makePlant must return its unchanged second argument at its sole outer return');
    unmodifiedBinding(fn, names[1], fn.parameters[1]);
    return Object.freeze({ kind: 'makePlant-argument-role', declaration: fn, directoryParameter: fn.parameters[1], directoryArgument: 1, parameters: Object.freeze([...names]) });
  }
  function serveSpa(factory) {
    const fn = functionNamed(factory, 'serveSpa'), names = parameterNames(fn);
    need(names.length === 1 && fn.body?.statements.length === 2, 'SPA_HELPER', 'SPA helper body/parameter shape changed');
    const first = fn.body.statements[0];
    need(ts.isVariableStatement(first) && (first.declarationList.flags & ts.NodeFlags.Const) && first.declarationList.declarations.length === 1, 'SPA_SERVER', 'SPA server must be one direct const');
    const server = first.declarationList.declarations[0], create = server.initializer;
    need(id(server.name) && call(create, 'createServer', 1) && ts.isArrowFunction(create.arguments[0]), 'SPA_SERVER', 'SPA server must come from the actual direct createServer port');
    const serverName = server.name.text; unmodifiedBinding(fn, serverName, server); unmodifiedBinding(fn, names[0], fn.parameters[0]);
    const returned = fn.body.statements[1];
    need(ts.isReturnStatement(returned), 'SPA_LISTEN', 'SPA must return its listen Promise');
    const promise = returned.expression;
    need(ts.isNewExpression(promise) && id(promise.expression, 'Promise') && promise.arguments?.length === 1 && ts.isArrowFunction(promise.arguments[0]), 'SPA_LISTEN', 'SPA listen Promise shape');
    const executor = promise.arguments[0], executorNames = parameterNames(executor), listen = executor.body;
    need(executorNames.length === 1 && method(listen, serverName, 'listen', 3) && ts.isNumericLiteral(listen.arguments[0]) && Number(listen.arguments[0].text) === 0 && string(listen.arguments[1], '127.0.0.1'), 'SPA_LISTEN', 'SPA must listen on ephemeral loopback using that same server');
    const ready = listen.arguments[2];
    need(ts.isArrowFunction(ready) && ready.parameters.length === 0 && call(ready.body, executorNames[0], 1), 'SPA_READY', 'SPA callback must resolve the actual listen Promise');
    const object = ready.body.arguments[0];
    need(ts.isObjectLiteralExpression(object) && object.properties.length === 2 && object.properties.every(ts.isPropertyAssignment), 'SPA_READY', 'SPA resolved resource fields changed');
    const fields = new Map(object.properties.map(property => [property.name.text, property.initializer]));
    need(fields.size === 2 && fields.has('url') && fields.has('close'), 'SPA_RESOURCE', 'SPA resource needs exact url/close fields');
    const url = fields.get('url');
    need(ts.isTemplateExpression(url) && url.head.text === 'http://127.0.0.1:' && url.templateSpans.length === 1 && url.templateSpans[0].literal.text === '/', 'SPA_URL', 'SPA URL must be its literal loopback template');
    const port = url.templateSpans[0].expression;
    need(ts.isPropertyAccessExpression(port) && id(port.name, 'port') && method(port.expression, serverName, 'address', 0), 'SPA_URL', 'SPA URL port must belong to the same listening server');
    const close = fields.get('close');
    need(ts.isArrowFunction(close) && close.parameters.length === 0 && ts.isNewExpression(close.body) && id(close.body.expression, 'Promise') && close.body.arguments?.length === 1 && ts.isArrowFunction(close.body.arguments[0]), 'SPA_CLOSE', 'SPA close Promise shape');
    const closing = close.body.arguments[0], closeNames = parameterNames(closing);
    need(closeNames.length === 1 && method(closing.body, serverName, 'close', 1), 'SPA_CLOSE', 'SPA close must use the same owned server');
    const ended = closing.body.arguments[0];
    need(ts.isArrowFunction(ended) && ended.parameters.length === 0 && call(ended.body, closeNames[0], 0), 'SPA_CLOSE', 'SPA close Promise must settle from that server callback');
    // Keep source-local function/variable identities; this is not an observed URL,
    // operating server, successful listener or ownership/cleanup attestation.
    return Object.freeze({ kind: 'same-source-spa-resource', declaration: fn, directoryParameter: fn.parameters[0], serverDeclaration: server, createServerReference: create.expression, listen, address: port.expression, close: closing.body });
  }
  return Object.freeze({ nodes, makePlant, serveSpa, unmodifiedBinding });
}

return Object.freeze({ createSourceJoins });
})();
export const { createSourceJoins } = kernel3;

const kernel4 = (() => {
// Context is source-owned code, never JSON and never an execution callback.
function createInvocationAnalyzer(context) {
  const { ts, need, id, scopeFor, evaluator, summaries, makePlantSummary, portTokens, defaults, sourceDescriptor, cliParser } = context;
  function inspectInvocations(callback, scope, capture) {
    need(ts.isArrowFunction(callback) && ts.isBlock(callback.body) && callback.parameters.length === 0, 'CASE_CALLBACK', 'original direct callback body required');
    const body = callback.body, callbackScope = scopeFor(body), variableDeclarations = body.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]);
    const byName = new Map();
    for (const declaration of variableDeclarations) if (id(declaration.name)) { need(!byName.has(declaration.name.text), 'AMBIGUOUS_BINDING', 'duplicate callback metadata declaration'); byName.set(declaration.name.text, declaration); }
    const bound = new Set(), resolving = new Set(), admittedNodes = new WeakSet(), mutableBindings = new Map();
    const admit = expression => { for (const node of summaries.nodes(expression)) admittedNodes.add(node); };
    const track = (declaration, value) => { if (declaration && evaluator.isMutableCapture(value)) mutableBindings.set(declaration, value); };
    for (const name of ['QUICK', 'SURF', 'SHOWCASE', 'PLANTS', 'LEGIT', 'p']) {
      try { const binding = evaluator.inspectBinding(scope, name); track(binding.declaration, binding.value); }
      catch (error) { if (error.code !== 'ERR_GATE_CATALOG' || error.reason !== 'UNKNOWN_BINDING') throw error; }
    }
    let sharedServers = null;
    try { sharedServers = evaluator.inspectBinding(scope, 'servers'); }
    catch (error) { if (error.code !== 'ERR_GATE_CATALOG' || error.reason !== 'UNKNOWN_BINDING') throw error; }
    const bind = (name, before) => {
      const declaration = byName.get(name); if (!declaration || bound.has(declaration)) return;
      need(declaration.getStart() < before, 'TEMPORAL_BINDING', 'metadata cannot use a later declaration');
      need(!resolving.has(declaration), 'BINDING_CYCLE', 'metadata declaration cycle'); resolving.add(declaration);
      need(declaration.parent.flags & ts.NodeFlags.Const, 'MUTABLE_BINDING', 'metadata callback input must be const');
      summaries.unmodifiedBinding(callback, name, declaration);
      const initializer = declaration.initializer; need(initializer, 'SOURCE_BINDING', 'metadata const needs initializer');
      let value;
      if (ts.isCallExpression(initializer) && id(initializer.expression, 'makePlant')) {
        need(evaluator.lookup(callbackScope, 'makePlant', initializer.expression) === portTokens.makePlant && initializer.arguments.length === makePlantSummary.parameters.length, 'MAKE_PLANT_CALL', 'actual unaliased makePlant call required');
        for (const argument of initializer.arguments) bindReferences(argument, declaration.getStart());
        const args = initializer.arguments.map(argument => evaluator.evaluate(argument, callbackScope));
        need(evaluator.encode(args[0]).kind === 'owned-path' && evaluator.encode(args[1]).kind === 'owned-path' && typeof args[2] === 'string', 'MAKE_PLANT_CALL', 'makePlant needs two source-derived directory roles and literal captured plant'); value = args[makePlantSummary.directoryArgument];
      } else if (ts.isConditionalExpression(initializer) && ts.isBinaryExpression(initializer.condition) && initializer.condition.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken) {
        const condition = initializer.condition;
        need(ts.isPropertyAccessExpression(condition.left) && id(condition.left.expression, 'p') && id(condition.left.name, 'server') && ts.isStringLiteral(condition.right) && condition.right.text === 'spa'
          && ts.isAwaitExpression(initializer.whenTrue) && ts.isCallExpression(initializer.whenTrue.expression) && id(initializer.whenTrue.expression.expression, 'serveSpa') && initializer.whenTrue.expression.arguments.length === 1 && initializer.whenFalse.kind === ts.SyntaxKind.NullKeyword, 'SPA_TARGET', 'only exact source p.server SPA target is supported');
        need(evaluator.lookup(callbackScope, 'serveSpa', initializer.whenTrue.expression.expression) === portTokens.serveSpa && capture?.kind === 'plant' && evaluator.lookup(callbackScope, 'p', condition.left.expression) === capture.actual, 'SPA_TARGET', 'SPA condition must use that actual for-of p reference and helper');
        const argument = initializer.whenTrue.expression.arguments[0]; bindReferences(argument, declaration.getStart()); const directory = evaluator.evaluate(argument, callbackScope);
        value = evaluator.evaluate(condition.left, callbackScope) === condition.right.text ? evaluator.spaResource(directory) : null;
      } else {
        bindReferences(initializer, declaration.getStart()); value = evaluator.evaluate(initializer, callbackScope);
      }
      evaluator.define(callbackScope, declaration, value); track(declaration, value); admit(initializer); resolving.delete(declaration); bound.add(declaration);
    };
    function bindReferences(expression, before) {
      for (const node of summaries.nodes(expression)) {
        if (id(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) bind(node.text, before);
      }
    }
    const invocations = [], byCallNode = new Map();
    for (const node of summaries.nodes(body)) {
      if (!id(node) || !['runGate', 'spawnSync', 'makePlant'].includes(node.text)) continue;
      const parent = node.parent;
      need(ts.isCallExpression(parent) && parent.expression === node && evaluator.lookup(scopeFor(node), node.text, node) === portTokens[node.text], 'PORT_ALIAS', 'metadata port reference must be that actual unaliased call');
      let initializer = parent; if (ts.isAwaitExpression(initializer.parent)) initializer = initializer.parent;
      const declaration = initializer.parent;
      need(ts.isVariableDeclaration(declaration) && declaration.initializer === initializer && declaration.parent.parent.parent === body, 'HIDDEN_INVOCATION', 'port calls must remain unconditional direct callback declarations');
      if (node.text === 'makePlant') continue;
      need(invocations.length < 16, 'INVOCATION_BOUND', 'per-case invocation bound');
      if (node.text === 'runGate') {
        need(ts.isAwaitExpression(initializer) && parent.arguments.length === 1, 'GATE_CALL', 'actual gate call must be directly awaited with one options expression');
        bindReferences(parent.arguments[0], parent.getStart()); const provided = evaluator.evaluate(parent.arguments[0], callbackScope);
        const invocation = { kind: 'gate', source: sourceDescriptor(parent), provided: evaluator.encode(provided), effective: evaluator.encode({ ...defaults, ...provided }) };
        invocations.push(invocation); byCallNode.set(parent, invocation); admit(parent.arguments[0]);
      } else {
        need(initializer === parent && parent.arguments.length === 3, 'CLI_CALL', 'actual synchronous CLI argv/options call shape');
        for (const argument of parent.arguments) bindReferences(argument, parent.getStart());
        const executable = evaluator.evaluate(parent.arguments[0], callbackScope), argv = evaluator.evaluate(parent.arguments[1], callbackScope), options = evaluator.evaluate(parent.arguments[2], callbackScope);
        need(evaluator.encode(executable).root === 'node-executable' && Array.isArray(argv) && argv.length > 1 && evaluator.encode(argv[0]).kind === 'owned-path', 'CLI_CALL', 'CLI needs actual Node executable/bin roles');
        const provided = cliParser(argv.slice(1));
        const invocation = { kind: 'cli', source: sourceDescriptor(parent), executable: evaluator.encode(executable), argv: evaluator.encode(argv), process_options: evaluator.encode(options), provided: evaluator.encode(provided), effective: evaluator.encode({ ...defaults, ...provided }) };
        invocations.push(invocation); byCallNode.set(parent, invocation); for (const argument of parent.arguments) admit(argument);
      }
    }
    // summaries.nodes is stack-based; restore lexical call order, not traversal order.
    const directCalls = body.statements.flatMap(statement => ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : []).map(declaration => ts.isAwaitExpression(declaration.initializer) ? declaration.initializer.expression : declaration.initializer).filter(node => node && ts.isCallExpression(node) && id(node.expression) && ['runGate', 'spawnSync'].includes(node.expression.text));
    need(directCalls.length === invocations.length && invocations.length > 0, 'INVOCATION_COUNT', 'all direct gate/CLI calls must be represented');
    const ordered = directCalls.map(node => { need(byCallNode.has(node), 'INVOCATION_IDENTITY', 'each exact owned call node must be associated'); return byCallNode.get(node); });
    need(byCallNode.size === ordered.length, 'INVOCATION_IDENTITY', 'one descriptor per actual owned call node');
    // TypeScript's source positions below are UTF-16 code-unit offsets, used
    // only for same-source lexical order. No offset is serialized as raw bytes.
    const lastCallEnd = directCalls.at(-1).end;
    for (const statement of body.statements) {
      if (!ts.isIfStatement(statement) || !id(statement.expression, 'target') || !byName.has('target')) continue;
      bind('target', statement.getStart());
      const expression = ts.isExpressionStatement(statement.thenStatement) ? statement.thenStatement.expression : null;
      need(!statement.elseStatement && expression && ts.isCallExpression(expression) && ts.isPropertyAccessExpression(expression.expression)
        && id(expression.expression.expression, 'servers') && id(expression.expression.name, 'push') && expression.arguments.length === 1 && id(expression.arguments[0], 'target'), 'CAPTURE_ESCAPE', 'unsupported SPA state branch');
      const serverBinding = evaluator.inspectBinding(callbackScope, 'servers', expression.expression.expression);
      const targetBinding = evaluator.inspectBinding(callbackScope, 'target', statement.expression), declaration = serverBinding.declaration;
      need(sharedServers && declaration === sharedServers.declaration && ts.isVariableDeclaration(declaration) && declaration.parent.flags & ts.NodeFlags.Const
        && ts.isArrayLiteralExpression(declaration.initializer) && declaration.initializer.elements.length === 0 && Array.isArray(serverBinding.value) && serverBinding.value.length === 0
        && targetBinding.declaration === byName.get('target') && bound.has(targetBinding.declaration), 'CAPTURE_ESCAPE', 'SPA collection must use the original source array and target binding');
      admit(statement);
    }
    const plainDataProperty = (value, key) => {
      need(value && typeof value === 'object' && !types.isProxy(value), 'CAPTURE_ESCAPE', 'captured property requires original data');
      if (types.isRegExp(value) && ['source', 'flags'].includes(key)) return evaluator.encode(value)[key];
      const prototype = Object.getPrototypeOf(value);
      need(prototype === Object.prototype || prototype === null || Array.isArray(value), 'CAPTURE_ESCAPE', 'unsupported captured prototype');
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor) {
        for (let ancestor = prototype; ancestor; ancestor = Object.getPrototypeOf(ancestor)) need(!Object.hasOwn(ancestor, key), 'CAPTURE_ESCAPE', 'inherited captured property is unsupported');
        return undefined;
      }
      need(Object.hasOwn(descriptor, 'value'), 'CAPTURE_ESCAPE', 'captured getter is unsupported'); return descriptor.value;
    };
    const sameCapturedField = (expression, declaration, field) => ts.isPropertyAccessExpression(expression) && id(expression.expression)
      && expression.name.text === field && evaluator.declarationFor(expression.expression) === declaration;
    const truthyFieldGuard = (call, declaration, field) => {
      for (let child = call, ancestor = call.parent; ancestor && ancestor !== body; child = ancestor, ancestor = ancestor.parent) {
        if (ts.isIfStatement(ancestor) && ancestor.thenStatement === child && sameCapturedField(ancestor.expression, declaration, field)) return true;
        if (ts.isBinaryExpression(ancestor) && ancestor.right === child) {
          if (ancestor.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && sameCapturedField(ancestor.left, declaration, field)) return true;
          if (ancestor.operatorToken.kind === ts.SyntaxKind.BarBarToken && ts.isPrefixUnaryExpression(ancestor.left) && ancestor.left.operator === ts.SyntaxKind.ExclamationToken && sameCapturedField(ancestor.left.operand, declaration, field)) return true;
        }
      }
      return false;
    };
    for (const node of summaries.nodes(body)) {
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) need(false, 'CAPTURE_ESCAPE', 'dynamic module execution is unsupported');
      if (!id(node)) continue;
      const parent = node.parent;
      if ((ts.isPropertyAccessExpression(parent) && parent.name === node) || (ts.isPropertyAssignment(parent) && parent.name === node)
        || ((ts.isVariableDeclaration(parent) || ts.isBindingElement(parent) || ts.isParameter(parent) || ts.isFunctionDeclaration(parent)) && parent.name === node)) continue;
      const declaration = evaluator.declarationFor(node);
      if (!declaration && ['eval', 'Function', 'require'].includes(node.text)) need(false, 'CAPTURE_ESCAPE', 'dynamic lexical execution is unsupported');
      if (!mutableBindings.has(declaration) || admittedNodes.has(node)) continue;
      let current = node, value = mutableBindings.get(declaration), regexpTest = false; const fields = [];
      while (ts.isPropertyAccessExpression(current.parent) && current.parent.expression === current) {
        const property = current.parent, key = property.name.text;
        if (key === 'test' && ts.isCallExpression(property.parent) && property.parent.expression === property) {
          const absentOrFalsy = value === undefined || value === null || value === false || value === '' || (typeof value === 'number' && Number.isFinite(value) && value === 0);
          const guardedAbsent = absentOrFalsy && fields.length === 1 && truthyFieldGuard(property.parent, declaration, fields[0]);
          need((types.isRegExp(value) || guardedAbsent) && property.getStart() > lastCallEnd, 'CAPTURE_ESCAPE', 'RegExp oracle needs its direct value or exact matching truthy source guard');
          regexpTest = true; current = property; break;
        }
        value = plainDataProperty(value, key); fields.push(key); current = property;
      }
      if (regexpTest || !evaluator.isMutableCapture(value)) continue;
      const owner = current.parent;
      const regexpRead = types.isRegExp(value) && current.getStart() > lastCallEnd && (
        (ts.isTemplateSpan(owner) && owner.expression === current)
        || (ts.isPrefixUnaryExpression(owner) && owner.operator === ts.SyntaxKind.ExclamationToken)
        || (ts.isIfStatement(owner) && owner.expression === current)
        || (ts.isConditionalExpression(owner) && owner.condition === current)
        || (ts.isBinaryExpression(owner) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(owner.operatorToken.kind)));
      need(regexpRead, 'CAPTURE_ESCAPE', 'mutable capture escapes admitted source expressions');
    }
    return ordered;
  }
  return inspectInvocations;
}

return Object.freeze({ createInvocationAnalyzer });
})();
export const { createInvocationAnalyzer } = kernel4;

const kernel5 = (() => {
const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (reason, message) => { throw Object.assign(new Error('Gate catalog draft: ' + message), { code: 'ERR_GATE_CATALOG', reason }); };
function deriveGateSelftestCatalog({ sourceRoot, reader, declarations, cap, cliParser }) {
  // The actual imported owner consults its WeakMap before any instance property.
  const original = inspectGateSelftestDeclarations(declarations);
  const actualRoot = dirname(dirname(fileURLToPath(original.sourceURL)));
  if (typeof sourceRoot !== 'string' || sourceRoot.length > 2048 || /[\x00-\x1f\x7f]/.test(sourceRoot) || sourceRoot.split(/[\\/]/).some(segment => segment === '.' || segment === '..') || !isAbsolute(sourceRoot) || resolve(sourceRoot) !== actualRoot || realpathSync(sourceRoot) !== actualRoot || typeof original.context.root !== 'string' || !isAbsolute(original.context.root) || resolve(original.context.root) !== actualRoot) fail('SOURCE_ROOT', 'catalog source root must match the actual owning factory module/context');
  declarations = original; cap = original.context.cap;
  const session = reader.createSession(), ts = session.api;
  const evaluator = createClosedEvaluator(reader, session), summaries = createSourceJoins(reader, session);
  const need = (condition, reason, message) => { if (!condition) fail(reason, message); };
  const id = (node, name) => node && ts.isIdentifier(node) && (name === undefined || node.text === name);
  const portTokens = Object.freeze({ runGate: Symbol('runGate'), makePlant: Symbol('makePlant'), spawnSync: Symbol('spawnSync'), createServer: Symbol('createServer'), buildFixture: Symbol('buildFixture'), serveSpa: Symbol('serveSpa') });
  const sourceFiles = new Map(); let parsedSourceBytes = 0;
  function read(path) {
    const filename = join(actualRoot, path), before = lstatSync(filename);
    need(before.isFile() && !before.isSymbolicLink() && realpathSync(filename) === filename && before.size > 0 && before.size <= 8 * 1024 * 1024 && parsedSourceBytes + before.size <= 8 * 1024 * 1024, 'SOURCE_BOUND', 'source type/path/file/aggregate bound before allocation');
    const raw = readFileSync(filename), after = lstatSync(filename);
    need(raw.length === before.size && before.size === after.size && before.ino === after.ino && before.dev === after.dev && before.mtimeMs === after.mtimeMs && before.ctimeMs === after.ctimeMs && realpathSync(filename) === filename, 'SOURCE_DRIFT', 'actual source changed during bounded read');
    parsedSourceBytes += raw.length;
    const source = session.parse(raw.toString('utf8'), path); sourceFiles.set(path, { raw, source }); return source;
  }
  const factorySource = read('test/gate-selftest-cases.mjs'), runnerSource = read('gate/run.mjs'), fixtureSource = read('test/gate-fixture/build.mjs');
  const cliSource = read('gate/cli-options.mjs'), binSource = read('bin/caos-shell-gate.mjs');
  const cliDeclaration = cliSource.statements[0];
  need(cliSource.statements.length === 1 && ts.isFunctionDeclaration(cliDeclaration) && id(cliDeclaration.name, 'parseGateCliOptions') && typeof cliParser === 'function' && Function.prototype.toString.call(cliParser) === cliDeclaration.getText().replace(/^export /, ''), 'CLI_PARSER_SOURCE', 'actual shared pure parser source must be used');
  const cliImport = binSource.statements.find(node => ts.isImportDeclaration(node) && node.moduleSpecifier.text === '../gate/cli-options.mjs');
  need(cliImport?.importClause?.namedBindings?.elements?.length === 1 && id(cliImport.importClause.namedBindings.elements[0].name, 'parseGateCliOptions') && !cliImport.importClause.namedBindings.elements[0].propertyName, 'CLI_BIN_SOURCE', 'actual bin must consume that same unaliased parser');
  const binOptions = binSource.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]).filter(node => id(node.name, 'options'));
  need(binOptions.length === 1 && ts.isCallExpression(binOptions[0].initializer) && id(binOptions[0].initializer.expression, 'parseGateCliOptions') && binOptions[0].initializer.arguments.length === 1, 'CLI_BIN_SOURCE', 'actual bin must parse its argv once');
  const actualArgv = binOptions[0].initializer.arguments[0];
  need(ts.isCallExpression(actualArgv) && ts.isPropertyAccessExpression(actualArgv.expression) && id(actualArgv.expression.name, 'slice') && ts.isPropertyAccessExpression(actualArgv.expression.expression) && id(actualArgv.expression.expression.expression, 'process') && id(actualArgv.expression.expression.name, 'argv') && actualArgv.arguments.length === 1 && ts.isNumericLiteral(actualArgv.arguments[0]) && Number(actualArgv.arguments[0].text) === 2, 'CLI_BIN_SOURCE', 'actual CLI argv slice must remain process.argv.slice(2)');
  const makePlantSummary = summaries.makePlant(fixtureSource), spaSummary = summaries.serveSpa(factorySource);
  const factory = factorySource.statements.find(node => ts.isFunctionDeclaration(node) && id(node.name, 'createGateSelftestDeclarations'));
  need(factory && factory.body && factory.parameters.length === 1 && ts.isObjectBindingPattern(factory.parameters[0].name), 'FACTORY_SOURCE', 'actual declaration factory shape');
  const scopes = new WeakMap();
  const scopeKinds = new Set([ts.SyntaxKind.SourceFile, ts.SyntaxKind.Block, ts.SyntaxKind.ForOfStatement, ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.FunctionExpression, ts.SyntaxKind.ArrowFunction, ts.SyntaxKind.MethodDeclaration, ts.SyntaxKind.GetAccessor, ts.SyntaxKind.SetAccessor, ts.SyntaxKind.Constructor]);
  function enclosing(node) { for (let current = node; current; current = current.parent) if (scopeKinds.has(current.kind)) return current; return null; }
  function scopeFor(node) {
    const owner = enclosing(node); need(owner, 'SOURCE_SCOPE', 'actual source lexical owner required');
    let scope = scopes.get(owner); if (!scope) { const parent = enclosing(owner.parent); scope = evaluator.createScope(owner, parent ? scopeFor(parent) : null); scopes.set(owner, scope); } return scope;
  }
  const moduleScope = scopeFor(factorySource), factoryScope = scopeFor(factory), bodyScope = scopeFor(factory.body);
  const pathImport = factorySource.statements.find(node => ts.isImportDeclaration(node) && node.moduleSpecifier.text === 'node:path');
  const joinImport = pathImport?.importClause?.namedBindings?.elements?.find(node => id(node.name, 'join'));
  evaluator.verifiedJoin(moduleScope, joinImport); evaluator.defineProcess(moduleScope);
  for (const name of ['root', 'work']) {
    const binding = factory.parameters[0].name.elements.find(node => id(node.name, name)); need(binding && !binding.propertyName, 'ROOT_BINDING', 'source root/work binding must be direct');
    evaluator.define(factoryScope, binding, evaluator.pathRoot(name === 'root' ? 'source' : 'work'));
  }
  const topDeclarations = factory.body.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]);
  const declarationNamed = name => { const matching = topDeclarations.filter(node => id(node.name, name)); need(matching.length === 1, 'SOURCE_BINDING', 'one factory declaration required: ' + name); return matching[0]; };
  for (const name of ['runGate', 'makePlant', 'spawnSync', 'createServer', 'buildFixture']) {
    const declaration = declarationNamed(name), expression = declaration.initializer;
    need(expression && ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
      && ts.isPropertyAccessExpression(expression.left) && id(expression.left.expression, 'ports') && id(expression.left.name, name)
      && ts.isCallExpression(expression.right) && id(expression.right.expression, 'unavailable') && expression.right.arguments.length === 1 && ts.isStringLiteral(expression.right.arguments[0]) && expression.right.arguments[0].text === name, 'PORT_SOURCE', 'factory port must retain its direct source property/fallback');
    evaluator.define(bodyScope, declaration, portTokens[name]);
  }
  evaluator.define(bodyScope, spaSummary.declaration, portTokens.serveSpa);
  const concurrency = declarationNamed('groupConcurrency');
  need(ts.isCallExpression(concurrency.initializer) && id(concurrency.initializer.expression, 'gateTestGroupConcurrency') && concurrency.initializer.arguments.length === 2 && id(concurrency.initializer.arguments[0], 'cap') && ts.isNumericLiteral(concurrency.initializer.arguments[1]) && Number(concurrency.initializer.arguments[1].text) === 4, 'SCHEDULER_SOURCE', 'nominal group scheduler source changed');
  const helperImport = factorySource.statements.find(node => ts.isImportDeclaration(node) && node.moduleSpecifier.text === './gate-selftest-options.mjs');
  need(helperImport?.importClause?.namedBindings?.elements?.some(node => id(node.name, 'gateTestGroupConcurrency') && !node.propertyName), 'SCHEDULER_SOURCE', 'scheduler must be the coordinated actual import');
  evaluator.define(bodyScope, concurrency, 4);
  const cleanDeclaration = declarationNamed('clean'); evaluator.define(bodyScope, cleanDeclaration, evaluator.evaluate(cleanDeclaration.initializer, bodyScope));
  declarations.assertDescriptorRefs();
  for (const name of ['BRAND', 'QUICK', 'SURF', 'SHOWCASE', 'PLANTS', 'LEGIT']) {
    const declaration = declarationNamed(name), expected = evaluator.evaluate(declaration.initializer, bodyScope), actual = declarations.bindings[name];
    need(canonicalJSON(evaluator.encode(expected)) === canonicalJSON(evaluator.encode(actual)), 'CAPTURE_SOURCE', 'actual source-created capture differs: ' + name);
    evaluator.define(bodyScope, declaration, actual);
  }
  const defaultsDeclaration = runnerSource.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]).filter(node => id(node.name, 'DEFAULTS'));
  need(defaultsDeclaration.length === 1 && defaultsDeclaration[0].parent.parent.modifiers?.some(node => node.kind === ts.SyntaxKind.ExportKeyword), 'DEFAULTS_SOURCE', 'actual exported DEFAULTS required');
  const defaults = evaluator.evaluate(defaultsDeclaration[0].initializer, scopeFor(runnerSource));
  const run = runnerSource.statements.find(node => ts.isFunctionDeclaration(node) && id(node.name, 'runGate'));
  const merge = run?.body?.statements[0];
  need(merge && ts.isVariableStatement(merge) && merge.declarationList.declarations.length === 1, 'DEFAULTS_MERGE', 'actual runGate first merge required');
  const opt = merge.declarationList.declarations[0].initializer;
  need(ts.isObjectLiteralExpression(opt) && opt.properties.length === 2 && opt.properties.every(ts.isSpreadAssignment) && id(opt.properties[0].expression, 'DEFAULTS') && id(opt.properties[1].expression, run.parameters[0]?.name.text), 'DEFAULTS_MERGE', 'actual runner must preserve DEFAULTS then direct options spreading');
  const rows = [], groups = [], hooks = [], closures = []; let caseIndex = 0, groupIndex = 0, hookIndex = 0;
  const sourceDescriptor = node => { const raw = Buffer.from(node.getText()); return { bytes: raw.length, sha256: hash(raw) }; };
  const fnText = fn => Function.prototype.toString.call(fn);
  function retainClosure(name, declaration, value, group) {
    const entry = { kind: 'shared-lexical-source-binding', name, group, declaration: sourceDescriptor(declaration), role: evaluator.encode(value), consumers: [] };
    need(!closures.some(item => item.name === name), 'CLOSURE_BINDING', 'shared source binding names must be unambiguous'); closures.push(entry);
  }
  retainClosure('clean', cleanDeclaration, evaluator.lookup(bodyScope, 'clean'), null);
  function closureUses(callback, consumerId) {
    for (const closure of closures) {
      const uses = summaries.nodes(callback.body).filter(node => id(node, closure.name) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node));
      for (const reference of uses) {
        const actual = evaluator.lookup(scopeFor(reference), closure.name, reference);
        need(canonicalJSON(evaluator.encode(actual)) === canonicalJSON(closure.role), 'CLOSURE_BINDING', 'shared source reference must resolve to its exact declared role');
      }
      if (uses.length) closure.consumers.push({ id: consumerId, references: uses.length });
    }
  }
  function hookRelation(kind, callback, parent) {
    need(ts.isBlock(callback.body), 'HOOK_SOURCE', 'actual hook block required');
    if (kind === 'before') {
      const first = callback.body.statements[0], awaited = first && ts.isExpressionStatement(first) ? first.expression : null;
      need(awaited && ts.isAwaitExpression(awaited) && ts.isCallExpression(awaited.expression) && id(awaited.expression.expression, 'buildFixture') && awaited.expression.arguments.length === 1, 'HOOK_FIXTURE', 'before hook must await its actual fixture port');
      const call = awaited.expression;
      need(evaluator.lookup(scopeFor(call), 'buildFixture', call.expression) === portTokens.buildFixture, 'HOOK_FIXTURE', 'fixture call must use actual unaliased port');
      const argument = call.arguments[0], name = parent ? 'documentSite' : 'clean';
      need(id(argument, name) && evaluator.lookup(scopeFor(argument), name, argument) !== undefined, 'HOOK_FIXTURE', 'before hook fixture must be its original lexical directory');
    } else {
      need(callback.body.statements.length === 1 && ts.isForOfStatement(callback.body.statements[0]), 'HOOK_CLEANUP', 'plant after hook must retain joined server for-of');
      const loop = callback.body.statements[0];
      need(id(loop.expression, 'servers') && evaluator.lookup(scopeFor(loop.expression), 'servers', loop.expression) !== undefined && ts.isVariableDeclarationList(loop.initializer) && loop.initializer.flags & ts.NodeFlags.Const && loop.initializer.declarations.length === 1 && id(loop.initializer.declarations[0].name), 'HOOK_CLEANUP', 'cleanup loop must iterate that source server array');
      const variable = loop.initializer.declarations[0].name.text, expression = ts.isExpressionStatement(loop.statement) ? loop.statement.expression : null;
      need(expression && ts.isAwaitExpression(expression) && ts.isCallExpression(expression.expression) && ts.isPropertyAccessExpression(expression.expression.expression) && id(expression.expression.expression.expression, variable) && id(expression.expression.expression.name, 'close') && expression.expression.arguments.length === 0, 'HOOK_CLEANUP', 'cleanup loop must await each actual same-loop resource close');
    }
  }
  function checkRow(row, kind, name, options, callback, parent) {
    need(row && row.kind === kind && declarations.owns(row), 'INSTANCE_ROW', 'row must come from actual same declaration instance');
    if (name !== null) need(row.name === name, 'DECLARATION_NAME', 'actual declaration name differs from source');
    need(row.callback && fnText(row.callback) === callback.getText(), 'CALLBACK_SOURCE', 'actual original callback source differs from its declaration node');
    need(row.group === (parent?.actual ?? null) || kind === 'group' && row.parent === (parent?.actual ?? null), 'GROUP_SOURCE', 'actual group ownership differs from lexical source');
    need(canonicalJSON(evaluator.encode(row.options)) === canonicalJSON(evaluator.encode(options)), 'NODE_OPTIONS', 'actual Node options differ from source');
  }
  function nodeOptions(call, scope, group = false) {
    if (call.arguments.length === 2) return {};
    need(call.arguments.length === 3 && ts.isObjectLiteralExpression(call.arguments[1]), 'NODE_OPTIONS', 'source Node overload/options shape');
    if (group) {
      const expression = call.arguments[1];
      if (expression.properties.length === 1 && ts.isPropertyAssignment(expression.properties[0]) && id(expression.properties[0].name, 'concurrency')) {
        const value = expression.properties[0].initializer;
        if (ts.isCallExpression(value) && ts.isPropertyAccessExpression(value.expression) && id(value.expression.expression, 'Math') && id(value.expression.name, 'min')) {
          evaluator.assertUnboundGlobal(scope, 'Math', value.expression.expression);
          need(value.arguments.length === 2 && id(value.arguments[0], 'groupConcurrency') && ts.isNumericLiteral(value.arguments[1]) && Number(value.arguments[1].text) === 3, 'NODE_OPTIONS', 'only actual legitimate min(4,3) is supported');
          return { concurrency: Math.min(evaluator.evaluate(value.arguments[0], scope), 3) };
        }
      }
    }
    return evaluator.evaluate(call.arguments[1], scope);
  }
  function realOptions(nominal, isGroup) {
    if (!isGroup || !Object.hasOwn(nominal, 'concurrency')) return nominal;
    return { ...nominal, concurrency: Math.min(cap ?? nominal.concurrency, nominal.concurrency) };
  }
  const inspectInvocations = createInvocationAnalyzer({ ts, need, id, scopeFor, evaluator, summaries, makePlantSummary, portTokens, defaults, sourceDescriptor, cliParser });
  function registerCall(call, scope, parent, capture) {
    need(id(call.expression), 'REGISTRATION', 'registration call must be direct'); const kind = call.expression.text;
    if (kind === 'test') {
      const name = evaluator.evaluate(call.arguments[0], scope), callback = call.arguments.at(-1), nominalOptions = nodeOptions(call, scope);
      need(typeof name === 'string' && name.length <= 2048 && rows.length < 512, 'CASE_BOUND', 'case name/count bound');
      const actual = declarations.cases[caseIndex++]; checkRow(actual, 'case', name, nominalOptions, callback, parent);
      const groupNames = parent ? parent.names : [], stableId = 'g15-' + hash(canonicalJSON([...groupNames, name]));
      need(!rows.some(row => row.id === stableId), 'DUPLICATE_CASE', 'duplicate stable case identity');
      const invocations = inspectInvocations(callback, scope, capture).map((invocation, index) => ({ id: stableId + ':' + index, ordinal: index, ...invocation }));
      closureUses(callback, stableId);
      rows.push({ id: stableId, ordinal: rows.length, name, groups: parent ? [...parent.ids] : [], callback: sourceDescriptor(callback), node_options: evaluator.encode(nominalOptions), capture: capture ? evaluator.encode(capture.value) : { kind: 'undefined' }, invocations }); return;
    }
    if (kind === 'before' || kind === 'after') {
      need(call.arguments.length === 1 && ts.isArrowFunction(call.arguments[0]), 'HOOK_SOURCE', 'actual hook signature required');
      const callback = call.arguments[0], actual = declarations.hooks[hookIndex++]; checkRow(actual, kind, null, {}, callback, parent);
      const stableId = 'hook-' + hooks.length; hookRelation(kind, callback, parent); closureUses(callback, stableId);
      hooks.push({ id: stableId, kind, group: parent?.ids.at(-1) ?? null, callback: sourceDescriptor(callback) }); return;
    }
    need(kind === 'describe', 'REGISTRATION', 'unsupported registration callee');
    const name = evaluator.evaluate(call.arguments[0], scope), callback = call.arguments.at(-1), nominalOptions = nodeOptions(call, scope, true);
    const actual = declarations.groups[groupIndex++]; checkRow(actual, 'group', name, realOptions(nominalOptions, true), callback, parent);
    need(ts.isArrowFunction(callback) && callback.parameters.length === 0 && ts.isBlock(callback.body), 'GROUP_SOURCE', 'actual synchronous group declaration shape');
    const names = [...(parent?.names ?? []), name], stableId = 'group-' + hash(canonicalJSON(names)), ids = [...(parent?.ids ?? []), stableId];
    const group = { id: stableId, ordinal: groups.length, name, parent: parent?.ids.at(-1) ?? null, callback: sourceDescriptor(callback), nominal_node_options: evaluator.encode(nominalOptions) }; groups.push(group);
    walk(callback.body.statements, scopeFor(callback.body), { names, ids, actual }, null);
  }
  function walk(statements, scope, parent, capture) {
    for (const statement of statements) {
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          need(id(declaration.name) && statement.declarationList.flags & ts.NodeFlags.Const, 'GROUP_BINDING', 'declaration-only group bindings must be const identifiers');
          // Factory-wide bindings were already joined to their actual captures.
          if (scope === bodyScope) continue;
          const value = evaluator.evaluate(declaration.initializer, scope); evaluator.define(scope, declaration, value);
          need(['documentSite', 'servers'].includes(declaration.name.text), 'GROUP_BINDING', 'only reviewed shared declaration bindings are supported');
          summaries.unmodifiedBinding(declaration.parent.parent.parent.parent, declaration.name.text, declaration);
          retainClosure(declaration.name.text, declaration, value, parent?.ids.at(-1) ?? null);
        }
      } else if (ts.isFunctionDeclaration(statement)) {
        need(scope === bodyScope && statement === spaSummary.declaration, 'GROUP_DECLARATION', 'unsupported declaration helper');
      } else if (ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression) && id(statement.expression.expression) && ['test', 'describe', 'before', 'after'].includes(statement.expression.expression.text)) registerCall(statement.expression, scope, parent, capture);
      else if (ts.isForOfStatement(statement)) {
        need(!statement.awaitModifier && ts.isVariableDeclarationList(statement.initializer) && statement.initializer.flags & ts.NodeFlags.Const && statement.initializer.declarations.length === 1, 'LOOP_SOURCE', 'only actual const for-of declarations are supported');
        const declaration = statement.initializer.declarations[0], loopScope = scopeFor(statement);
        const value = evaluator.evaluate(statement.expression, loopScope);
        need(Array.isArray(value) && value.length <= 512, 'LOOP_SOURCE', 'for-of requires complete bounded source array');
        for (let ordinal = 0; ordinal < value.length; ordinal++) {
          // Each iteration is a distinct actual lexical environment. A new evaluator
          // scope is required rather than changing a previously bound p value.
          const iteration = evaluator.createScope(statement, scope); scopes.set(statement, iteration);
          for (const child of summaries.nodes(statement.statement)) if (scopeKinds.has(child.kind)) scopes.delete(child);
          let nextCapture;
          if (id(declaration.name, 'p') && id(statement.expression) && ['PLANTS', 'LEGIT'].includes(statement.expression.text)) {
            const field = statement.expression.text === 'PLANTS' ? 'plants' : 'legitimate', actual = declarations.capturedDescriptors[field][ordinal];
            need(actual === value[ordinal], 'ITERATION_REFERENCE', 'actual for-of ordinal must join same source-created object');
            evaluator.define(iteration, declaration, actual, ['opts', 'server']); nextCapture = { kind: field === 'plants' ? 'plant' : 'legitimate', actual, value: actual };
          } else {
            need(ts.isArrayBindingPattern(declaration.name) && declaration.name.elements.length === 2 && declaration.name.elements.every(ts.isBindingElement) && id(declaration.name.elements[0].name, 'id') && id(declaration.name.elements[1].name, 'css') && Array.isArray(value[ordinal]) && value[ordinal].length === 2 && value[ordinal].every(item => typeof item === 'string'), 'DOCUMENT_ITERATION', 'document case requires actual literal id/css pair');
            for (let index = 0; index < 2; index++) evaluator.define(iteration, declaration.name.elements[index], value[ordinal][index]);
            nextCapture = { kind: 'document', value: { id: value[ordinal][0], css: value[ordinal][1] } };
          }
          if (ts.isBlock(statement.statement)) { const blockScope = evaluator.createScope(statement.statement, iteration); scopes.set(statement.statement, blockScope); walk(statement.statement.statements, blockScope, parent, nextCapture); }
          else walk([statement.statement], iteration, parent, nextCapture);
        }
        scopes.set(statement, loopScope);
      } else fail('GROUP_STATEMENT', 'unsupported declaration statement: ' + ts.SyntaxKind[statement.kind]);
    }
  }
  const statements = factory.body.statements, start = statements.findIndex(statement => ts.isVariableStatement(statement) && statement.declarationList.declarations.some(declaration => id(declaration.name, 'BRAND')));
  const end = statements.findLastIndex(statement => ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression) && id(statement.expression.expression, 'test'));
  need(start >= 0 && end > start, 'DECLARATION_REGION', 'complete original declaration region required');
  walk(statements.slice(start, end + 1), bodyScope, null, null);
  need(caseIndex === declarations.cases.length && groupIndex === declarations.groups.length && hookIndex === declarations.hooks.length, 'DECLARATION_COVERAGE', 'all actual declarations/groups/hooks must be joined exactly');
  const actualDefaults = evaluator.encode(defaults), stats = session.finish();
  return { scope: 'Actual source catalog; authenticated image and execution attestation remain separate', schema: 'caos-g15-catalog/v1', cases: rows, groups, hooks, closures, defaults: actualDefaults, reader: reader.profile, source_files: [...sourceFiles].map(([path, file]) => ({ path, bytes: file.raw.length, sha256: hash(file.raw) })), stats };
}

return Object.freeze({ deriveGateSelftestCatalog });
})();
const CATALOG_INSTANCES = new WeakMap();
const { deriveGateSelftestCatalog: deriveCatalogFromActualSource } = kernel5;

/** A catalog object is owned by the exact factory that generated it. */
export function deriveGateSelftestCatalog(options) {
  const original = inspectGateSelftestDeclarations(options.declarations);
  const catalog = deriveCatalogFromActualSource(options);
  CATALOG_INSTANCES.set(catalog, Object.freeze({ instance: original.instance, fingerprint: sha256(canonicalJSON(catalog)) }));
  return catalog;
}

/** Complete whole-map SOURCE selection only. No execution qualification. */
export function selectGateSelftestCases({ catalog, declarations, assignment, expectedJoins, index }) {
  // Lookup precedes every catalog property read, including Proxy/getter traps.
  const owned = CATALOG_INSTANCES.get(catalog);
  if (!owned) throw Object.assign(new Error('Gate catalog: foreign catalog instance'), { code: 'ERR_GATE_CATALOG', reason: 'FOREIGN_CATALOG' });
  const original = inspectGateSelftestDeclarations(declarations);
  if (owned.instance !== original.instance) throw Object.assign(new Error('Gate catalog: foreign declaration instance'), { code: 'ERR_GATE_CATALOG', reason: 'FOREIGN_INSTANCE' });
  const actualDigest = sha256(canonicalJSON(catalog));
  if (actualDigest !== owned.fingerprint) throw Object.assign(new Error('Gate catalog: source metadata changed'), { code: 'ERR_GATE_CATALOG', reason: 'CATALOG_DRIFT' });
  if (Object.is(index, -0)) throw new GateSelectionError('SHARD_INDEX', 'negative zero is not a canonical shard index');
  const selection = validateGateAssignment(assignment, expectedJoins, catalog.cases.map(row => row.id), index);
  if (expectedJoins.catalog_sha256 !== actualDigest) throw new GateSelectionError('IDENTITY', 'assignment must bind the actual regenerated catalog');
  original.assertDescriptorRefs();
  const byId = new Map(catalog.cases.map((row, ordinal) => [row.id, { descriptor: row, row: original.cases[ordinal] }]));
  const rows = selection.selectedIds.map(id => {
    const selected = byId.get(id);
    if (!selected || !original.owns(selected.row) || selected.row.name !== selected.descriptor.name || sha256(Function.prototype.toString.call(selected.row.callback)) !== selected.descriptor.callback.sha256) throw Object.assign(new Error('Gate catalog: original row/callback join changed'), { code: 'ERR_GATE_CATALOG', reason: 'INSTANCE_ROW' });
    return selected.row;
  });
  return Object.freeze({ ...selection, rows: Object.freeze(rows), qualification: false });
}
