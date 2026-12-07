/* sheet registry: each sheet module exports { render(arg) → html, mount?(el,arg), unmount?(el), cls? } */
import player from './player.js';
import manager from './manager.js';
import identity from './identity.js';
import search from './search.js';
import menu from './menu.js';
import stat from './stat.js';   /* a stat of the Stats tab: the league ranked, swipe to the next (wave 8) */
export const SHEETS = { player, manager, identity, search, menu, stat };
