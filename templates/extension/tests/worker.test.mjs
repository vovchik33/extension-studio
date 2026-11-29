import test from 'node:test';import assert from 'node:assert/strict';
import {defaultUiPreferences} from '@extensions/core';
test('worker registers synchronously, preserves saved preferences, and responds asynchronously',async()=>{
 const listeners={};let data={uiPreferences:{theme:'ocean',language:'bg'}},writes=0;
 globalThis.chrome={runtime:{getManifest:()=>({version:'0.1.0'}),onInstalled:{addListener:fn=>listeners.install=fn},onMessage:{addListener:fn=>listeners.message=fn}},storage:{sync:{get:async()=>data,set:async patch=>{data=patch;writes++;}}}};
 await import('../src/background.ts');assert.ok(listeners.install);listeners.install();await new Promise(r=>setImmediate(r));assert.equal(writes,0);
 data={};listeners.install();await new Promise(r=>setImmediate(r));assert.deepEqual(data.uiPreferences,defaultUiPreferences);
 let response;assert.equal(listeners.message({type:'studio:ping'},{},value=>response=value),true);assert.equal(response,undefined);await new Promise(r=>setImmediate(r));assert.deepEqual(response,{ok:true,version:'0.1.0'});
});
