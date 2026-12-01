/* Exercise the assembled tracker with no network or random dice available. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/_site/',read=f=>fs.readFileSync(root+f,'utf8');
function boot(unused=false,saved=new Map(),animationOptions=null){
 const handlers=[],documentHandlers=[];
 let clock=0,sequence=0;const timers=new Map(),frames=new Map(),nodes=new Map();
 const element=()=>({style:{},innerHTML:'',textContent:'',className:'',classList:{add(){}},setAttribute(){},contains(){return true},querySelector(){return null},querySelectorAll(){return []},insertAdjacentHTML(_,html){this.innerHTML+=html},appendChild(){},remove(){},addEventListener(type,fn,capture){if(type==='click')handlers.push({fn,capture})}});
 const stage=element(),announcement=element();
 const resultHost=element();resultHost.querySelector=selector=>{if(!nodes.has(selector))nodes.set(selector,element());return nodes.get(selector)};
 const document={body:element(),documentElement:{},title:'',hidden:false,getElementById:id=>id==='stage'?stage:id==='announcement'?announcement:id==='battle-result'&&stage.innerHTML.includes('id="battle-result"')?resultHost:null,createElement:element,addEventListener(type,fn){if(type==='click')documentHandlers.push(fn)}};
 const PD={defaults:()=>Array.from({length:3},()=>[['grass'],['fire'],['water'],['lightning'],['grass','grass'],['fire','fire']]),pokemonOrder:()=>[],unmount(){}};
 const math=Object.create(Math);math.random=()=>{throw Error('This check uses physical results only')};
 const c=vm.createContext({console,Math:math,document,performance:{now:()=>clock},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},parent:{location:{pathname:'/index.html',hash:''},document,PlakoroDiceBridge:PD,addEventListener(){}},innerWidth:900,innerHeight:700,matchMedia:query=>({matches:query.includes('prefers-reduced-motion')&&!!animationOptions?.reduced}),addEventListener(){},dispatchEvent(){},getComputedStyle:()=>({getPropertyValue:()=>0}),setTimeout:(fn,delay)=>{const id=++sequence;if(animationOptions)timers.set(id,{fn,at:clock+delay});return id},setInterval:()=>0,clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>{const id=++sequence;frames.set(id,fn);return id},cancelAnimationFrame:id=>frames.delete(id),Event:class{},ChronicleSync:{maybeApply(){},start(){},status:'Ready'},PlakoroUpdates:{INTERVAL:1800000,create:()=>({asset(){},maybeApply(){},load:()=>({then(){}}),check(){}})}});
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
 const b=boot(),{run,click}=b;
 assert.equal(run('BATTLE_KEY'),'plakoro-advanced-battle-state-v1');
 assert.equal(run('BUILD_KEY'),'plakoro-advanced-multiplayer-builds-v3');
 assert.equal(run('ADV_SAVED_KEY'),'plakoro-advanced-loadout-slots-v1');
 assert(!run('renderHome()').includes('Stream Tracker'));
 assert(!run('renderHome()').includes('stream.html'));
 for(const file of ['stream-tracker.js','stream-tracker.css','stream-bootstrap.js','stream-basic.js'])assert(!fs.existsSync(root+file),'Retired runtime is not published: '+file);
 assert.match(read('stream.html'),/http-equiv="refresh" content="0;url=\.\/index.html"/);
 for(const file of ['tracker.html','pokedices/app.js']){
  assert(!read(file).includes('stream-'),'No Stream startup in '+file);
  assert(read(file).includes('battle-animations.js'));
 }
 b.battle();
 run('nativeSetupActions.physical(0,true)');assert.equal(run('players[0].diceOptional'),true);
 run('nativeSetupActions.physical(0,false)');assert.equal(run('players[0].diceOptional'),false);
 run('battle.fighters[0].diceOptional=true');click('attack',0);
 let html=run('renderAttack()');assert.match(html,/data-action="pd-physical"/);assert(!html.includes('data-action="pd-roll"'));
 click('pd-physical');assert.equal(run('battle.diceSession.physical'),true);
 click('pd-continue');assert.equal(run('battle.diceSession.phase'),'character');
 click('pd-orientation',0,'standing');click('pd-resolve');
 assert(run('battle.fighters[1].hp')<1000);assert(run('!!battle.handoff'));
 assert.equal(run('BATTLE_KEY'),'plakoro-advanced-battle-state-v1');
 console.log('PASS: Stream removed, old address redirects, Advanced saves and physical-dice toggle retained.');
 require('./check-battle-animations.cjs');
}
