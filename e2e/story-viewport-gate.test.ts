import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startHarness} from './harness.ts';
import {installLib} from '../gate/inpage.mjs';
import {storyDisclosureFailures,setStoryEvidenceOpen} from '../gate/run.mjs';

test('G21 facts distinguish actual drawing and validate real disclosure controls',async()=>{
 const h=await startHarness(`import React from 'react';import {createRoot} from 'react-dom/client';import {MemoryRouter} from 'react-router';import {StoryFrame} from './src/workbench/StoryFrame';const steps=[1,2,3].map(number=>({id:'s'+number,number,verb:'Inspect',headline:number+' actual observations',summary:'Recorded evidence',href:'/story/s'+number,accent:1,stage:<svg data-subject="" style={{width:'100%',height:'100%'}}><rect width="100%" height="100%" fill="var(--color-surface-2)"/></svg>,panel:<button>Real evidence</button>}));createRoot(document.getElementById('root')).render(<div style={{height:'100dvh',padding:'8px',boxSizing:'border-box'}}><MemoryRouter><StoryFrame panelLayout="disclosure" steps={steps} activeId="s1" onStepChange={()=>undefined}/></MemoryRouter></div>);`);
 try{const page=await h.browser.newPage({viewport:{width:1280,height:800}});await page.addInitScript(installLib);await page.goto(h.address);await page.locator('[data-subject]').waitFor();await page.waitForTimeout(380);const facts=()=>page.evaluate(()=>(window as any).__caosGate.showcaseFacts());assert.deepEqual(storyDisclosureFailures(await facts()),[]);
  await setStoryEvidenceOpen(page,true);assert.equal(await page.locator('[data-stage-panel]').isVisible(),true);await setStoryEvidenceOpen(page,false);assert.equal(await page.locator('[data-stage-panel]').isVisible(),false);
  // A bigger host and a full-size callout overlay cannot rescue a small actual subject drawing.
  await page.locator('[data-subject]').evaluate(el=>{(el as SVGElement).style.width='40%';(el as SVGElement).style.height='40%';const layer=document.createElement('div');layer.className='caos-callout-layer';layer.innerHTML='<svg width="100%" height="100%"></svg>';el.parentElement!.appendChild(layer);});assert.ok(storyDisclosureFailures(await facts()).some((p:string)=>/actual drawing.*floor 80%/.test(p)));await page.locator('[data-subject]').evaluate(el=>{(el as SVGElement).style.width='100%';(el as SVGElement).style.height='100%';});
  await page.locator('[data-subject]').evaluate(el=>el.setAttribute('viewBox','0 0 100 1000'));assert.ok(storyDisclosureFailures(await facts()).some((p:string)=>/actual drawing.*floor 80%/.test(p)),'letterboxed SVG content cannot claim its larger outer box');await page.locator('[data-subject]').evaluate(el=>el.removeAttribute('viewBox'));
  await page.locator('[data-story-panel-toggle]').evaluate(el=>el.setAttribute('aria-controls','wrong-panel'));assert.ok(storyDisclosureFailures(await facts()).some((p:string)=>/controls its evidence panel/.test(p)));await assert.rejects(()=>setStoryEvidenceOpen(page,true),/controls its evidence panel/);
  await page.reload();await page.locator('[data-story-panel-toggle]').waitFor();await page.locator('[data-story-panel-toggle]').evaluate(el=>el.replaceWith(el.cloneNode(true)));await assert.rejects(()=>setStoryEvidenceOpen(page,true),/did not open/);
  await page.reload();await page.locator('[data-story-panel-toggle]').waitFor();await page.locator('[data-stage-panel]').evaluate(el=>{(el as HTMLElement).hidden=false;(el as HTMLElement).style.opacity='0';});assert.ok(storyDisclosureFailures(await facts()).some((p:string)=>/natively hidden/.test(p)));
  assert.deepEqual(storyDisclosureFailures({panelLayout:'docked'}),[],'legacy docked geometry keeps its existing check');await page.close();
 }finally{await h.close();}
});
