import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { sourceTextProblems, validateExecutive } from '../src/content/executive.ts';
import { execSourceTextProblems } from '../gate/areas.mjs';

const fixture = JSON.parse(readFileSync(new URL('./gate-fixture/executive/executive.json', import.meta.url), 'utf8'));
const filenames = [
  'README.md', 'benchmark.csv', 'data.json', 'experiment.ipynb', 'method.tex',
  'CITATION.cff', 'worker.py', 'index.tsx', 'reference.html', 'figure.svg',
  'docs/métricas.yaml', 'C:\\reports\\clustering.xlsx', ' ./source/solver.rs ',
  'annual report.csv', 'C:\\Research Data\\run.ipynb', 'docs/source notes/reference data.json',
];
const publications = [
  'Robust Correlation Clustering', 'Data-aware clustering, version 3.4',
  'Node.js documentation', 'Agrupamiento con información parcial',
  'https://example.org/paper.pdf', 'https://example.org/reference.html',
  'https://example.org/README.md', 'See https://example.org/paper.pdf',
];

test('filename-only source citations fail in both languages and fields', () => {
  assert.deepEqual(validateExecutive(fixture), []);
  for (const filename of filenames) {
    for (const language of ['en', 'es']) {
      for (const field of ['title', 'note']) {
        const planted = structuredClone(fixture);
        planted.sources[0][field][language] = filename;
        const path = `sources[0].${field}.${language}`;
        assert.ok(validateExecutive(planted).some((p) => p.path === path && /file name/.test(p.message)), path + ': ' + filename);
      }
    }
  }
});

test('publication titles versions and direct HTTPS resources retain acceptance', () => {
  for (const publication of publications) {
    assert.deepEqual(sourceTextProblems(publication), [], publication);
    for (const language of ['en', 'es']) {
      const data = structuredClone(fixture);
      data.sources[0].title[language] = publication;
      assert.deepEqual(validateExecutive(data), [], publication + ': ' + language);
    }
  }
  assert.ok(sourceTextProblems('file 7').length);
  assert.ok(sourceTextProblems('informe.pdf').length);
  assert.ok(sourceTextProblems('Published on 3 August 2026').length);
});

test('filename checks agree with the rendered-note guard', () => {
  for (const text of [...filenames, ...publications, 'archivo 7', 'a.pdf']) {
    assert.deepEqual(execSourceTextProblems(text, 1), sourceTextProblems(text, 1), text);
  }
});
