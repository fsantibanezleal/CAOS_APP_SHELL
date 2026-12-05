import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router';
import {StoryFrame,type StoryStep} from '../src/workbench/StoryFrame';

const steps:StoryStep[]=[1,2,3].map(number=>({id:`s${number}`,number,verb:'Inspect',headline:`${number} observed rows`,summary:'Recorded evidence',href:`/story/s${number}`,accent:1,stage:createElement('svg'),panel:createElement('button',null,'Panel action')}));
test('story disclosure is explicit and the docked default is unchanged',()=>{
 const render=(panelLayout?:'docked'|'disclosure')=>renderToStaticMarkup(createElement(MemoryRouter,null,createElement(StoryFrame,{steps,activeId:'s1',onStepChange:()=>undefined,panelLayout})));
 const docked=render();assert.doesNotMatch(docked,/data-story-panel-toggle/);assert.doesNotMatch(docked,/hidden=""/);assert.match(docked,/Panel action/);
 const disclosed=render('disclosure');assert.match(disclosed,/data-story-panel-layout="disclosure"/);assert.match(disclosed,/data-story-panel-toggle=""/);assert.match(disclosed,/aria-expanded="false"/);assert.match(disclosed,/hidden=""/);assert.match(disclosed,/Panel action/);
});
test('story disclosure defaults and caller labels are bilingual',()=>{
 const render=(labels?:Parameters<typeof StoryFrame>[0]['labels'])=>renderToStaticMarkup(createElement(MemoryRouter,null,createElement(StoryFrame,{steps,activeId:'s1',onStepChange:()=>undefined,panelLayout:'disclosure',labels})));
 assert.match(render(),/Show evidence/);assert.match(render({openPanel:{en:'Inspect receipts',es:'Inspeccionar registros'}}),/Inspect receipts/);
});
