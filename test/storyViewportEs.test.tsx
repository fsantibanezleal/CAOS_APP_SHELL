import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router';
// Each test file has a fresh module context. Set the stored language before importing the language store.
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=> 'es',setItem:()=>undefined}});
const {StoryFrame}=await import('../src/workbench/StoryFrame');
test('Spanish story disclosure exposes localized defaults and caller labels',()=>{
 const steps=[1,2,3].map(number=>({id:`s${number}`,number,verb:'Inspeccionar',headline:`${number} filas observadas`,summary:'Evidencia registrada',href:`/story/s${number}`,accent:1 as const,stage:createElement('svg'),panel:createElement('p',null,'Evidencia')}));
 const render=(custom=false)=>renderToStaticMarkup(createElement(MemoryRouter,null,createElement(StoryFrame,{steps,activeId:'s1',onStepChange:()=>undefined,panelLayout:'disclosure',...(custom?{labels:{openPanel:{en:'Inspect receipts',es:'Inspeccionar registros'}}}:{})})));
 assert.match(render(),/Mostrar evidencia/);assert.match(render(),/Cerrar evidencia/);assert.match(render(),/Evidencia registrada/);assert.match(render(true),/Inspeccionar registros/);
});
