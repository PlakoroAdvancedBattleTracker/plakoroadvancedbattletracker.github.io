/* Present a committed attack before revealing the next turn or KO screen.
   HP/state are saved once by the engine; this layer only animates their display. */
let battlePresentation = null, battlePresentationCapture = false;
const battleAnimationCommit = commitOutcome;
const battleAnimationRender = render;
const battleAnimationNow = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
function battleHpColor(ratio) { return ratio > .5 ? 'var(--hp-hi)' : ratio > .2 ? 'var(--hp-mid)' : 'var(--hp-lo)'; }
function clearBattlePresentation() {
 const p = battlePresentation;
 if (!p) return;
 battlePresentation = null;
 clearTimeout(p.timer);
 if (p.frame != null) cancelAnimationFrame(p.frame);
}
function battleResultScene(p) {
 const a = p.before[p.actor], t = p.before[p.target];
 return '<section class="scene" aria-label="Attack result">' + pdHp(t, 'hpbox--opp') +
  '<div class="scene__mon scene__mon--opp' + (p.hit ? ' battle-hit' : '') + '"><span class="scene__pad"></span>' + sprite(t.pokemon, 80) + '</div>' +
  '<div class="scene__mon scene__mon--me"><span class="scene__pad"></span>' + sprite(a.pokemon, 112) + '</div>' + pdHp(a, 'hpbox--me') + '</section>';
}
function paintBattleHp(p, progress) {
 const host = $('battle-result');
 if (!host) return;
 for (const [index, side] of [[p.actor, 'me'], [p.target, 'opp']]) {
  const from = p.before[index], to = p.after[index];
  const hp = Math.round(from.hp + (to.hp - from.hp) * progress);
  const ratio = Math.max(0, Math.min(1, from.hp / from.maxHp + (to.hp / to.maxHp - from.hp / from.maxHp) * progress));
  const fill = host.querySelector('.hpbox--' + side + ' .gbar__fill');
  const meter = host.querySelector('.hpbox--' + side + ' [role="meter"]');
  const number = host.querySelector('.hpbox--' + side + ' .hpbox__num');
  if (fill) { fill.style.width = ratio * 100 + '%'; fill.style.background = battleHpColor(ratio); }
  if (meter) { meter.setAttribute('aria-valuenow', hp); meter.setAttribute('aria-valuemax', to.maxHp); }
  if (number) number.innerHTML = hp + '<small>/' + to.maxHp + '</small>';
 }
}
function finishBattlePresentation(p) {
 if (battlePresentation !== p) return;
 clearBattlePresentation();
 render();
}
function animateBattleHp(p) {
 if (battlePresentation !== p) return;
 const elapsed = battleAnimationNow() - p.started;
 const time = p.duration ? Math.min(1, Math.max(0, elapsed / p.duration)) : 1;
 p.progress = 1 - Math.pow(1 - time, 3);
 paintBattleHp(p, p.progress);
 if (time < 1) p.frame = requestAnimationFrame(() => animateBattleHp(p));
}
commitOutcome = function (failed) {
 if (battlePresentation || !battle || battle.phase !== 'resolve' || (!failed && (!battle.pending || battle.pending.questions.length))) return;
 const resolved = battle, before = battle.fighters.map(clone), actor = battle.turnIndex, target = battle.targetIndex;
 const move = selectedBattleMove();
 battlePresentationCapture = true;
 try { battleAnimationCommit(failed); } finally { battlePresentationCapture = false; }
 if (battle !== resolved || mode !== 'battle') { render(); return; }
 const after = battle.fighters.map(clone), damage = Math.max(0, before[target].hp - after[target].hp);
 const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const messages = [esc(pokemonLabel(before[actor].pokemon)) + ' used ' + esc(move.name) + '!'];
 if (failed) messages.push('But it failed!');
 else messages.push(damage ? esc(pokemonLabel(before[target].pokemon)) + ' took ' + damage + ' damage.' : 'No damage.');
 const change = after[actor].hp - before[actor].hp;
 if (change > 0) messages.push(esc(pokemonLabel(after[actor].pokemon)) + ' recovered ' + change + ' HP.');
 if (change < 0) messages.push(esc(pokemonLabel(before[actor].pokemon)) + ' lost ' + -change + ' HP.');
 if (after[actor].pokemon !== before[actor].pokemon) messages.push('Changed to ' + esc(pokemonLabel(after[actor].pokemon)) + '.');
 const p = battlePresentation = { battle: resolved, before, after, actor, target, hit: damage > 0 && !failed && !reduced, message: messages.join('<br>'), started: battleAnimationNow(), duration: reduced ? 0 : 1050, progress: reduced ? 1 : 0, frame: null, timer: null };
 render();
 animateBattleHp(p);
 p.timer = setTimeout(() => finishBattlePresentation(p), p.duration + 450);
};
render = function () {
 if (battlePresentationCapture) return;
 const p = battlePresentation;
 if (p && (battle !== p.battle || mode !== 'battle' || ui.modal || ui.preview)) clearBattlePresentation();
 if (!battlePresentation) return battleAnimationRender();
 if (!$('battle-result')) {
  nativeClearEphemeral();
  stage.innerHTML = '<div class="page solo battle-result" id="battle-result" aria-busy="true">' + pdBar('Attack result') + battleResultScene(p) + pdDialog(p.message) + '</div>';
  fitStage();
 }
 paintBattleHp(p, p.progress);
};
// Reject stale controls while the old battle scene is being presented. Menu,
// formats and undo may interrupt safely without replaying or reapplying damage.
document.addEventListener('click', event => {
 if (!battlePresentation) return;
 const action = event.target.closest('[data-action]')?.dataset.action;
 if (!action) return;
 if (['home', 'menu', 'undo', 'end-battle'].includes(action)) { clearBattlePresentation(); return; }
 event.preventDefault(); event.stopImmediatePropagation();
}, true);
render();
