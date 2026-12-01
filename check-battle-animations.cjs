const assert=require('node:assert/strict');
const {boot}=require('./check-stream-tracker.cjs');
for(const physical of [true,false]){
 const b=boot(false,new Map(),{}),{run,click,advance}=b;
 b.battle();run(`battle.fighters[0].diceOptional=${physical};battle.fighters[1].hp=battle.fighters[1].maxHp=100;battle.fighters[0].moves=[{name:'Strike',code:'ANIM',image:'anim.png',energy:[],type:'normal',baseDamage:90,effect:'',outcomes:[]}];`);
 click('attack',0);click('outcome',-1);
 assert.equal(run('battle.fighters[1].hp'),10,'damage committed once');assert(run('!!battlePresentation'));
 assert.match(b.stage.innerHTML,/Attack result/);assert(!b.stage.innerHTML.includes('· Ready'));
 assert.match(b.stage.innerHTML,/scene__mon--opp battle-hit/);assert(!/scene__mon--me battle-hit/.test(b.stage.innerHTML));
 const bar=b.nodes.get('.hpbox--opp .gbar__fill');assert.equal(bar.style.width,'100%');
 advance(350);assert(parseFloat(bar.style.width)<100&&parseFloat(bar.style.width)>10);assert.equal(bar.style.background,'var(--hp-mid)');
 advance(700);assert.equal(parseFloat(bar.style.width).toFixed(0),'10');assert.equal(bar.style.background,'var(--hp-lo)');
 assert(run('!!battlePresentation'),'result remains visible at the end of HP motion');
 advance(450);assert.equal(run('battlePresentation'),null);assert.match(b.stage.innerHTML,/· Ready/);
 assert.equal(run('battle.fighters[1].hp'),10);
 // Healing moves the bar upward without making either sprite blink.
 b.battle();run(`battle.fighters[0].hp=10;battle.phase='resolve';battle.selectedMove=0;battle.pending=buildOutcome(battle.fighters[0],battle.fighters[1],selectedBattleMove(),-1);battle.pending.damage=0;battle.pending.heal=90;commitOutcome(false);`);
 assert.equal(run('battle.fighters[0].hp'),100);assert.equal(run('battlePresentation.hit'),false);assert(!b.stage.innerHTML.includes('scene__mon--opp battle-hit'));
 const heal=b.nodes.get('.hpbox--me .gbar__fill');const start=parseFloat(heal.style.width);advance(350);assert(parseFloat(heal.style.width)>start);advance(700);assert.equal(heal.style.background,'var(--hp-hi)');advance(450);
 // A failure or fully prevented attack never triggers blinking.
 b.battle();click('attack',0);click('fail');assert.equal(run('battlePresentation.hit'),false);assert.equal(run('battle.fighters[1].hp'),1000);advance(1500);
 b.battle();run(`battle.fighters[1].incomingSet=0`);click('attack',0);click('outcome',-1);assert.equal(run('battlePresentation.hit'),false);advance(1500);
 // KO results finish animating before the winner screen appears.
 b.battle();run(`battle.fighters[1].hp=5`);click('attack',0);click('outcome',-1);assert.equal(run('battle.phase'),'winner');assert.match(b.stage.innerHTML,/Attack result/);advance(1500);assert.match(b.stage.innerHTML,/Battle complete/);
 // Undo cancels the timer; a stale callback cannot advance the restored battle.
 b.battle();const original=run('battle.fighters[1].hp');click('attack',0);click('outcome',-1);click('undo');assert.equal(run('battlePresentation'),null);assert.equal(run('battle.fighters[1].hp'),original);advance(2000);assert.equal(run('battle.fighters[1].hp'),original);assert.equal(run('battle.phase'),'turn');
 // The engine can save the resolved turn while the presentation is in flight.
 b.battle();click('attack',0);click('outcome',-1);const stored=JSON.parse(b.saved.get(run('BATTLE_KEY')));assert.equal(stored.fighters[1].hp,run('battle.fighters[1].hp'));assert.equal(stored.battlePresentation,undefined);
}
const reduced=boot(false,new Map(),{reduced:true});reduced.battle();reduced.click('attack',0);reduced.click('outcome',-1);assert.equal(reduced.run('battlePresentation.hit'),false);assert.equal(reduced.run('battlePresentation.progress'),1);reduced.advance(450);assert.equal(reduced.run('battlePresentation'),null);
console.log('PASS: damage blinking only, sliding HP and threshold colors, healing, failed/blocked attacks, deferred handoff and KO, undo cancellation, saved results, reduced motion, and Advanced with physical or configured dice.');
