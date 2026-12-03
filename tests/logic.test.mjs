import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS,AXES,FIELD_AXES} from '../wwwroot/constants.js';
import {centerTarget,geometry,eccentricity,measureRefresh,slots} from '../wwwroot/logic.js';
import {validateConfig} from '../wwwroot/storage.js';
test('rendered angles, fit distances and strict warning boundary',()=>{
 for(const [pixels,actual,limit,fit,clamped] of [[[1920,1080],14.734160066481744,14.734160066481744,49.07318915990665,true],[[2880,1920],15,15.922479342367948,53.23429277252421,false]]){
  const e=eccentricity(DEFAULTS,geometry(DEFAULTS,pixels));assert.equal(e.clamped,clamped);
  for(const [a,b] of [[e.actual_deg,actual],[e.render_limit_deg,limit],[e.fit_distance_cm,fit]])assert.ok(Math.abs(a-b)<1e-12);
 }
 const size=[1920,1080],limit=eccentricity(DEFAULTS,geometry(DEFAULTS,size)).render_limit_deg;
 for(const [offset,clamped] of [[.0049,false],[.005,false],[.0051,true]]){
  const c={...DEFAULTS,targetVisualAngleDeg:limit+offset};assert.equal(eccentricity(c,geometry(c,size)).clamped,clamped);
 }
});
test('refresh samples discard warmup and snap in candidate order',()=>{
 assert.deepEqual(measureRefresh([...Array(10).fill(19),...Array(50).fill(8.33)],10),[8.33,120]);
 assert.deepEqual(measureRefresh([0,200]),[16.67,60]);
});
test('three rings and center answers',()=>{
 for(const ring of [0,1,2]){
  assert.deepEqual(slots.filter(s=>s.ring===ring&&AXES.includes(s.axis)).map(s=>s.angleDeg),AXES.map(a=>-90+45*a));
  assert.deepEqual(slots.filter(s=>s.ring===ring&&FIELD_AXES['右上'].includes(s.axis)).map(s=>s.axis),[0,1,2]);
 }
 for(const pick of [a=>a[0],a=>a.at(-1)]){
  const [a,vs]=centerTarget('same_different',pick);assert.equal(vs[0]===vs[1],a==='same');
  const [ans,v]=centerTarget('present_absent',pick);assert.equal(v.length,Number(ans==='present'));
 }
});
test('legacy training migrates independently and only known typed settings survive',()=>{
 const cfg=validateConfig({selectedSubtest:3,selectedMode:'training',subjectId:'unpersisted',screenWidthCm:null,selectedAxes:[true,5,5,12],
 trainingSettings:{1:{blocks:true,warmup:0},2:{ring:0,blocks:9,intensity:7}}});
 assert.equal(cfg.trainingSubtest,3);assert.equal(cfg.selectedMode,'formal');assert.equal(cfg.screenWidthCm,53.1);
 assert.deepEqual(cfg.selectedAxes,[5,5]);assert.deepEqual(cfg.trainingSettings[1],DEFAULTS.trainingSettings[1]);
 assert.deepEqual(cfg.trainingSettings[2],{...DEFAULTS.trainingSettings[2],ring:0,blocks:9});
 assert.ok(!('subjectId'in cfg));assert.deepEqual(validateConfig(cfg),cfg);
 for(const invalid of [true,false,'2',0,4,null])assert.equal(validateConfig({selectedMode:'training',selectedSubtest:3,trainingSubtest:invalid}).trainingSubtest,1);
});
