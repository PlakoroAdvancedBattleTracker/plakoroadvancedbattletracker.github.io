/* Stream Tracker uses physical results and the Basic tracker's actual handlers. */
const streamHome = renderHome;
renderHome = function () {
 const html = streamHome();
 if (!window.PLAKORO_STREAM_TRACKER) return html.replace('</nav>', '</nav><a class="title__item dialog" href="stream.html" target="_top"><span class="title__name">Stream Tracker</span><span class="title__desc">Physical dice only · Basic tracker choices and resolutions</span></a>');
 return html.replace('Stream Tracker · Advanced Battle Tracker', 'Stream Tracker')
  .replace('Shared-device battles with PokéDices controls', 'Roll physical dice and select the results · Basic tracker resolutions')
  .replace('</nav>', '</nav><a class="btn" href="index.html" target="_top">Advanced Battle Tracker</a>');
};
if (window.PLAKORO_STREAM_TRACKER) {
 document.title = 'Plakoro Stream Tracker';
 parent.document.title = 'Plakoro Stream Tracker';
 document.body.classList.add('stream-tracker');
 stage.setAttribute('aria-label', 'Plakoro Stream Tracker');
 // The Basic engine asks all effect questions before committing an outcome.
 // Never infer an answer from the digital dice tray in this mode.
 chooseOutcome = window.PlakoroBasicChoices.chooseOutcome;
 commitOutcome = window.PlakoroBasicChoices.commitOutcome;
 renderQuestion = window.PlakoroBasicChoices.renderQuestion;
 const streamMoveCard = moveCard;
 moveCard = function (...args) {
  const html = streamMoveCard(...args);
  return args[1] === 'answer' ? html.replace('data-index=', 'data-value=') : html;
 };
 const streamClean = cleanPlayer;
 cleanPlayer = function (p) { const value = streamClean(p); value.diceOptional = true; return value; };
 const streamEnrich = enrichLoad;
 enrichLoad = function (...args) {
  const load = streamEnrich(...args);
  load.diceOptional = true; load.showDice = false;
  load.diceNote = (load.diceNote ? load.diceNote + ' ' : '') + 'Physical dice only. Roll your Enekoro and Characoro, then select their results.';
  return load;
 };
 nativeDiceSetupError = function () { return ''; };
 nativeSetupActions.physical = function () {};
 const streamFirst = nativeFirst;
 nativeFirst = function () { const first = streamFirst(); return first === 'random' ? 0 : first; };
 const streamSetup = nativeSetupState;
 nativeSetupState = function () {
  players.forEach(p => { p.diceOptional = true; });
  const state = streamSetup();
  state.label = 'Stream Tracker · ' + state.label;
  state.firstOptions = state.firstOptions.filter(option => option.value !== 'random');
  if (!state.firstOptions.some(option => option.value === state.first)) state.first = state.firstOptions[0]?.value;
  return state;
 };
 const streamLeagueProps = leagueSetupProps;
 leagueSetupProps = function () {
  players.forEach(p => { p.diceOptional = true; });
  if (leagueSetup?.first === 'random') leagueSetup.first = '0';
  const state = streamLeagueProps(); state.title = 'Stream Tracker · ' + state.title; return state;
 };
 const streamLeagueStart = leagueStart;
 leagueStart = function () { if (leagueSetup?.first === 'random') leagueSetup.first = '0'; return streamLeagueStart(); };
 const streamBattleState = makeBattleState;
 makeBattleState = function (...args) { const value = streamBattleState(...args); value.tracker = 'stream'; return value; };
 // SWITCH uses a real Characoro too. This picker has no random-roll control.
 PD.renderCharacter = function (host, name, onPick) {
  const options = ['standing', 'handstand', 'back', 'down', 'left', 'right'];
  host.innerHTML = '<section class="dialog"><p class="dialog__text">Roll your physical Characoro. Select how it landed.</p><div class="opick opick--compact">' + options.map(o => '<button class="opick__btn" data-stream-orientation="' + o + '">' + orientations([o]) + '<span>' + o[0].toUpperCase() + o.slice(1) + '</span></button>').join('') + '</div></section>';
  host.addEventListener('click', e => { const value = e.target.closest('[data-stream-orientation]')?.dataset.streamOrientation; if (options.includes(value)) onPick(value); });
 };
 const streamBar = pdBar;
 pdBar = function (title) { return streamBar('Stream Tracker · ' + title); };
 renderAttack = function () {
  const m = selectedBattleMove(), a = battle.fighters[battle.turnIndex], t = battle.fighters[battle.targetIndex];
  if (battle.pending?.questions.length) return '<div class="pd-effect-question">' + renderQuestion() + '</div>';
  const note = [
   'Roll ' + energyDiceFor(a) + ' physical Enekoro. Count both symbols on double chips and keep earlier results when adding bonus rolls.',
   a.charBlocked ? 'Character Die unavailable.' : a.fixedOrientation ? 'Character Die: ' + a.fixedOrientation + '.' : a.chooseOrientation ? 'Choose your Character Die position.' : 'Roll your physical Characoro, then choose its matching effect below.',
   a.rerolls ? 'You may reroll your physical Character Die ' + a.rerolls + ' time(s).' : '',
   a.rerollEnergy ? 'Opponent chooses ' + a.rerollEnergy + ' Energy Dice for you to reroll.' : '',
   battle.repeat ? 'Roll again · ' + (battle.chain?.hits || 0) + ' hit(s) · ' + (battle.chain?.total || 0) + ' damage.' : ''
  ].filter(Boolean).map(esc).join('<br>');
  return '<section class="card stream-resolution" role="region" aria-label="Resolve ' + esc(m.name) + '"><h2>' + esc(a.pokemon) + ' used ' + esc(m.name) + '</h2><p>' + note + '</p><h3>Skill successful · Character check</h3><div class="stream-outcomes">' +
   btn('outcome', eSymbol(m.type) + '<span>' + (m.requiredOrientations ? 'Character Die missed<br><small>(move failed)</small>' : 'Move only<br><small>(no Character Die effect)</small>') + '</span><strong>' + (m.requiredOrientations ? '×' : visibleDamage(a, t, m)) + '</strong>', 'btn stream-outcome', 'data-index="-1"') +
   m.outcomes.map((o, i) => btn('outcome', orientations(o.orientations) + '<span>' + rich(o.text) + '</span>', 'btn stream-outcome', 'data-index="' + i + '" ' + (orientationAllowed(a, o.orientations) ? '' : 'disabled'))).join('') +
   '</div><div class="stream-failure"><strong>Energy Shortage</strong>' + btn('fail', 'Technique failed', 'btn') + btn('cancel-attack', 'Return', 'btn', battle.repeat ? 'disabled' : '') + '</div></section><section class="pd-move-detail"></section>';
 };
 const streamBoard = renderBoard;
 renderBoard = function () {
  let html = streamBoard();
  if (battle.phase === 'repeatChoice') html = html.replace('Use this move again?', 'Use this move again?<br>' + (battle.chain?.hits || 0) + ' use(s) completed · ' + (battle.chain?.total || 0) + ' total damage').replace('Use again', 'Roll again').replace('End turn</button>', 'Finish turn</button>');
  return html;
 };
 players.forEach(p => { p.diceOptional = true; });
 if (battle) { battle.tracker = 'stream'; battle.diceSession = null; saveBattle(); }
}
render();
