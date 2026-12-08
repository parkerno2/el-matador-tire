/* Stat sheet: data-open="stat:<id>" (wave 8, 6 Dec 2026), an id of src/data/insights.js BOARD. Like the player sheet it
   slides up and a swipe down closes it (main.js); a swipe sideways, the arrows or the arrow keys move to the previous or
   next stat of the same group, in place: the sheet stays open, its body is redrawn and it scrolls back to the top. The
   stat on show is held here while the sheet is open (a data refresh redraws that one, not the one it opened on) and
   forgotten when it closes. The body is src/pages/stats/views.js sheet(); its styles src/css/23-stats.css.
   The open rows (wave 11b, 8 Dec 2026): a manager's row is a button that shows or hides what his figure is made of,
   in place (toggle): its aria-expanded and its lines' hidden flip, nothing is redrawn, nothing scrolls, so the sheet
   never moves; more than one can be open. The open rows are held with the stat on show (a refresh draws them open
   again) and forgotten when the sheet moves to another stat or closes. */
import { sheet, neighbours } from '../pages/stats/views.js';

const SWIPE = { far: 56, ratio: 1.5, slow: 700 };   /* px sideways, how much more sideways than down, ms at most */
let OPEN = null;   /* { el, from, id, rows: Set of the teams whose rows are open } */
const cur = arg => (OPEN && OPEN.from === arg ? OPEN.id : arg);
export const showing = () => (OPEN ? OPEN.id : null);
export const opened = () => (OPEN ? [...OPEN.rows] : []);
/* a row's button: open or close its lines in place; true when it is open after the tap */
export function toggle(btn) {
  const li = btn.parentElement, box = li && li.querySelector('.sx-bd'), t = btn.getAttribute('data-sx-row');
  const on = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', String(on));
  if (box) box.hidden = !on;
  if (li) li.classList.toggle('open', on);
  if (OPEN && t != null) { if (on) OPEN.rows.add(t); else OPEN.rows.delete(t); }
  return on;
}
/* move to the neighbour in that direction (dir -1 or 1); false at either end of the group */
export function go(el, dir) {
  if (!OPEN || OPEN.el !== el) return false;
  const N = neighbours(OPEN.id), to = dir < 0 ? N.prev : N.next;
  if (!to) return false;
  OPEN.id = to; OPEN.rows = new Set();
  const box = el.querySelector('.sx-sheet');
  const tmp = document.createElement('div'); tmp.innerHTML = sheet(to);
  const fresh = tmp.firstElementChild;
  if (!box || !fresh) return false;
  fresh.classList.add(dir < 0 ? 'sx-from-l' : 'sx-from-r');
  box.replaceWith(fresh);
  el.scrollTop = 0;
  const b = fresh.querySelector('.sx-a:not([disabled])[data-sx-go="' + (dir < 0 ? 'prev' : 'next') + '"]') || fresh.querySelector('.sx-a:not([disabled])');
  if (b && el.contains(document.activeElement) && document.activeElement.classList.contains('sx-a')) b.focus({ preventScroll: true });
  return true;
}

export default {
  cls: 'sk-stat',
  render(arg) { return sheet(cur(arg), OPEN && OPEN.from === arg ? OPEN.rows : null); },
  mount(el, arg) {
    if (!OPEN || OPEN.el !== el) OPEN = { el, from: arg, id: arg, rows: new Set() };
    if (el.__sx) return;   /* a refresh mounts again on the same sheet: the listeners are already there */
    el.__sx = true;
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-sx-go]'); if (a && !a.disabled) { go(el, a.getAttribute('data-sx-go') === 'prev' ? -1 : 1); return; }
      const r = e.target.closest('[data-sx-row]'); if (r) toggle(r);
    });
    el.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (go(el, e.key === 'ArrowLeft' ? -1 : 1)) e.preventDefault(); } });
    /* a swipe sideways: far enough, clearly more sideways than down, not a slow drag */
    let x0 = null, y0 = 0, t0 = 0;
    el.addEventListener('touchstart', e => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x0 === null) return;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) >= SWIPE.far && Math.abs(dx) > SWIPE.ratio * Math.abs(dy) && Date.now() - t0 <= SWIPE.slow) go(el, dx < 0 ? 1 : -1);
    }, { passive: true });
    el.addEventListener('touchcancel', () => { x0 = null; }, { passive: true });
  },
  unmount(el) { if (OPEN && OPEN.el === el) OPEN = null; },
};
