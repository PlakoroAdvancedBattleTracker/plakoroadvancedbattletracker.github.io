/* Exercise the assembled tracker with no network or random dice available. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/_site/',read=f=>fs.readFileSync(root+f,'utf8');
function boot(stream=true,saved=new Map(),animationOptions=null){
 const handlers=[],documentHandlers=[];
 let clock=0,sequence=0;const timers=new Map(),frames=new Map(),nodes=new Map();
 const element=()=>({style:{},innerHTML:'',textContent:'',className:'',classList:{add(){}},setAttribute(){},contains(){return true},querySelector(){return null},querySelectorAll(){return []},insertAdjacentHTML(_,html){this.innerHTML+=html},appendChild(){},remove(){},addEventListener(type,fn,capture){if(type==='click')handlers.push({fn,capture})}});
 const stage=element(),announcement=element();
 const resultHost=element();resultHost.querySelector=selector=>{if(!nodes.has(selector))nodes.set(selector,element());return nodes.get(selector)};
 const document={body:element(),documentElement:{},title:'',hidden:false,getElementById:id=>id==='stage'?stage:id==='announcement'?announcement:id==='battle-result'&&stage.innerHTML.includes('id="battle-result"')?resultHost:null,createElement:element,addEventListener(type,fn){if(type==='click')documentHandlers.push(fn)}};
 const PD={defaults:()=>Array.from({length:3},()=>[['grass'],['fire'],['water'],['lightning'],['grass','grass'],['fire','fire']]),pokemonOrder:()=>[],unmount(){}};
 const math=Object.create(Math);math.random=()=>{throw Error('Stream must not generate a roll')};
 const c=vm.createContext({console,Math:math,document,performance:{now:()=>clock},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},parent:{PLAKORO_STREAM_TRACKER:stream,location:{pathname:stream?'/stream.html':'/index.html',hash:''},document,PlakoroDiceBridge:PD,addEventListener(){}},innerWidth:900,innerHeight:700,matchMedia:query=>({matches:query.includes('prefers-reduced-motion')&&!!animationOptions?.reduced}),addEventListener(){},dispatchEvent(){},getComputedStyle:()=>({getPropertyValue:()=>0}),setTimeout:(fn,delay)=>{const id=++sequence;if(animationOptions)timers.set(id,{fn,at:clock+delay});return id},setInterval:()=>0,clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>{const id=++sequence;frames.set(id,fn);return id},cancelAnimationFrame:id=>frames.delete(id),Event:class{},ChronicleSync:{maybeApply(){},start(){},status:'Ready'},PlakoroUpdates:{INTERVAL:1800000,create:()=>({asset(){},maybeApply(){},load:()=>({then(){}}),check(){}})}});
 c.window=c;
 const run=s=>vm.runInContext(s,c),json=s=>JSON.parse(run('JSON.stringify('+s+')'));
 for(const [,file]of read('tracker.html').matchAll(/<script src="([^"?]+)(?:\?[^"\s]*)?"><\/script>/g)){
  if(['card-cache.js','card-updates.js','chronicle-sync.js'].includes(file)||file==='battle-animations.js'&&!animationOptions)continue;
  run(read(file));
 }
 function click(action,index,value){
  let stopped=false;const e={target:{closest:()=>({disabled:false,dataset:{action,index:String(index),value}})},preventDefault(){},stopImmediatePropagation(){stopped=true}};
  for(const fn of [...documentHandlers,...handlers.filter(h=>h.capture).map(h=>h.fn),...handlers.filter(h=>!h.capture).map(h=>h.fn)]){fn(e);if(stopped)break}
 }
 function battle(move='Tackle'){
  run(`chronicleMode=true;battleFormat='single';players=['Bulbasaur','Pikachu'].map(pokemon=>({pokemon,moves:movesForPokemon(pokemon).filter(m=>!m.action).slice(0,4),evolutionLoadouts:[]}));battle=newBattle();startControllerTurn('a');battle.handoff=null;mode='battle';battle.fighters[0].moves=[ALL_MOVES.find(m=>m.name===${JSON.stringify(move)})||{name:'Test',code:'TEST',image:'test.png',type:'normal',energy:[],baseDamage:10,effect:'',outcomes:[]}];battle.fighters[1].hp=battle.fighters[1].maxHp=1000;battle.targetIndex=1;`);
 }
 function advance(ms){clock+=ms;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn(clock));for(const [id,timer]of [...timers])if(timer.at<=clock){timers.delete(id);timer.fn()}}
 return {run,json,click,battle,saved,stage,PD,advance,nodes};
}
module.exports={boot};
if(require.main===module){
const saved=new Map([['plakoro-advanced-battle-state-v1','{"untouched":true}'],['plakoro-advanced-loadout-slots-v1','{"untouched":true}']]);
const b=boot(true,saved),{run,json,click}=b;
assert.equal(run('window.PLAKORO_STREAM_TRACKER'),true);
assert.equal(run('BATTLE_KEY'),'plakoro-stream-battle-state-v1');
assert.equal(run('BUILD_KEY'),'plakoro-stream-multiplayer-builds-v3');
assert.equal(run('ADV_SAVED_KEY'),'plakoro-stream-loadout-slots-v1');
assert.equal(run('chooseOutcome===window.PlakoroBasicChoices.chooseOutcome'),true);
assert.equal(run('commitOutcome===window.PlakoroBasicChoices.commitOutcome'),true);
assert.equal(run('renderQuestion===window.PlakoroBasicChoices.renderQuestion'),true);
assert(!run('nativeSetupState().firstOptions.some(o=>o.value===\'random\')'));
assert.equal(run('nativeFirst()'),0);
run(`leagueSetup={phase:'privacy',first:'random',trainer:0,selections:[[],[]]};battleFormat='leagueSingle';`);
assert.equal(run('leagueSetupProps().first'),'0');
assert.equal(run('nativeDiceSetupError()'),'');
assert.equal(run('enrichLoad({pokemon:"Bulbasaur",options:[]},0,-1).showDice'),false);
b.battle();click('attack',0);
let html=run('renderAttack()');
assert.match(html,/physical Enekoro/);assert.match(html,/Move only/);assert.match(html,/Energy Shortage/);assert.match(html,/Technique failed/);
assert(!/data-action="pd-|die3d|tray__dice/.test(html));
for(const action of ['pd-roll','pd-die','pd-character','pd-char-reroll','pd-physical','pd-continue','pd-resolve'])click(action,0);
assert.equal(run('battle.diceSession'),null);
const before=json('battle.fighters.map(f=>f.hp)');click('outcome',-1);
assert.equal(run('battle.phase'),'turn');assert(run('!!battle.handoff'));assert(run('battle.fighters[1].hp')<before[1]);
const after=json('battle.fighters.map(f=>f.hp)');click('undo');assert.deepEqual(json('battle.fighters.map(f=>f.hp)'),before);
b.battle();click('attack',0);click('fail');assert.equal(run('battle.fighters[1].hp'),1000);assert(run('battle.fighters[0].lastMoveFailed'));
// Physical energy counts stay unanswered until entered, even with an old tray.
b.battle();run(`battle.fighters[0].moves=[{name:'Count',code:'COUNT',image:'test.png',type:'normal',energy:[],baseDamage:0,effect:'This attack does 10 damage for each {G} rolled.',outcomes:[]}];`);click('attack',0);click('outcome',-1);
assert.equal(run('battle.pending.questions[0].kind'),'count');assert.equal(run('battle.fighters[1].hp'),1000);assert.match(run('renderAttack()'),/effectCount/);
click('answer',0,'4');assert.equal(run('battle.fighters[1].hp'),960);
// All Basic choice kinds use their original options and handler validation.
for(const [kind,options]of [['orientation',['standing','back']],['barrier',['standing','left']],['side-shield',['left','right']],['ban',['TEST']],['force-move',['TEST']],['notice',[]],['evolution',[0]]]){
 b.battle();run(`battle.fighters[1].moves=[{name:'Test',code:'TEST',image:'test.png',type:'normal',baseDamage:0,outcomes:[]}];battle.phase='resolve';battle.selectedMove=0;battle.pending=buildOutcome(battle.fighters[0],battle.fighters[1],selectedBattleMove(),-1);battle.pending.questions=[{kind:${JSON.stringify(kind)},title:'Choose',options:${JSON.stringify(options)},remaining:1}];`);
 assert.match(run('renderQuestion()'),/Choose/);
 for(const option of options)assert(run('renderQuestion()').includes('data-value="'+option+'"'));
}
// Repeating attacks, blocked/fixed orientations, and physical SWITCH pickers.
b.battle();run(`battle.fighters[0].moves=[{name:'Repeat',code:'REP',image:'test.png',type:'normal',energy:[],baseDamage:10,effect:'You may use this move up to twice during your turn.',outcomes:[]}];`);click('attack',0);click('outcome',-1);assert.equal(run('battle.phase'),'repeatChoice');click('repeat-yes');assert.equal(run('battle.phase'),'resolve');assert(!/data-action="pd-roll"/.test(run('renderAttack()')));click('outcome',-1);assert.equal(run('battle.fighters[1].hp'),980);
b.battle();run(`battle.fighters[0].moves[0]={...battle.fighters[0].moves[0],code:'TESTOR',image:'test-or.png',outcomes:[{orientations:['standing'],text:'Standing effect'},{orientations:['back'],text:'Back effect'}]};battle.fighters[0].fixedOrientation='standing';`);click('attack',0);
assert.match(run('renderAttack()'),/data-index="1" disabled/);click('outcome',1);assert.equal(run('battle.phase'),'resolve');assert.equal(run('battle.pending'),null);
let physicalHtml='',physicalPick=null;const host={set innerHTML(v){physicalHtml=v},addEventListener(_,fn){this.fn=fn}};b.PD.renderCharacter(host,'Pikachu',v=>{physicalPick=v});assert.equal((physicalHtml.match(/data-stream-orientation=/g)||[]).length,6);assert(!/Random|Shake|pd-character/.test(physicalHtml));host.fn({target:{closest:()=>({dataset:{streamOrientation:'standing'}})}});assert.equal(physicalPick,'standing');
assert.equal(saved.get('plakoro-advanced-battle-state-v1'),'{"untouched":true}');assert.equal(saved.get('plakoro-advanced-loadout-slots-v1'),'{"untouched":true}');
const advanced=boot(false);assert.equal(advanced.run('BATTLE_KEY'),'plakoro-advanced-battle-state-v1');assert.match(advanced.run('renderHome()'),/href="stream.html" target="_top"/);assert.equal(advanced.run('chooseOutcome===window.PlakoroBasicChoices.chooseOutcome'),false);
console.log('PASS: physical-only enforcement, Basic engine and every choice kind, counts, failure, repeat, restrictions, SWITCH, handoffs, undo, separate saves, and unchanged Advanced mode.');
require('./check-battle-animations.cjs');
}
