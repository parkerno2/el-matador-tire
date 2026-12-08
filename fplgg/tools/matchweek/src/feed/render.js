/* feed/render.js: Jive's selection call, the one card left from the Feed's renderer (Parker, 5 Dec 2026: the Feed is
   cut; My team's Lineup still shows the call, drawn here). mediaHTML(post) draws a post's media; only the call is left. */
import * as UI from '../ui.js';
import { esc, f1 } from './util.js';
/* a cut-out player image: the FC cutout or FPL photo (UI.faceSrcs), then nothing */
export function cut(code, cls = '', alt = '') {
  const urls = code ? UI.faceSrcs(code) : [];
  if (!urls.length) return '';
  return UI.chainImg(urls, 'class="' + cls + '" alt="' + esc(alt) + '" loading="lazy" decoding="async"', 'this.style.visibility=\'hidden\'');
}

const chalkArrow = '<svg class="ch-arw" width="42" height="30" viewBox="0 0 42 30" fill="none" style="stroke:var(--chalk-gold)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 24 C 14 26, 28 20, 36 8"/><path d="M28 9 L37 7 L37 16"/></svg>';
const PITCH = '<svg class="fjb-pitch" viewBox="0 0 358 420" preserveAspectRatio="none" aria-hidden="true"><rect x="10" y="10" width="338" height="400" rx="6"/><path d="M10 210 H348"/><circle cx="179" cy="210" r="46"/><rect x="104" y="10" width="150" height="62"/><rect x="104" y="348" width="150" height="62"/></svg>';
function call(m, post, compact) {
  const o = m.out, a = m.alt;
  const row = (l, k, r) => '<div class="jr"><span class="l">' + l + '</span><span class="m">' + k + '</span><span class="r">' + r + '</span></div>';
  const W = m.kind === 'free' ? UI.waivers() : null, onWaivers = !!(W && W.phase === 'waivers');
  const note = m.kind === 'free' ? (onWaivers ? firstName(a.name) + '’s on waivers, gaffer. Claim by ' + UI.soonWhen(W.wv) + '. Your call.' : firstName(a.name) + '’s a free agent, gaffer. Your call.') : firstName(a.name) + '’s on your bench, gaffer. Your call.';
  return '<div class="fjb">' + PITCH
    + '<div class="fjb-hd"><span class="f-mono fjb-t">SELECTION CALL</span><span class="f-mono fjb-m">GW' + m.gw + ' · ' + esc(m.pos) + '</span></div>'
    + '<div class="jc"><button class="jc-p" data-open="player:' + esc(o.code) + '"><span class="jc-f dash">' + cut(o.code, '', o.name) + '</span><b class="f-mono' + (o.name.length > 12 ? ' lng" style="--nl:' + o.name.length : '') + '">' + esc(o.name.toUpperCase()) + '</b><span class="f-mono">' + esc(o.club) + ' · in your XI</span></button>'
    + '<span class="f-chalk jc-v">v</span>'
    + '<button class="jc-p" data-open="player:' + esc(a.code) + '"><span class="jc-f gold">' + cut(a.code, '', a.name) + '</span><b class="f-mono' + (a.name.length > 12 ? ' lng" style="--nl:' + a.name.length : '') + '">' + esc(a.name.toUpperCase()) + '</b><span class="f-mono">' + esc(a.club) + ' · ' + (m.kind === 'free' ? (onWaivers ? 'on waivers' : 'free agent') : 'your bench') + '</span></button></div>'
    + '<div class="jrs">' + row(o.mins, 'MINUTES, LAST ' + o.n, a.mins) + row(o.starts, 'STARTS', a.starts) + row(Math.round(o.ps * 100) + '%', 'START CHANCE', Math.round(a.ps * 100) + '%') + row(f1(o.pts), 'PROJECTED', f1(a.pts)) + '</div>'
    + '<div class="fjb-note"><span class="f-chalk">' + esc(note) + '</span>' + chalkArrow + '</div>'
    + (compact ? '' : '<div class="fjb-btns">' + (m.kind === 'free' ? '<a class="jbtn on f-mono" href="#/team/transfers">See free-agent ' + posWord(m.pos) + '</a>' : '<a class="jbtn on f-mono" href="#/team/lineup">Open the lineup</a>')
      + '<button class="jbtn f-mono" data-fx="keep:' + esc(m.key) + '">Keep ' + esc(o.name) + '</button></div>')
    + '</div>';
}
const firstName = n => String(n).replace(/^[A-Z]\.\s?/, '');
const posWord = p => ({ GKP: 'keepers', DEF: 'defenders', MID: 'midfielders', FWD: 'forwards' }[p] || 'players');

const MEDIA = { call };

export function mediaHTML(post, compact) {
  const m = post.media; if (!m || !MEDIA[m.type]) return '';
  try { return MEDIA[m.type](m, post, compact); } catch (e) { console.error(e); return ''; }
}
