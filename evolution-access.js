/* Advanced loadouts: evolve through the preceding Pokémon's printed card. */
function evolutionOnlyPokemon(name){
 const key=legacyNameKey(name);if(!key)return false;
 const pools=[...Object.values(CHRONICLE_DB.movePools),...DATA.order.map(n=>DATA.pokemon[n]?.moves||[])];
 return pools.some(pool=>pool.some(move=>move.action==='evolve'&&[...(move.targets||[]),move.conditionalEvolution].filter(Boolean).some(target=>legacyNameKey(target)===key)));
}
function evolutionStarterError(build){return evolutionOnlyPokemon(build?.pokemon)?pokemonLabel(build.pokemon)+' requires an evolution loadout. Choose its preceding Pokémon and select Evolve.':''}
function evolutionSetupError(indices=players.map((_,i)=>i)){for(const i of indices){const error=evolutionStarterError(players[i]);if(error)return error}return ''}
const evolutionAccessNames=nativeNames;
nativeNames=function(allowed){return evolutionAccessNames(allowed).filter(name=>!evolutionOnlyPokemon(name))};
const evolutionAccessComplete=isComplete;
isComplete=function(build){return !evolutionStarterError(build)&&evolutionAccessComplete(build)};
const evolutionAccessSetupError=setupError;
setupError=function(){return evolutionSetupError()||evolutionAccessSetupError()};
const evolutionAccessEnrich=enrichLoad;
enrichLoad=function(load,slot,index){
 load=evolutionAccessEnrich(load,slot,index);
 if(index<0){load.starterError=evolutionStarterError(players[slot]);if(load.starterError){load.restrictedStarter=load.pokemon;load.options=[load.pokemon,...load.options.filter(n=>n!==load.pokemon)]}}
 return load;
};
const evolutionAccessSetup=nativeSetupState;
nativeSetupState=function(){const state=evolutionAccessSetup(),error=evolutionSetupError();if(error){state.ready=false;state.error=error}return state};
const evolutionAccessPartyReady=leaguePartyReady;
leaguePartyReady=function(trainer){return !evolutionSetupError(Array.from({length:6},(_,i)=>trainer*6+i))&&evolutionAccessPartyReady(trainer)};
const evolutionAccessLeagueProps=leagueSetupProps;
leagueSetupProps=function(){
 const state=evolutionAccessLeagueProps();if(state.phase==='privacy')return state;
 const indices=state.phase==='ready'?players.map((_,i)=>i):Array.from({length:6},(_,i)=>state.trainer*6+i),error=evolutionSetupError(indices);
 if(error){state.ready=false;state.error=error}return state;
};
const evolutionAccessRematch=rematchBattle;
rematchBattle=function(){
 if(battle?.fighters.some(f=>evolutionStarterError(f.loadouts?.[0]||f))){
  ui.modal=null;
  if(isLeague(battle.format)&&leagueSetup){leagueSetup.phase='party';leagueSetup.trainer=0;leagueSetup.selections=[[],[]];saveAdvancedRules()}
  setMode('builder');return false;
 }
 return evolutionAccessRematch();
};
