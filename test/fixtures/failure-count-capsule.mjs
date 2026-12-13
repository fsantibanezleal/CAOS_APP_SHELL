// Test-only frozen acceptance capsule, bound to the real release runner in source evidence.
export function evaluateBrowserCountControl(text, complete) {
const config={phase:"browser"};
const observation={natural_capture_complete_before_forced_close:complete};
const stdout=Buffer.from(text,"utf8"),stderr=Buffer.alloc(0);
const COUNTS={browser:344};
const counts={};
if(observation.natural_capture_complete_before_forced_close&&config.phase!=='pack'){
  const text=stdout.toString('utf8')+'\n'+stderr.toString('utf8');
  for(const key of ['tests','pass','fail','cancelled','skipped','todo']){
    const found=[...text.matchAll(new RegExp('^(?:ℹ|#)?\\s*'+key+'\\s+(\\d+)\\s*$','gm'))];
    if(found.length===1)counts[key]=Number(found[0][1]);
  }
}
const countPass=config.phase==='pack'||(counts.tests===COUNTS[config.phase]&&counts.pass===COUNTS[config.phase]
  &&['fail','cancelled','skipped','todo'].every(key=>counts[key]===0));
return {counts,countPass};
}
