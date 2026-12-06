/* Original evolutions inherit their three Enekoro and prepare one extra die. */
const ADV_EXTRA_ENEKORO=new Set(['kadabra','charizard','venusaur','blastoise','flareon','jolteon','vaporeon']);
function addsEvolutionEnekoro(load){return !!load&&load.pokemon&&(loadoutEdition(load)==='2026'||ADV_EXTRA_ENEKORO.has(legacyNameKey(load.pokemon)))}
function validEvolutionDie(record){return !!record&&['1997','2026'].includes(record.kind)&&nativeDiceValid([record.dice,record.dice,record.dice],[record.kind,record.kind,record.kind])}
function freshEvolutionDie(){return {kind:'1997',fixedLocked:false,dice:[['normal'],['normal'],['normal'],['normal'],['normal','normal'],['normal','normal']],editionDice:{}}}
function evolutionDie(load){if(!addsEvolutionEnekoro(load))return null;if(!validEvolutionDie(load.evolutionDie)){
 load.evolutionDie=freshEvolutionDie();
 if(loadoutEdition(load)==='2026'){load.evolutionDie.kind='2026';load.evolutionDie.dice=clone(PD.defaults(load.pokemon)[0]);}
}return load.evolutionDie}
function evolutionDiceThrough(loads,index){
 if(!index)return [];
 // Eevee's alternate forms are siblings of its first evolution.
 const stages=legacyNameKey(loads[0]?.pokemon)==='eevee'?[loads[index]]:loads.slice(1,index+1);
 return stages.filter(addsEvolutionEnekoro).map(evolutionDie);
}
function partnerEvolutionDice(f){
 const result=[];
 for(const member of battle.fighters){
  if(member===f||member.controller!==f.controller||!member.loadoutIndex)continue;
  const loads=legacyNameKey(member.loadouts[0]?.pokemon)==='eevee'?[member.loadouts[member.loadoutIndex]]:member.loadouts.slice(1,member.loadoutIndex+1);
  for(const load of loads)if(loadoutEdition(load)==='2026')result.push(evolutionDie(load));
 }
 return result;
}
function activeEvolutionDice(f){return f?.loadouts?evolutionDiceThrough(f.loadouts,f.loadoutIndex):[]}
const evolutionCleanPlayer=cleanPlayer;
cleanPlayer=function(p){const value=evolutionCleanPlayer(p);value.evolutionLoadouts.forEach((l,i)=>{const record=p?.evolutionLoadouts?.[i]?.evolutionDie;if(validEvolutionDie(record))l.evolutionDie=clone(record)});return value};
const evolutionFreshFighter=freshFighter;
freshFighter=function(p,...args){const f=evolutionFreshFighter(p,...args);f.loadouts.forEach((load,i)=>{if(i&&addsEvolutionEnekoro(load))load.evolutionDie=clone(evolutionDie(p.evolutionLoadouts[i-1]))});if(f.loadoutIndex)f.baseEnergyDice=3+activeEvolutionDice(f).length;return f};
const evolutionTransition=applyChronicleTransition;
applyChronicleTransition=function(f,...args){if(!evolutionTransition(f,...args))return false;if(f.loadoutIndex)f.baseEnergyDice=3+activeEvolutionDice(f).length;return true};
const evolutionEnergyDice=energyDiceFor;
energyDiceFor=function(f){if(f.loadoutIndex&&!(battle.borrowedMove&&f===battle.fighters[battle.turnIndex]))return Math.max(0,3+activeEvolutionDice(f).length+partnerEvolutionDice(f).length+(f.energyMod||0));return evolutionEnergyDice(f)+partnerEvolutionDice(f).length};
const evolutionAttackDice=pdAttackDice;
pdAttackDice=function(){const f=battle.fighters[battle.borrowedMove?battle.targetIndex:battle.turnIndex],base=evolutionAttackDice(),extra=[...activeEvolutionDice(f),...partnerEvolutionDice(battle.fighters[battle.turnIndex])];return extra.length?[...base.slice(0,3),...extra.map(record=>record.dice)]:base};
const evolutionEnrich=enrichLoad;
enrichLoad=function(load,slot,index){load=evolutionEnrich(load,slot,index);if(index>=0){const build=players[slot].evolutionLoadouts[index],record=evolutionDie(build);load.diceNote=record?'Add one Enekoro. Roll '+(3+evolutionDiceThrough([players[slot],...players[slot].evolutionLoadouts],index+1).length)+' Enekoro each turn.':'Uses the existing Enekoro. No additional die.';load.showDice=!!record;load.diceOffset=3;load.diceHeading='Additional Enekoro';if(record){load.dice=[record.dice];load.diceKinds=[record.kind];load.fixedLocked=[record.fixedLocked];load.custom=true}}return load};
function evolutionSetupRecord(slot,index){return index>=0?evolutionDie(nativeLoadout(slot,index)):null}
function saveEvolutionDie(){saveBuilds();render()}
const evolutionSaveDice=nativeSetupActions.dice;
nativeSetupActions.dice=function(slot,name,dice,index=-1){if(index<0)return evolutionSaveDice(slot,name,dice);const record=evolutionSetupRecord(slot,index);if(!record||dice.length!==1||!validEvolutionDie({...record,dice:dice[0]}))return false;if(record.kind==='1997'&&record.fixedLocked&&JSON.stringify(record.dice.slice(0,4))!==JSON.stringify(dice[0].slice(0,4)))return false;record.dice=clone(dice[0]);saveEvolutionDie();return true};
const evolutionSetKind=nativeSetupActions.kind;
nativeSetupActions.kind=function(slot,die,kind,index=-1){if(index<0)return evolutionSetKind(slot,die,kind);const record=evolutionSetupRecord(slot,index);if(!record||die!==0||!['1997','2026'].includes(kind)||record.kind==='1997'&&record.fixedLocked)return;record.editionDice||={};record.editionDice[record.kind]=clone(record.dice);record.dice=clone(record.editionDice[kind]||(kind==='1997'?freshEvolutionDie().dice:PD.defaults(nativeLoadout(slot,index).pokemon)[0]));record.kind=kind;record.fixedLocked=false;saveEvolutionDie()};
const evolutionAssembly=nativeSetupActions.assembly;
nativeSetupActions.assembly=function(slot,die,assembled,index=-1){if(index<0)return evolutionAssembly(slot,die,assembled);const record=evolutionSetupRecord(slot,index);if(!record||die!==0||record.kind!=='1997')return false;record.fixedLocked=!!assembled;saveEvolutionDie();return true};
const evolutionResetDice=nativeSetupActions.resetDice;
nativeSetupActions.resetDice=function(slot,name,index=-1){if(index<0)return evolutionResetDice(slot,name);const record=evolutionSetupRecord(slot,index);if(!record)return [];const fresh=record.kind==='1997'?freshEvolutionDie().dice:PD.defaults(name)[0];if(record.kind==='1997'&&record.fixedLocked)fresh.splice(0,4,...clone(record.dice.slice(0,4)));record.dice=clone(fresh);saveEvolutionDie();return [record.dice]};
const evolutionAssemble=nativeAssembleBattleDice;
nativeAssembleBattleDice=function(fighters){evolutionAssemble(fighters);for(const f of fighters)f.loadouts.forEach((load,i)=>{if(!i)return;const record=evolutionDie(load);if(record){record.fixedLocked=record.kind==='1997';const build=players[f.playerIndex]?.evolutionLoadouts[i-1];if(build)build.evolutionDie=clone(record)}});saveBuilds()};

const evolutionQuestionProps=nativeQuestionProps;
nativeQuestionProps=function(){
 const props=evolutionQuestionProps();
 if(props.question.kind==='evokoro')props.question.options=[{value:'roll',label:'Roll on screen'},{value:'evolution',label:'Physical die: Evolution'},{value:'fail',label:'Physical die: Fail'}];
 return props;
};
