const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/_site/';const read=f=>fs.readFileSync(root+f,'utf8');const domain=read('domain.js'),menus=read('pokedices/tracker-menus.js'),formats=read('pokedices/tracker-formats.js');
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const c=vm.createContext({window:{},console,assert,trackerStorageKey:key=>key});vm.runInContext(read('data.js'),c);vm.runInContext(domain.split('const BUILD_KEY=')[0],c);
vm.runInContext(`let battle=null,mode='builder',rematches=0;function rematchBattle(){rematches++}function setMode(v){mode=v}function isLeague(f){return f?.startsWith('league')}function saveAdvancedRules(){};let players=[],battleFormat='single',leagueSetup={phase:'party',trainer:0,selections:[[],[]]},active=0;const ui={};const PD={pokemonOrder:()=>DATA.order};let saves=0;function saveBuilds(){saves++}function render(){};function formatDefinition(){return {units:[{},{}]}}function moveId(m){return m.code||m.image}function nativeLoadout(s,i){return i<0?players[s]:players[s]?.evolutionLoadouts[i]}function nativeDiceSetupError(){return ''}function leagueCount(){return 3}function nativeDefaultMoves(n,e){return movesForPokemon(n,e).filter(m=>!m.special&&!m.action).slice(0,4)}
function enrichLoad(l){return l}function nativeSetupState(){return {ready:!setupError(),error:setupError()}}function leagueSetupProps(){return {phase:leagueSetup.phase,trainer:leagueSetup.trainer,ready:true,error:''}}`,c);
vm.runInContext(cut(domain,'function setupError(','function cur('),c);vm.runInContext(cut(domain,'function cleanPlayer(','function emptyBuild('),c);
vm.runInContext(cut(menus,'function nativeNames(','function nativeLoadout('),c);vm.runInContext(cut(menus,'function nativePickPokemon(','function nativeAddEvolution('),c);
vm.runInContext(cut(formats,'function leaguePartyReady(','function leaguePrivate('),c);
vm.runInContext(read('evolution-access.js'),c);
vm.runInContext(`
chronicleMode=true;
const build=(pokemon,action=null)=>({pokemon,moves:[...movesForPokemon(pokemon,true).filter(m=>!m.special&&!m.action).slice(0,action?3:4),...(action?[movesForPokemon(pokemon,true).find(m=>m.action===action&&m.chronicle)]:[])],evolutionLoadouts:[]});
const originalName=species=>Object.keys(CHRONICLE_DB.pokemon).find(name=>legacyNameKey(name)===legacyNameKey(species));
const editions=species=>allChronicleNames().filter(name=>legacyNameKey(name)===legacyNameKey(species));
const all=allChronicleNames(),starters=nativeNames(all);
for(const name of ['Charmeleon','Charizard','Wartortle','Blastoise','Ivysaur','Venusaur','Flareon','Jolteon','Vaporeon']){assert(evolutionOnlyPokemon(name));assert(!starters.includes(name));assert(evolutionOnlyPokemon(name+' (2026)'));}
for(const name of ['Charmander','Charmander (1997)','Bulbasaur (1997)','Squirtle (1997)','Eevee','Eevee (1997)','Strong Pikachu','Gengar','Dragonite'])assert(starters.includes(name),'Legal starting card '+name);
for(const [base,middleSpecies,finalSpecies]of [['Charmander (1997)','Charmeleon','Charizard'],['Bulbasaur (1997)','Ivysaur','Venusaur'],['Squirtle (1997)','Wartortle','Blastoise']]){
 const middle=originalName(middleSpecies),final=originalName(finalSpecies);
 const p=build(base);players=[p,build('Pikachu')];syncEvolutionLoadouts(p);assert.equal(p.evolutionLoadouts.length,0);
 nativePickPokemon(0,-1,final);assert.equal(p.pokemon,base,'starting selector rejects evolution');
 nativePickMoves(0,-1,build(base,'evolve').moves.map(moveId));assert.equal(p.evolutionLoadouts.length,1);assert.deepEqual(hasTrigger(p).targets,editions(middle),'original Evolve shows every available edition');
 const initial=p.evolutionLoadouts[0].pokemon;nativePickPokemon(0,0,final);assert.equal(p.evolutionLoadouts[0].pokemon,initial,'cannot skip the preceding evolution');
 nativePickPokemon(0,0,middle);assert.equal(p.evolutionLoadouts[0].pokemon,middle);
 nativePickMoves(0,0,build(middle,'evolve').moves.map(moveId));assert.deepEqual(hasTrigger(p.evolutionLoadouts[0]).targets,editions(final));
 nativePickPokemon(0,1,final);assert.equal(p.evolutionLoadouts[1].pokemon,final);
 // Choosing the modern edition through the original Evolve card is legal too.
 if(DATA.order.includes(middleSpecies)){
  nativePickPokemon(0,0,middleSpecies);assert.equal(p.evolutionLoadouts[0].pokemon,middleSpecies);
  nativePickMoves(0,0,build(middleSpecies,'evolve').moves.map(moveId));
  nativePickPokemon(0,1,finalSpecies);assert.equal(p.evolutionLoadouts[1].pokemon,finalSpecies);
 }
 nativePickMoves(0,-1,build(base).moves.map(moveId));assert.equal(p.evolutionLoadouts.length,0,'removing Evolve closes its dependent chain');
 nativePickPokemon(0,0,final);assert.equal(p.evolutionLoadouts.length,0,'stale callbacks cannot reopen a closed slot');
}
// Exercise the refreshed catalogue too: modern Evolution Chance permits both
// editions through the whole chain, retaining either selected edition.
for(const [base,middle,final]of [['Charmander','Charmeleon','Charizard'],['Bulbasaur','Ivysaur','Venusaur'],['Squirtle','Wartortle','Blastoise']]){
 const chance=movesForPokemon(base,true).find(m=>m.evokoroFaces);
 if(!chance)continue; // The archived seed predates modern evolution cards.
 for(const edition of [base,originalName(base)]){
  const p=build(edition);p.moves=[...p.moves.slice(0,3),chance];players=[p,build('Pikachu')];syncEvolutionLoadouts(p);
  assert.deepEqual(new Set(hasTrigger(p).targets),new Set([middle,originalName(middle)]),'Evolution Chance shows both editions');
  nativePickPokemon(0,0,originalName(middle));assert.equal(p.evolutionLoadouts[0].pokemon,originalName(middle));
  nativePickMoves(0,0,build(originalName(middle),'evolve').moves.map(moveId));assert.deepEqual(hasTrigger(p.evolutionLoadouts[0]).targets,editions(final),'original middle stage offers both final-stage editions');
  nativePickPokemon(0,1,originalName(final));assert.equal(p.evolutionLoadouts[1].pokemon,originalName(final));
  const selected=cleanPlayer(JSON.parse(JSON.stringify(p)));syncEvolutionLoadouts(selected);assert.equal(selected.evolutionLoadouts[0].pokemon,originalName(middle));assert.equal(selected.evolutionLoadouts[1].pokemon,originalName(final),'saved original choices survive reload');
  const middleChance=movesForPokemon(middle,true).find(m=>m.evokoroFaces);
  if(middleChance){
   nativePickMoves(0,0,[...build(middle).moves.slice(0,3),middleChance].map(moveId));
   assert.deepEqual(new Set(hasTrigger(p.evolutionLoadouts[0]).targets),new Set([final,originalName(final)]),'final-stage Evolution Chance shows both editions');
   nativePickPokemon(0,1,originalName(final));assert.equal(p.evolutionLoadouts[1].pokemon,originalName(final));
  }
 }
 const originalEvolve=build(originalName(base),'evolve').moves.at(-1);
 chronicleMode=false;assert.deepEqual(hasTrigger({moves:[chance]}).targets,[middle],'modern-only setup excludes original editions');
 assert.equal(hasTrigger({moves:[originalEvolve]}),null,'original Evolve is unavailable outside Chronicle');
 chronicleMode=true;
}
for(const form of ['Flareon','Jolteon','Vaporeon']){
 const p=build('Eevee (1997)','evolve');players=[p,build('Pikachu')];syncEvolutionLoadouts(p);nativePickPokemon(0,0,form);assert.equal(p.evolutionLoadouts[0].pokemon,form);
 nativePickMoves(0,0,build(form,'devolve').moves.map(moveId));assert.equal(p.evolutionLoadouts.length,2,'Devolve still opens another Eevee form');
 const allowed=availableEeveeForms(p,p.evolutionLoadouts[1]);assert.equal(allowed.length,2);nativePickPokemon(0,1,allowed[0]);assert.equal(p.evolutionLoadouts[1].pokemon,allowed[0]);
}
const saved=build('Charizard');saved.extraDice={keep:true};players=[saved,build('Pikachu')];const before=JSON.stringify(saved);assert(!isComplete(saved));assert.match(setupError(),/preceding Pokémon/);assert.equal(nativeSetupState().ready,false);
const view=enrichLoad({pokemon:'Charizard',options:starters.slice()},0,-1);assert.equal(view.restrictedStarter,'Charizard');assert.match(view.starterError,/evolution loadout/);assert.equal(JSON.stringify(saved),before,'saved build is preserved');assert.equal(cleanPlayer(saved).pokemon,'Charizard');
players=Array.from({length:12},()=>build('Pikachu'));players[2]=saved;assert.equal(leaguePartyReady(0),false);assert.equal(leaguePartyReady(1),true);leagueSetup.phase='party';assert.equal(leagueSetupProps().ready,false);assert.match(leagueSetupProps().error,/Charizard/);leagueSetup.phase='privacy';assert.equal(leagueSetupProps().error,'','private trainer screen does not disclose a party');
battle={format:'single',fighters:[{pokemon:'Charizard',loadouts:[build('Charizard')]}]};mode='battle';assert.equal(rematchBattle(),false);assert.equal(mode,'builder');assert.equal(rematches,0);assert.equal(battle.fighters[0].loadouts[0].pokemon,'Charizard','existing battle is retained');battle.fighters[0].loadouts[0]=build('Charmander (1997)','evolve');rematchBattle();assert.equal(rematches,1,'legally evolved battle can rematch');
CHRONICLE_DB.movePools.Test=[{action:'evolve',targets:['Future Form']}];assert(evolutionOnlyPokemon('Future Form'));assert(!nativeNames([...all,'Future Form']).includes('Future Form'),'new automatic card updates follow the same rule');
// The workflow checks the archived seed before refreshing cards. Cover the
// edition collision even when that seed has no modern evolution set yet.
DATA.order.push('Edition Test');CHRONICLE_DB.order.push('Edition Test (1997)');
const printedEvolve={name:'Evolve',action:'evolve',chronicle:true,targets:['Edition Test'],image:'edition-test.png'};
assert.deepEqual(hasTrigger({moves:[printedEvolve]}).targets,['Edition Test','Edition Test (1997)'],'printed Evolve offers both colliding editions');
chronicleMode=false;assert.equal(hasTrigger({moves:[printedEvolve]}),null);chronicleMode=true;
console.log('PASS: original/modern evolution choices, enforced predecessor chains, direct-pick rejection, Evolve removal, Eevee Devolve branches, saved-build protection, League party checks, privacy and future card updates.');
`,c);
