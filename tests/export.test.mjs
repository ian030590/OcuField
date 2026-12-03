import test from 'node:test';
import assert from 'node:assert/strict';
import {exportsFor} from '../wwwroot/export.js';
import {validateConfig} from '../wwwroot/storage.js';
import {geometry} from '../wwwroot/logic.js';
test('CSV escaping, encoding and clinical JSON use the same trial record',()=>{
 const c={...validateConfig(),subjectId:'編號,"A"\r\nB',selectedSubtest:2,selectedMode:'training'};
 const t={dateTime:'2026-02-03 04:05:05',practice:false,trialNumber:1,durationFrames:6,actualFrameCount:6,droppedFrameCount:0,plannedDurationMs:50.01,actualDurationMs:50.5,durationMs:50.5,refreshHz:120,contrast:'100%',vehicleVisualAngle:'2.5°',centralTarget:'same',centralResponse:'different',centralCorrect:false,peripheralAxis:0,peripheralResponse:5,peripheralCorrect:false,correct:false,responseTimeMs:201.5,mouseTrajectory:[{x:4,y:8,t:1}],centerMode:'same_different',block:1};
 const r={trials:[t],blocks:[{block:1,dateTime:t.dateTime,resultText:'16 題中答對 8 題'}],geometry:geometry(c,[1920,1080]),refreshHz:120,refreshMs:8.33,thresholdMs:50.5,fastestMs:50.5,aborted:false,timingStopped:false,timingInvalidRepeats:2};
 const {raw,stats,json,prefix}=exportsFor(c,r,'2026-02-03 04:05:06');
 assert.equal(prefix,'20260203-040506-Subtest2');for(const csv of [raw,stats]){assert.equal(csv.charCodeAt(0),0xfeff);assert.ok(!csv.endsWith('\r\n'));assert.ok(!csv.replaceAll('\r\n','').includes('\n'));}
 assert.ok(raw.includes('"編號,""A""\r\nB"'));assert.ok(raw.includes('"相同","不同"'));assert.ok(raw.endsWith('"14.73°","1","異同"'));
 assert.ok(stats.includes('"training_block_1","16 題中答對 8 題"'));assert.equal(json.actualTargetVisualAngle,'14.73°');assert.equal(json.trials[0].user_reaction_time_ms,202);assert.equal(json.trials[0].peripheral_vehicle,'上');assert.deepEqual(json.trials[0].mouse_trajectory,t.mouseTrajectory);
});
