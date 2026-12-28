import assert from 'node:assert/strict';
import { test } from 'node:test';
import { storyDisclosureFailures } from '../gate/run.mjs';

test('SHG-122 rejects missing controls, concealed evidence and small drawings', () => {
  const facts = { panelLayout: 'disclosure', viewport: { width: 1280, height: 800 },
    panelId: 'evidence', panelHidden: true, panelVisible: false,
    panelToggle: { count: 1, tag: 'BUTTON', visible: true, disabled: false, name: 'Show evidence', controls: 'evidence', expanded: 'false' },
    drawing: { width: 1200, height: 700 } };
  assert.deepEqual(storyDisclosureFailures(facts), []);
  for (const change of [
    { panelToggle: null }, { panelHidden: false }, { panelVisible: true },
    { drawing: { width: 900, height: 700 } },
  ]) assert.ok(storyDisclosureFailures({ ...facts, ...change }).length);
  assert.ok(storyDisclosureFailures({ ...facts, viewport: { width: 390, height: 844 }, panelVisible: false }).length);
  assert.deepEqual(storyDisclosureFailures({ ...facts, panelLayout: 'docked' }), []);
});
