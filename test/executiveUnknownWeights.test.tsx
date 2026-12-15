/** @jsxRuntime classic */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ExecutiveViewBody } from '../src/content/ExecutiveView.tsx';
import { EXECUTIVE_SCHEMA_VERSION, executiveTextFields, validateExecutive } from '../src/content/executive.ts';
import { EXEC_SCHEMA_VERSION, execMinWords, execSentenceLimit } from '../gate/areas.mjs';
import schema from '../src/content/executive.schema.json' with { type: 'json' };

const fixture = JSON.parse(readFileSync(new URL('./gate-fixture/executive/executive.json', import.meta.url), 'utf8'));
const clone = () => JSON.parse(JSON.stringify(fixture));
const note = {
  en: 'Published evidence does not quantify the relative contributions of these causes.',
  es: 'La evidencia publicada no cuantifica las contribuciones relativas de estas causas.',
};
const unknown = () => {
  const data = clone();
  data.pain.causes.forEach((cause: any) => { cause.weight = null; cause.weight_note = { ...note }; });
  return data;
};

test('unknownCauseWeights', () => {
  assert.deepEqual(validateExecutive(unknown()), []);
  const missing = unknown();
  delete missing.pain.causes[0].weight_note;
  assert.ok(validateExecutive(missing).some((problem) => problem.path === 'pain.causes[0].weight_note'));
  const untranslated = unknown();
  delete untranslated.pain.causes[0].weight_note.es;
  assert.ok(validateExecutive(untranslated).some((problem) => problem.path.endsWith('weight_note.es')));
  const short = unknown();
  short.pain.causes[0].weight_note.en = 'No evidence.';
  assert.ok(validateExecutive(short).some((problem) => problem.path === 'pain.causes[0].weight_note.en'));
  short.pain.causes[0].weight_note.en = '   ';
  assert.ok(validateExecutive(short).some((problem) => problem.path === 'pain.causes[0].weight_note.en'));
  const tooLong = unknown();
  tooLong.pain.causes[0].weight_note.en = Array.from({ length: 31 }, () => 'evidence').join(' ') + '.';
  assert.ok(validateExecutive(tooLong).some((problem) => problem.path === 'pain.causes[0].weight_note.en'));
});

test('executiveSchemaVersionsAgree', () => {
  assert.equal(EXECUTIVE_SCHEMA_VERSION, '2.1.0');
  assert.equal(EXEC_SCHEMA_VERSION, EXECUTIVE_SCHEMA_VERSION);
  assert.equal(schema.title, `CAOS executive view data, version ${EXECUTIVE_SCHEMA_VERSION}`);
});

test('cause note writing rules agree between the semantic validator and measured gate', () => {
  for (const field of executiveTextFields(unknown())) {
    assert.equal(execSentenceLimit(field.path), field.sentences, field.path);
    assert.equal(execMinWords(field.path), field.minWords, field.path);
  }
  assert.equal(execMinWords('pain.causes[0].weight_note'), 8);
  assert.equal(execSentenceLimit('pain.causes[0].weight_note'), 1);
});

test('mixedCauseWeights', () => {
  const data = unknown();
  data.pain.causes[0].weight = 40;
  data.pain.causes[1].weight = 30;
  assert.deepEqual(validateExecutive(data), []);
  data.pain.causes[0].weight = 80;
  assert.ok(validateExecutive(data).some((problem) => problem.path === 'pain.causes'));
  for (const invalid of [0, -1, 101, 1.5, 'unknown', undefined]) {
    const bad = unknown();
    bad.pain.causes[0].weight = invalid;
    assert.ok(validateExecutive(bad).some((problem) => problem.path === 'pain.causes[0].weight'), String(invalid));
  }
  assert.deepEqual(validateExecutive(fixture), []);
});

test('unknownCauseMarkup', () => {
  for (const lang of ['en', 'es'] as const) {
    const html = renderToStaticMarkup(<ExecutiveViewBody data={unknown()} lang={lang} open={1} />);
    assert.equal((html.match(/data-exec-weight="unquantified"/g) ?? []).length, 3);
    assert.equal((html.match(/class="caos-exec-bar"/g) ?? []).length, 0);
    assert.ok(html.includes(lang === 'en' ? 'Not quantified' : 'Sin cuantificar'));
    assert.ok(html.includes(note[lang]));
    assert.doesNotMatch(html, /null%|NaN%|undefined%/);
    const mixed = unknown();
    mixed.pain.causes[0].weight = 35;
    const mixedHtml = renderToStaticMarkup(<ExecutiveViewBody data={mixed} lang={lang} open={1} />);
    assert.equal((mixedHtml.match(/class="caos-exec-bar"/g) ?? []).length, 1);
    assert.match(mixedHtml, /35%/);
    assert.ok(mixedHtml.includes('data-exec-field="pain.causes[0].weight_note"'));
    assert.equal(mixedHtml.split(note[lang]).length - 1, 3, 'notes render for numeric and unknown rows');
    assert.equal((mixedHtml.match(/data-exec-weight="unquantified"/g) ?? []).length, 2);
  }
});
