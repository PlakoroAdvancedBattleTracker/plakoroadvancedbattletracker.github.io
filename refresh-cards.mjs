import installEvokoro from './evokoro.cjs';
import playableModern from './playable-modern.cjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const gitSha=b=>crypto.createHash('sha1').update(Buffer.from(`blob ${b.length}\0`)).update(b).digest('hex');
const json=x=>JSON.stringify(x);
const MODERN_CACHE=path.join('.card-refresh-cache','modern-catalogue.json');
// Local Card Creator stand-in for the 2026 Ivysaur character card.
const ivysaurMoveArt = new Map([
 ['ESW01-005', '291ec0a19907192f1aa04dcf263cd95231f8982b'],
 ['ESW01-006', 'ee805ef5a1672c2d188fbe7c3b2349d65400b0e2'],
 ['ESW01-007', 'e072486ae0c54de0f8deb4706b6867c42347f03c'],
 ['ESW01-008', '4f90cdb44dcc06536dc2391773df8a130753ad01'],
]);
const ivysaurArtPath='database/cards/characards/interim/ESC01-002_ivysaur.png';
function includeIvysaurArt(listing){
 if(!listing.truncated && Array.isArray(listing.tree) && !listing.tree.some(entry=>
   entry.type==='blob' && /^database\/cards\/characards\/(?:[^/]+\/)*ESC01-002(?:_[^/]+)?\.png$/.test(entry.path))){
  listing.tree.push({type:'blob',path:ivysaurArtPath,sha:'f55562a81e5f549f90681e1f11ce44261764fcd0'});
 }
 if(!listing.truncated && Array.isArray(listing.tree)){
  for(const [code,sha] of ivysaurMoveArt){
   if(!listing.tree.some(entry=>entry.type==='blob' && entry.path.startsWith('database/cards/wazacards/') && entry.path.endsWith('/'+code+'.png'))){
    listing.tree.push({type:'blob',path:'database/cards/wazacards/interim/'+code+'.png',sha});
   }
  }
 }
 return listing;
}
async function request(url,kind='json'){
 if(kind==='bytes' && url.endsWith('/'+ivysaurArtPath))return fs.readFile(new URL('./ESC01-002_ivysaur.png',import.meta.url));
 if(kind==='bytes'){
  const match=/\/database\/cards\/wazacards\/interim\/(ESW01-00[5-8])\.png$/.exec(url);
  if(match){const code=match[1];return fs.readFile(new URL('./'+code+'.png',import.meta.url));}
 }

 for(let attempt=0;attempt<3;attempt++)try{
  const headers={'User-Agent':'PlakoroAdvancedBattleTracker/1.0'};
  if(url.startsWith('https://api.github.com/')&&process.env.GITHUB_TOKEN)headers.Authorization=`Bearer ${process.env.GITHUB_TOKEN}`;
  const response=await fetch(url,{headers,signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw Error(`Card source returned HTTP ${response.status}`);
  if(kind==='bytes')return Buffer.from(await response.arrayBuffer());
  return response[kind]();
 }catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,1000*(attempt+1)));}
}
async function pool(items,fn){for(let i=0;i<items.length;i+=6)await Promise.all(items.slice(i,i+6).map(fn));}
function constant(source,name,value){const re=new RegExp('^const '+name+'=.*;$','m');if(!re.test(source))throw Error('Missing catalogue constant '+name);return source.replace(re,()=>`const ${name}=${json(value)};`);}
export async function completeModern(source,previous,fetcher=request,cache=MODERN_CACHE){
 let requestedRevision=null;
 try{
  const commit=await fetcher('https://api.github.com/repos/'+source.REPO+'/commits/main');
  if(!/^[a-f0-9]{40}$/.test(commit.sha))throw Error('Invalid modern repository version');
  requestedRevision=commit.sha;
  const tree=await fetcher('https://api.github.com/repos/'+source.REPO+'/git/trees/'+commit.sha+'?recursive=1');tree.sha=commit.sha;includeIvysaurArt(tree);
  const texts={};await pool(source.textPaths(tree),async p=>{texts[p]=await fetcher(source.RAW+commit.sha+'/'+p,'text');});
  return {catalog:playableModern(source,tree,texts),requestedRevision};
 }catch(error){
  // Upstream text and artwork may be uploaded in separate commits. Retain a
  // validated complete release; retry the new revision on the next build.
  const candidates=[async()=>JSON.parse(await fs.readFile(cache,'utf8')),()=>fetcher('https://plakoroadvancedbattletracker.github.io/published-modern.json'),async()=>previous];
  const required=new Set([...previous.characters,...previous.moves].map(x=>x.code));
  for(const get of candidates)try{
   const catalog=await get();source.validate(catalog);
   const codes=new Set([...catalog.characters,...catalog.moves].map(x=>x.code));
   if([...required].some(code=>!codes.has(code)))continue;
   console.warn('Modern card update deferred; keeping complete revision '+catalog.sha+': '+error.message);
   return {catalog,requestedRevision,warning:error.message};
  }catch{}
  throw error;
 }
}
export async function refresh(out,fetcher=request){
 const oldSource=await fs.readFile(path.join(out,'data.js'),'utf8');
 const scope=vm.createContext({});vm.runInContext(oldSource,scope);
 const oldLegacy=vm.runInContext('CHRONICLE_DB',scope);
 const parsers=vm.createContext({window:{},module:{exports:{}}});
 vm.runInContext(await fs.readFile(path.join(out,'plakorodb-source.js'),'utf8'),parsers);
 const source=parsers.module.exports;
 const previous=vm.runInContext('PLAKORO_BUNDLE',scope);
 const update=await completeModern(source,previous,fetcher),modern=update.catalog;modern.syncedAt=Date.now();
 // Publication is all-or-nothing. Keep all already-included card identities.
 const incoming=new Set([...modern.characters,...modern.moves].map(x=>x.code));
 for(const card of [...previous.characters,...previous.moves])if(!incoming.has(card.code))throw Error('Modern source is missing included card '+card.code);
 await pool(source.assets(modern),async a=>{
  const file=path.join(out,a.key);let data;
  try{const local=await fs.readFile(file);if(gitSha(local)===a.sha)data=local;}catch{}
  const cached=path.join('.card-refresh-cache','modern',a.sha+'.png');
  if(!data)try{data=await fs.readFile(cached);}catch{}
  if(!data)data=await fetcher(a.url,'bytes');
  if(!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||gitSha(data)!==a.sha)throw Error('Invalid modern image '+a.key);
  await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,data);
  await fs.mkdir(path.dirname(cached),{recursive:true});await fs.writeFile(cached,data);
 });
 vm.runInContext(await fs.readFile(path.join(out,'chronicle-og.js'),'utf8'),parsers);
 vm.runInContext(await fs.readFile(path.join(out,'legacy-source.js'),'utf8'),parsers);
 const legacy=JSON.parse(await fs.readFile(path.join(out,'published-chronicle.json'),'utf8'));
 const legacyIds=new Set([...legacy.pokemon,...legacy.moves].map(x=>x.code));
 for(const card of [...Object.values(oldLegacy.pokemon).map(p=>p.pokemon),...Object.values(oldLegacy.movePools).flat()])if(!legacyIds.has(card.code))throw Error('Original source is missing included card '+card.code);
 const names=modern.characters.map(p=>p.name),converted=parsers.window.AdvancedLegacySource.convert(legacy,names);
 const data={order:names,pokemon:Object.fromEntries(modern.characters.map(p=>[p.name,{pokemon:p,moves:modern.moves.filter(m=>m.owner===p.name)}]))};
 const meta=Object.fromEntries(modern.characters.map(p=>[p.name,{hp:p.hp,type:p.type,weakness:p.weakness}]));
 let rebuilt=oldSource;
 for(const [name,value]of Object.entries({DATA:data,POKEMON_META:meta,CHRONICLE_DB:converted,PLAKORO_BUNDLE:modern}))rebuilt=constant(rebuilt,name,value);
 const hashes=Object.fromEntries(source.assets(modern).map(a=>[a.key,a.sha]));
 rebuilt=`window.PLAKORO_PUBLISHED_ASSETS=${json(hashes)};\n`+rebuilt;
 await fs.writeFile(path.join(out,'data.js'),rebuilt);
 await fs.writeFile(path.join(out,'published-modern.json'),json(modern));
 await fs.writeFile(path.join(out,'chronicle-bundle.js'),`window.CHRONICLE_FEED_URL='published-chronicle.json';window.CHRONICLE_SOURCE_URL=${json(legacy.source)};window.CHRONICLE_DATA=${json(legacy)};\n`);
 // Newly added species still need a visible thumbnail when PokéDices has
 // no built-in sprite. Use that species' current character card artwork.
 const spriteFallbacks={};
 for(const card of [...modern.characters,...Object.values(converted.pokemon).map(p=>p.pokemon)]){
  const name=card.name.replace(/ \((?:1997|2026)\)$/,'').replace(/^(?:(?:Strong|Legendary|Normal|Surfing)\s+)+/i,''),key='ui/pokemon-'+name+'.png';
  try{await fs.access(path.join(out,key));}catch{spriteFallbacks[key]??=card.image+(hashes[card.image]?'?v='+hashes[card.image]:'');}
 }
 const compiledPath=path.join(out,'pokedices/app.js');
 await fs.writeFile(compiledPath,`window.PLAKORO_DICE_ASSETS={...(window.PLAKORO_DICE_ASSETS||{}),...${json(spriteFallbacks)}};\n`+await fs.readFile(compiledPath,'utf8'));
 await installEvokoro(out);
 await patchRuntime(out);
 const report={checkedAt:new Date().toISOString(),modernRevision:modern.sha,modernSourceRevision:update.requestedRevision,modernUpdatePending:update.warning||null,legacyRevision:legacy.revision,
  counts:{modernPokemon:modern.characters.length,modernMoves:modern.moves.length,legacyPokemon:converted.order.length,legacyMoves:Object.values(converted.movePools).flat().length}};
 await versionFiles(out,report);
 await fs.mkdir(path.dirname(MODERN_CACHE),{recursive:true});await fs.writeFile(MODERN_CACHE,json(modern));
 console.log('Published catalogue prepared:',json(report));return report;
}
export async function patchRuntime(out){
 const edit=async(file,fn)=>{const p=path.join(out,file);await fs.writeFile(p,fn(await fs.readFile(p,'utf8')));};
 await edit('app.js',s=>{
  s=s.replace('const asset=p=>cardUpdater?.asset(p)||PORTABLE_ASSETS[p]||p;',"const asset=p=>cardUpdater?.asset(p)||PORTABLE_ASSETS[p]||(window.PLAKORO_PUBLISHED_ASSETS?.[p]?p+'?v='+window.PLAKORO_PUBLISHED_ASSETS[p]:p);");
  s=s.replace('PlakoroDB is checked when you open the tracker and every 30 minutes while it is open.','The website refreshes its Pokémon and move cards automatically every 30 minutes. This tracker checks the published cards on opening and while you play.');
  s=s.replace("'Included cards: October 26, 2026'","'Included cards: '+esc(new Date(PLAKORO_BUNDLE.syncedAt).toLocaleString())");return s;
 });
 await edit('card-updates.js',s=>{
  const a=s.indexOf("     const commit=await request("),b=s.indexOf('     const assets=source.assets(catalog)',a);
  if(a<0||b<0)throw Error('Modern updater changed');
  s=s.slice(0,a)+`     const catalog=await request('published-modern.json');source.validate(catalog);
     const current=pending||active;
     if(catalog.sha===current.sha){
      const next={...(snapshot||{}),catalog:current,lastChecked:now()};await store.commit(next,[]);snapshot=next;state.lastChecked=next.lastChecked;
      state.message=pending?'Update downloaded. It will apply after your battle.':'Cards are up to date.';return;
     }
`+s.slice(b);
  return s.replace("request(a.url,'blob')","request(a.key+'?v='+a.sha,'blob')").replace('Checking PlakoroDB…','Checking published cards…');
 });
 await edit('chronicle-sync.js',s=>{
  s=s.replace("if(endpoint!=='https://plakoro-public-card-feed.rusty-grass1.chatgpt.site/api/chronicle')", "if(endpoint!=='published-chronicle.json')");
  s=s.replace('const url=new URL(endpoint);for(const [k,v]of Object.entries(params))url.searchParams.set(k,v);',"const url=new URL(endpoint,document.baseURI);url.searchParams.set('check',String(Date.now()));");
  s=s.replace("(?:chronicle-cards|chronicle)","(?:chronicle-cards|chronicle|published-cards)");
  const marker="   if(!/^drive:[A-Za-z0-9_-]+$/.test(card.image)";
  if(!s.includes(marker))throw Error('Original image downloader changed');
  s=s.replace(marker,`   if(/^published:[a-f0-9]{64}$/.test(card.imageSha)&&card.image==='published-cards/'+card.imageSha.slice(10)+'.png'){
    const old=previous.get(card.imageSha);
    if(png(old))card.image=old;
    else{if(!pending.has(card.imageSha))pending.set(card.imageSha,[]);pending.get(card.imageSha).push(card);}
    continue;
   }
`+marker);
  const block="      const asset=await request({action:'asset',format:'png',id,revision},signal);";
  if(!s.includes(block))throw Error('Original download worker changed');
  s=s.replace(block,`      if(sha.startsWith('published:')){
       image=await localImage(targets[0].image,signal);if(!png(image))throw invalid('Published card image is missing.');
       const raw=Uint8Array.from(atob(image.split(',')[1]),c=>c.charCodeAt(0));
       const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(n=>n.toString(16).padStart(2,'0')).join('');
       if(hash!==sha.slice(10))throw invalid('Published card image verification failed.');
      }else{
`+block);
  s=s.replace('id=targets[0].driveId,revision=',"id=targets[0].driveId||'',revision=");
  s=s.replace('      image=asset.image;','      image=asset.image;\n      }');
  return s.replaceAll('Drive checks on opening','Published card checks on opening').replaceAll('Checking Chronicle Drive updates…','Checking published Legacy cards…');
 });
}
export async function versionFiles(out,report){
 const hash=async p=>sha256(await fs.readFile(path.join(out,p)));
 // Fingerprint every external script/style in both the standalone document
 // and the actual srcdoc template inside the PokéDices application.
 for(const file of ['tracker.html','pokedices/app.js']){
  let s=await fs.readFile(path.join(out,file),'utf8');const matches=[...s.matchAll(/\b(src|href)="([^"?#]+)(?:\?[^"#]*)?"/g)];
  for(const m of matches){const p=m[2];if(!/\.(js|css)$/.test(p)||p.includes('..')||p.startsWith('/')||p.includes(':'))continue;
   try{s=s.replaceAll(m[0],`${m[1]}="${p}?v=${await hash(p)}"`);}catch(e){throw Error('Missing startup asset '+p,{cause:e});}
  }
  await fs.writeFile(path.join(out,file),s);
 }
 const module='pokedices/app.js?v='+await hash('pokedices/app.js');
 const boot=`<script type="module">let module=${json(module)};try{const r=await fetch('site-release.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Release unavailable');const release=await r.json();if(!/^pokedices\\/app\\.js\\?v=[a-f0-9]{64}$/.test(release.module))throw Error('Invalid release');module=release.module}catch{}await import('./'+module);</script>`;
 for(const entry of ['index.html']){
 let index=await fs.readFile(path.join(out,entry),'utf8');
 index=index.replace(/<script type="module" src="pokedices\/app\.js[^\"]*"><\/script>/,()=>boot);
 index=index.replace('href="pokedices/style.css"','href="pokedices/style.css?v='+await hash('pokedices/style.css')+'"');
 await fs.writeFile(path.join(out,entry),index);
 }
 await fs.writeFile(path.join(out,'site-release.json'),json({...report,module}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await refresh(path.resolve(process.argv[2]||'_site'));
