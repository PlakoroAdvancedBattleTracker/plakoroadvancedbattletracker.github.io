import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {completeModern} from './refresh-cards.mjs';
const scope=vm.createContext({});vm.runInContext(await fs.readFile(new URL('./_site/data.js',import.meta.url),'utf8'),scope);
const previous=vm.runInContext('PLAKORO_BUNDLE',scope);
const parser=vm.createContext({});vm.runInContext(await fs.readFile(new URL('./_site/plakorodb-source.js',import.meta.url),'utf8'),parser);
const validate=parser.PlakoroSource.validate;validate(previous);
const latest='a'.repeat(40),dir=await fs.mkdtemp(path.join(os.tmpdir(),'plakoro-complete-')),cache=path.join(dir,'catalogue.json');
const source={REPO:'test/test',RAW:'https://example.test/',textPaths:()=>[],parse:()=>{throw Error('Missing image for ESC01-002 in PlakoroDB')},validate};
const fetcher=async url=>url.includes('/commits/')?{sha:latest}:url.includes('/git/trees/')?{tree:[]}:structuredClone(previous);
try{
 let result=await completeModern(source,previous,fetcher,cache);
 assert.equal(result.catalog.sha,previous.sha);assert.equal(result.requestedRevision,latest);assert.match(result.warning,/Missing image/);
 await fs.writeFile(cache,JSON.stringify(previous));
 result=await completeModern(source,previous,async url=>{if(url.includes('/commits/'))return {sha:latest};throw Error('Source temporarily unavailable')},cache);
 assert.equal(result.catalog.sha,previous.sha);
 // Reject a cached catalogue that omits an included card, then try publication.
 await fs.writeFile(cache,JSON.stringify({...previous,moves:previous.moves.slice(1)}));
 result=await completeModern(source,previous,fetcher,cache);assert.equal(result.catalog.moves.length,previous.moves.length);
 source.parse=()=>({...structuredClone(previous),sha:latest});
 result=await completeModern(source,previous,fetcher,cache);assert.equal(result.catalog.sha,latest);assert.equal(result.warning,undefined);
 console.log('PASS: incomplete upstream cards retain a validated complete catalogue; source recovery uses the newest complete revision.');
}finally{await fs.rm(dir,{recursive:true,force:true})}
