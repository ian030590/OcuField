import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cadence,CadenceError,duration,Overrun,verifyPixels} from '../wwwroot/timing.js';
import {Aborted,runSession} from '../wwwroot/experiment.js';
import {validateConfig} from '../wwwroot/storage.js';
test('cadence requires ten recent stable gaps and rejects sustained slow refresh',async()=>{
 const gaps=[...Array(175).fill(8.33),.6,66.9,66.9,66.9,...Array(5).fill([8.3,8.6]).flat()];
 let t=0,i=0;await cadence(()=>i++?t+=gaps[i-2]:0,8.33,1500);assert.equal(i,gaps.length+1);
 await assert.rejects(cadence(()=>t+=66.9,8.33,1500),CadenceError);
 assert.equal(duration(1000,1025,3,8.33),25);for(const end of [1033.33,1199.59])assert.throws(()=>duration(1000,end,3,8.33),Overrun);
});
const config=()=>({...validateConfig(),selectedTrialCount:2,stopConditionType:'fixed_trials'});
const record=(practice,run,trialNumber,block)=>({practice,durationFrames:run.durationFrames,durationMs:run.durationFrames*run.refreshMs,correct:true,trialNumber,block});
test('retry preserves trial number and staircase, cadence stops scoring',async()=>{
 for(const [sequence,repeats,scored] of [[[0,1,0],1,2],[[0,1,1,1],3,1],[[0,2],0,1],[[2],0,0]]){
  const attempts=[];const r=await runSession(config(),{},120,()=>{},(...args)=>{
   attempts.push([args[2],args[1].durationFrames]);const action=sequence[attempts.length-1];
   if(action===1)throw new Overrun();if(action===2)throw new CadenceError();return record(...args);
  },()=>[0]);
  assert.equal(r.trials.length,scored);assert.equal(r.timingInvalidRepeats,repeats);assert.equal(r.timingStopped,scored<2);
  assert.deepEqual(attempts,sequence.map((_,i)=>i?[2,54]:[1,60]));
 }
});
test('training abort keeps warmup and completed block, practice repeats at most four sets',async()=>{
 const c={...config(),selectedMode:'training',selectedSubtest:2};Object.assign(c.trainingSettings[2],{blocks:2,warmup:true});
 const r=await runSession(c,{},60,()=>{},(...args)=>{if(args[2]===23)throw new Aborted();if(!args[0])assert.equal(args[1].durationFrames,21);return record(...args)},()=>[0]);
 assert.equal(r.aborted,true);assert.equal(r.blocks.length,1);assert.equal(r.blocks[0].correct,16);
 assert.deepEqual(r.trials.map(t=>t.block),[...Array(4).fill(null),...Array(16).fill(1)]);
 const p=await runSession({...c,selectedMode:'practice'},{},60,()=>{},record,()=>[1]);assert.equal(p.trials.length,16);
});
test('pixel readback rejects mismatched colors, alpha, unavailable context or scaling',()=>{
 globalThis.devicePixelRatio=1;
 const pixel=[255,255,255,255],black=[0,0,0,255],data=[...black,...pixel,...pixel,...black];
 const ctx={drawImage(){},fillRect(){},getImageData:()=>({data})};
 const canvas={ownerDocument:{createElement:()=>({getContext:()=>ctx})},width:2,height:2,getBoundingClientRect:()=>({width:2,height:2}),getContext:()=>ctx};
 verifyPixels(canvas,[2,2]);for(const i of [0,1,2,3]){data[i]^=255;assert.throws(()=>verifyPixels(canvas,[2,2]),/GRAPHICS_CHECK_FAILED/);data[i]^=255;}
 assert.throws(()=>verifyPixels({...canvas,getContext:()=>null},[2,2]),/GRAPHICS_CHECK_FAILED/);
 assert.throws(()=>verifyPixels(canvas,[4,2]),/GRAPHICS_CHECK_FAILED/);
});
test('offline IPC only',()=>{
 const {app}=JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json',import.meta.url)));
 assert.match(app.security.csp,/connect-src ipc: http:\/\/ipc\.localhost;/);
});
