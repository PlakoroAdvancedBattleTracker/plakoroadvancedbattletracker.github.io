/* Run before state is loaded, including inside the PokéDices srcdoc frame. */
window.PLAKORO_STREAM_TRACKER = parent.PLAKORO_STREAM_TRACKER === true || /(?:^|\/)stream\.html$/.test(parent.location.pathname);
function trackerStorageKey(key) {
 return window.PLAKORO_STREAM_TRACKER ? key.replace('plakoro-advanced-', 'plakoro-stream-') : key;
}
if (window.PLAKORO_STREAM_TRACKER) {
 const digitalActions = new Set(['pd-roll', 'pd-die', 'pd-character', 'pd-char-reroll', 'pd-orientation', 'pd-physical', 'pd-continue', 'pd-resolve', 'pd-fail']);
 document.addEventListener('click', event => {
  if (!digitalActions.has(event.target.closest('[data-action]')?.dataset.action)) return;
  event.preventDefault(); event.stopImmediatePropagation();
 }, true);
}
