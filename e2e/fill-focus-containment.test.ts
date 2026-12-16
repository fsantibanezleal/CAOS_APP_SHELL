import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFile, writeFile } from 'node:fs/promises';
import { startHarness, type Harness } from './harness';

let h: Harness;
const rows: unknown[] = [];
before(async () => {
  const css=(await readFile(new URL('../styles.css',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
  const mobileFigureRule='  .caos-plot.fill { flex: none; }\n';
  assert.equal(css.split(mobileFigureRule).length,2,'One new mobile figure rule gives the matched boundary control');
  h = await startHarness(`
    import {useState} from 'react';
    import {createRoot} from 'react-dom/client';
    import {CaseWorkbench,PlotCard,Stage,Knob,useLangStore,useThemeStore} from './src/index';
    const q=new URLSearchParams(location.search),lang=q.get('lang')||'en';
    if(q.has('baseline'))await new Promise(resolve=>{const old=document.querySelector('link[href=\"/styles.css\"]'),link=document.createElement('link');link.rel='stylesheet';link.href='/without-mobile-figure-rule.css';link.onload=()=>{old.remove();resolve()};document.head.append(link)});
    useLangStore.getState().setLang(lang);useThemeStore.getState().setTheme(q.get('theme')||'light');
    function Drawing(){return <Stage label={{en:'Measured response',es:'Respuesta medida'}}>{({width,height})=><svg data-response="" role="img" aria-label="Measured response" width={width} height={height} viewBox={\`0 0 \${width} \${height}\`}><rect width={width} height={height} fill="var(--color-surface-2)"/><path d={\`M 10 \${height-10} L \${width/2} \${height/2} L \${width-10} 10\`} stroke="var(--color-accent)" strokeWidth="4" fill="none"/></svg>}</Stage>}
    function App(){const [value,setValue]=useState(2);const fill=!q.has('flow');return <div style={{height:'100vh',display:'flex',flexDirection:'column'}}><CaseWorkbench caseId="one" cases={{cases:[{id:'one',name:lang==='es'?'Caso de respuesta':'Response case'}],selectedId:'one',onSelect:()=>{},layout:'select'}} controls={{value}} focus rail={<>{[1,2,3].map(i=><Knob key={i} id={'value-'+i} label={{en:'Response parameter '+i,es:'Parámetro de respuesta '+i}} value={value} min={1} max={5} onChange={setValue}/>)}</>} groups={[{id:'model',label:{en:'Model',es:'Modelo'},content:<PlotCard fill={fill} title={{en:'Response by the current selected case and operating parameter',es:'Respuesta según el caso seleccionado y el parámetro operativo actual'}} lane="live" provenance="synthetic" note={q.has('note')?{en:'The full operating assumptions and source note must remain inside this card and be reachable below its complete drawing.',es:'Los supuestos operativos completos y la nota de origen deben permanecer dentro de esta tarjeta y ser accesibles debajo del dibujo completo.'}:undefined}>{fill?<Drawing/>:<div style={{height:320}}><Drawing/></div>}</PlotCard>}]} context={{content:<p>Context</p>}}/></div>}
    createRoot(document.getElementById('root')).render(<App/>);
  `, {'/without-mobile-figure-rule.css':{type:'text/css',body:css.replace(mobileFigureRule,'')}});
});
after(async () => {
  await h?.close();
  if(process.env.CAOS_FIXTURE_REPORT)await writeFile(process.env.CAOS_FIXTURE_REPORT,JSON.stringify({rows},null,2)+'\n');
});

test('SHW-075 mobile Focus filling cards contain their body and note while preserving the drawing and native parent scroll', async () => {
  for(const [width,height]of [[390,844],[768,1024],[900,1024],[901,1024]])for(const lang of ['en','es'])for(const theme of ['light','dark'])for(const wide of [false,true])for(const note of [false,true]){
    const page=await h.browser.newPage({viewport:{width,height}});
    try{
      await page.goto(h.address+'/?focus=1&lang='+lang+'&theme='+theme+(note?'&note=1':''));
      await page.locator('.caos-focus-shell svg[data-response]').waitFor();
      if(wide)await page.addStyleTag({content:':root,:root[data-theme]{--font-sans:Verdana,"DejaVu Sans",sans-serif!important}'});
      await page.waitForTimeout(80);
      type Box = { x:number; y:number; right:number; bottom:number; width:number; height:number };
      const g=await page.evaluate<{card:Box;body:Box;drawing:Box;head_inside:boolean;body_inside:boolean;note_inside:boolean;needs_scroll:boolean;scroll_owner:boolean;scroll_range:number}>(String.raw`(()=>{
        const card=document.querySelector('.caos-focus-shell .caos-plot'),body=card.querySelector(':scope > .caos-plot-body'),head=card.querySelector(':scope > .caos-plot-head'),note=card.querySelector(':scope > .caos-plot-note'),svg=body.querySelector('svg');
        const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height}};
        const c=r(card),inside=e=>{const b=r(e);return b.x>=c.x-.75&&b.right<=c.right+.75&&b.y>=c.y-.75&&b.bottom<=c.bottom+.75};
        let owner=card.parentElement;while(owner&&(!/(auto|scroll)/.test(getComputedStyle(owner).overflowY)||owner.scrollHeight<=owner.clientHeight+1))owner=owner.parentElement;
        if(owner)owner.setAttribute('data-test-scroll-owner','');
        const panel=card.closest('.tabpanel');
        return {card:c,body:r(body),drawing:r(svg),head_inside:inside(head),body_inside:inside(body),note_inside:!note||inside(note),needs_scroll:!!panel&&c.height>panel.clientHeight+1,scroll_owner:!!owner,scroll_range:owner?owner.scrollHeight-owner.clientHeight:0};
      })()`);
      rows.push({width,height,lang,theme,wide,note,...g});
      assert(g.head_inside&&g.body_inside&&g.note_inside,JSON.stringify({width,lang,theme,wide,note,...g}));
      assert(g.drawing.height>=(width<=900?260:140)&&g.drawing.width>=140,'The actual SVG keeps the mobile drawing floor, not an empty outer box');
      if(g.needs_scroll){
        assert(g.scroll_owner&&g.scroll_range>0,'Tall figure requires a real scrolling ancestor');
        const owner=page.locator('[data-test-scroll-owner]');
        const box=await owner.boundingBox();assert(box);
        const before=await owner.evaluate(e=>e.scrollTop);
        await page.mouse.move(Math.min(width-3,box.x+box.width-3),Math.min(height-3,Math.max(3,box.y+box.height/2)));
        await page.mouse.wheel(0,180);await page.waitForTimeout(60);
        assert((await owner.evaluate(e=>e.scrollTop))>before,'Native wheel reaches the actual card tail');
      }
      const tail=note?page.locator('.caos-focus-shell .caos-plot-note'):page.locator('.caos-focus-shell .caos-plot-body');
      await tail.scrollIntoViewIfNeeded();
      if(note)assert(await tail.evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.y>=0&&r.bottom<=innerHeight&&!!h&&(h===e||e.contains(h))}),'Whole note is visible and hit-testable');
      await page.keyboard.press('Escape');assert.equal(await page.locator('.caos-focus-shell').count(),0);
    }finally{await page.close();}
  }
});

test('SHW-075 normal filling and natural-flow cards retain their drawing and contained chrome', async()=>{
  for(const flow of [false,true])for(const width of [390,768,900,901,1280]){
    const page=await h.browser.newPage({viewport:{width,height:844}});
    try{
      await page.goto(h.address+'/?note=1'+(flow?'&flow=1':''));await page.locator('svg[data-response]').waitFor();await page.waitForTimeout(70);
      const g=await page.evaluate(()=>{const c=document.querySelector('.caos-plot')!,r=c.getBoundingClientRect(),b=c.querySelector('.caos-plot-body')!.getBoundingClientRect(),n=c.querySelector('.caos-plot-note')!.getBoundingClientRect(),svg=c.querySelector('svg')!.getBoundingClientRect();return {height:r.height,body:b.height,drawing:svg.height,contained:b.bottom<=r.bottom+.75&&n.bottom<=r.bottom+.75}});
      rows.push({flow,width,normal:true,...g});assert(g.contained&&g.drawing>=(width<=900?260:width>=1280?140:1),JSON.stringify(g));
      if(width===901&&!flow){
        const baseline=await h.browser.newPage({viewport:{width,height:844}});
        try{
          await baseline.goto(h.address+'/?note=1&baseline=1');await baseline.locator('svg[data-response]').waitFor();await baseline.waitForTimeout(70);
          const prior=await baseline.evaluate(()=>{const c=document.querySelector('.caos-plot')!,r=c.getBoundingClientRect(),b=c.querySelector('.caos-plot-body')!.getBoundingClientRect(),n=c.querySelector('.caos-plot-note')!.getBoundingClientRect(),svg=c.querySelector('svg')!.getBoundingClientRect();return {height:r.height,body:b.height,drawing:svg.height,contained:b.bottom<=r.bottom+.75&&n.bottom<=r.bottom+.75}});
          assert.deepEqual(g,prior,'At 901 px only containment/nonzero/no-regression is established, not a new floor');
        }finally{await baseline.close();}
      }
    }finally{await page.close();}
  }
});
