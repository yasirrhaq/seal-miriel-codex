// Builds public/data/ from the codex dump (../seal-codex-data) and the Miriel archive (../seal-miriel).
// Merge rule: Miriel wins wherever it has a record (names, levels, prices, stats, descriptions,
// icons, Bale stats and drops); the codex fills everything Miriel lacks.
// Usage: node scripts/build-data.mjs [codexDir] [mirielDir]
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODEX = resolve(process.argv[2] ?? join(root, '../seal-codex-data'));
const MIRIEL = resolve(process.argv[3] ?? join(root, '../seal-miriel'));
const OUT = join(root, 'public/data');

const read = p => JSON.parse(readFileSync(p, 'utf8'));
const cx = name => read(join(CODEX, name + '.json'));
const mr = p => read(join(MIRIEL, p));
const write = (name, data) => {
    mkdirSync(dirname(join(OUT, name)), { recursive: true });
    writeFileSync(join(OUT, name), JSON.stringify(data));
};
const push = (map, key, value) => (map[key] ??= []).push(value);
const uniq = list => [...new Set(list)];
const prune = obj => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== 0 && v !== '' && !(Array.isArray(v) && !v.length)));

for (const dir of [CODEX, MIRIEL]) if (!existsSync(dir)) throw new Error('missing source dir ' + dir);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const JOBS = { 0: 'Beginner', 1: 'Warrior', 2: 'Knight', 3: 'Jester', 4: 'Mage', 5: 'Priest', 6: 'Craftsman', 7: 'Game Master', 8: 'Vagabond', 9: 'Hunter', 11: 'Berserker', 12: 'Renegade', 13: 'Assassin', 14: 'Ice Wizard', 15: 'Templar', 16: 'Demolitionist', 19: 'Archer', 21: 'Swordmaster', 22: 'Defender', 23: 'Gambler', 24: 'Fire Wizard', 25: 'Apostle', 26: 'Artisan', 29: 'Gunner', 31: 'Cook', 131: 'Chef', 231: 'Food Fighter', 1011: 'Hellbringer', 1012: 'Gladiator', 1013: 'Shadow Dancer', 1014: 'Frostlord', 1015: 'Crusader', 1016: 'Devastator', 1019: 'Windrunner', 1021: 'Bloodreaver', 1022: 'Paladin', 1023: 'High Roller', 1024: 'Pyromancer', 1025: 'Lightbringer', 1026: 'Warforger', 1029: 'Sharpshooter', 1131: 'Feastmaster', 1231: 'Grill Slayer' };
const MIRIEL_STATS = { damage: 'Damage', magic_power: 'Magic Power', defense: 'Defense', attack_speed: 'Attack Speed', critical_rate: 'Critical', evasion_rate: 'Evasion', movement_speed: 'Moving Speed' };
const CODEX_STATS = { atk: 'Damage', mag: 'Magic Power', def: 'Defense', spd: 'Attack Speed' };
const titleCase = s => s.replace(/(^|[\s_-])(\w)/g, (_, a, b) => (a ? ' ' : '') + b.toUpperCase());

// ---------- items ----------
const codexItems = cx('items');
const codexDesc = cx('item_desc');
const mirielIndex = new Map(mr('drop-finder/items.json').items.map(x => [x.id, x]));
const mirielDetail = new Map();
for (const f of readdirSync(join(MIRIEL, 'drop-finder/item-details')))
    for (const [id, d] of Object.entries(mr('drop-finder/item-details/' + f))) mirielDetail.set(+id, d);

const iconsMeta = read(join(CODEX, 'assets/icons/manifest.json'));

// Some Miriel atlas cells are empty; those items fall back to the codex sprite.
// Minimal decoder for the atlases' format only: 8-bit RGBA, non-interlaced PNG.
const atlasAlpha = new Map();
function loadAtlas(file) {
    const b = readFileSync(join(MIRIEL, 'drop-finder/icons', file));
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    if (b[24] !== 8 || b[25] !== 6 || b[28] !== 0) throw new Error(`${file}: expected 8-bit RGBA non-interlaced PNG`);
    const idat = [];
    for (let p = 8; p < b.length;) {
        const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8);
        if (type === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + len));
        p += 12 + len;
    }
    const raw = inflateSync(Buffer.concat(idat));
    const stride = w * 4, px = Buffer.alloc(stride * h);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= 4 ? px[y * stride + x - 4] : 0, up = y ? px[(y - 1) * stride + x] : 0, ul = y && x >= 4 ? px[(y - 1) * stride + x - 4] : 0;
            const pa = Math.abs(up - ul), pb = Math.abs(a - ul), pc = Math.abs(a + up - 2 * ul);
            const pred = [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : ul][f];
            px[y * stride + x] = (row[x] + pred) & 255;
        }
    }
    return { w, h, px };
}
function cellEmpty(file, cell) {
    if (!atlasAlpha.has(file)) atlasAlpha.set(file, loadAtlas(file));
    const { w, h, px } = atlasAlpha.get(file);
    const x0 = (cell % 16) * 32, y0 = Math.floor(cell / 16) * 32;
    if (x0 + 32 > w || y0 + 32 > h) return true;
    for (let y = y0; y < y0 + 32; y++) for (let x = x0; x < x0 + 32; x++) if (px[(y * w + x) * 4 + 3]) return false;
    return true;
}
// self-check: Dusk Shield's cell has pixels; a decoder bug would otherwise silently drop icons
if (cellEmpty('itemicon1.png', 217)) throw new Error('PNG decoder self-check failed: itemicon1.png cell 217 reads as empty');
// same item under one id? Names are translated differently ("Bat Wings" / "Bat's Wings"), so one shared word is enough;
// no shared word means Miriel uses the id for another item ("Bundle ... Wing" / "Hellscream Core")
const nameWords = n => new Set(String(n ?? '').toLowerCase().replace(/'s\b/g, '').split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !['the', 'item', 'unknown'].includes(w)));
const sameName = (a, b) => { const x = nameWords(b); return [...nameWords(a)].some(w => x.has(w)); };
const items = new Map();
for (const c of codexItems) {
    items.set(c.i, prune({
        i: c.i, n: c.n, c: c.c, s: c.s, lv: c.lv, fame: c.fame, buy: c.buy, sell: c.sell, set: c.set, rq: c.rq,
        job: c.job !== undefined ? [JOBS[c.job] ?? 'Class ' + c.job] : undefined,
        st: prune(Object.fromEntries(Object.entries(CODEX_STATS).map(([k, label]) => [label, c[k]]))),
        im: c.ic && Math.floor(c.ic / iconsMeta.perSheet) < iconsMeta.sheets ? ['icons/sheet' + (Math.floor(c.ic / iconsMeta.perSheet) + 1) + '.webp', c.ic % iconsMeta.perSheet] : undefined,
        src: 'codex',
    }));
}
for (const [id, m] of mirielIndex) {
    const d = mirielDetail.get(id) ?? {};
    // Miriel wins: codex fields only fill gaps when the codex id is the same item
    const same = items.has(id) && sameName(m.name, items.get(id).n);
    const base = same ? items.get(id) : { i: id, c: titleCase(m.category), s: titleCase(m.category) };
    const stats = d.stats ? prune(Object.fromEntries(Object.entries(MIRIEL_STATS).map(([k, label]) => [label, d.stats[k]]))) : base.st;
    items.set(id, prune({
        ...base, n: m.name, lv: m.level, sell: m.sell, buy: d.buy ?? base.buy, fame: d.fame ?? base.fame,
        job: m.jobs?.length ? m.jobs : base.job, st: stats,
        im: m.icon !== null && m.atlas && !cellEmpty(m.atlas, m.icon % 256) ? ['micons/' + m.atlas, m.icon % 256] : base.im,
        src: same ? 'miriel+codex' : 'miriel',
    }));
}
const itemList = [...items.values()].sort((a, b) => a.i - b.i);
// list fields stay in items.json; the rest (stats, prices, description) goes in 1000-id buckets loaded per item
const LIST_KEYS = ['i', 'n', 'c', 's', 'lv', 'job', 'im'];
write('items.json', itemList.map(it => Object.fromEntries(LIST_KEYS.filter(k => k in it).map(k => [k, it[k]]))));
const opts = cx('item_options');
const details = {};
for (const it of itemList) {
    const rest = Object.fromEntries(Object.entries(it).filter(([k]) => !LIST_KEYS.includes(k)));
    // Miriel wins: an item Miriel has keeps its own description (even none); the same id can be another item in the codex
    const text = mirielIndex.has(it.i) ? mirielDetail.get(it.i)?.description || undefined : codexDesc[it.i];
    const o = it.src === 'miriel' ? undefined : opts.items[it.i];
    // codex option columns, only the ones it marks verified
    const opt = o?.o ? prune(Object.fromEntries(opts.order.map((k, n) => [k, opts.labels[k].verified ? o.o[n] : 0])
        .filter(([, v]) => v).map(([k, v]) => [opts.labels[k].name + (opts.labels[k].unit === '%' ? ' %' : ''), v]))) : undefined;
    (details[Math.floor(it.i / 1000)] ??= {})[it.i] = prune({ ...rest, d: text, opt, rk: o?.rk });
}
for (const [b, d] of Object.entries(details)) write(`items/${b}.json`, d);

// ---------- maps / spawns / gates ----------
const codexMaps = cx('maps');
const spawns = cx('spawns');
const gates = cx('gates');
const extraMons = cx('map_monsters_extra');
const monMaps = {};
for (const [mapId, sp] of Object.entries(spawns)) for (const mon of Object.keys(sp.s ?? {})) push(monMaps, mon, +mapId);
for (const [mapId, list] of Object.entries(extraMons)) for (const { id } of list) push(monMaps, id, +mapId);
const npcPlaces = {};
const maps = codexMaps.map(m => {
    for (const n of m.npcs ?? []) push(npcPlaces, n.id, [m.i, n.p ?? []]); // p = list of [x, y] spots on that map
    const sp = spawns[m.i] ?? {};
    return prune({
        i: m.i, n: m.n, k: gates[m.i]?.k, img: sp.img,
        mons: uniq([...Object.entries(sp.s ?? {}).map(([id, pts]) => +id), ...(extraMons[m.i] ?? []).map(x => x.id)]),
        cnt: prune(Object.fromEntries(Object.entries(sp.s ?? {}).map(([id, pts]) => [id, pts.length]))),
        npcs: uniq((m.npcs ?? []).map(n => n.id)),
        gates: (gates[m.i]?.g ?? []).map(g => prune({ n: g.n, to: g.to, lv: g.lv })),
    });
});
write('maps.json', maps);
// spawn/NPC points per map, in the 512 x 512 pixel space of its minimap/terrain image; loaded when a map opens
for (const m of codexMaps) {
    const sp = spawns[m.i];
    if (!sp?.img) continue;
    write(`spawns/${m.i}.json`, prune({
        mons: sp.s, places: sp.p,
        npcs: (m.npcs ?? []).filter(n => n.p?.length).map(n => [n.id, n.p]),
    }));
}

// ---------- monsters + drops ----------
const codexDrops = cx('drops');
const defeat = cx('defeat_drops');
const extra = cx('extra_drops');
const monImg = cx('monster_images');
const kinds = cx('monster_kinds');
const DROP_GROUP = { m: 'Materials', c: 'Consumables', e: 'Equipment' };
const bales = new Map(mr('drop-finder/bales.json').bales.map(b => [b.id, b]));
const tiers = mr('site/data/drop_info.json').tiers;
const monsters = cx('monsters').map(c => {
    const b = bales.get(c.i);
    let drops;
    if (b) {
        drops = tiers.map((t, n) => [t, b.drops.filter(d => d.tier === n).map(d => d.id)]).filter(([, ids]) => ids.length);
    } else {
        drops = Object.entries(codexDrops[c.loot] ?? {}).map(([k, ids]) => [DROP_GROUP[k] ?? k, ids]);
        if (extra.mon?.[c.i]) drops.push(['Special', extra.mon[c.i]]);
    }
    // codex extras only for codex-only monsters; a Miriel Bale shows Miriel's own list unmixed
    if (defeat[c.i] && !b) drops.push(['On defeat', defeat[c.i].map(([id]) => id)]);
    return prune({
        i: c.i, n: b?.name ?? c.n, lv: b?.level ?? c.lv, hp: b?.hp ?? c.hp, atk: c.atk, def: c.def, exp: c.exp, eva: c.eva, el: c.el,
        k: kinds[c.i]?.k, gi: kinds[c.i]?.it, img: monImg[c.i], maps: uniq(monMaps[c.i] ?? []), mmaps: b?.maps, drops,
        src: b ? 'miriel+codex' : 'codex',
    });
});
write('monsters.json', monsters);

// ---------- npcs + shops ----------
const shops = cx('shops');
const npcImg = cx('npc_images');
const npcKinds = cx('npc_kinds');
// Miriel's npc_shops (seller lists + which NPC uses which seller) win; codex shop lists fill sellers Miriel lacks
const mShops = mr('site/data/npc_shops.json');
write('npcs.json', cx('npcs').map(n => {
    const seller = mShops.npcs?.[n.i]?.seller ?? n.shop;
    const miriel = seller != null ? mShops.sellers?.[seller] : null;
    const list = (miriel ?? (seller != null ? shops[seller] : null) ?? []).filter(Boolean);
    return prune({
        i: n.i, n: n.n, lv: n.lv, hp: n.hp, img: npcImg[n.i], k: npcKinds[n.i]?.k,
        shop: list.length ? list : undefined, shopSrc: list.length ? (miriel ? 'miriel' : 'codex') : undefined, at: npcPlaces[n.i],
    });
}));

// ---------- skills ----------
const skillDetail = cx('skills_detail');
write('skills.json', cx('skills').map(s => {
    const d = skillDetail[s.i] ?? {};
    return prune({
        i: s.i, n: s.n, j: s.j, d: s.d, req: d.req_lv, max: d.max_lv, icon: d.icon, type: d.skill_type, el: d.element,
        pre: d.prereq ? [d.prereq.id, d.prereq.lv] : undefined,
        lv: (d.levels ?? []).map(l => prune({ lv: l.lv, req: l.req_lv, ap: l.ap, cd: l.cooldown, dur: l.duration, rng: l.range, dmg: l.damage_pct, text: l.text })),
    });
}));

// skill tree (skill.edt + skilltree_N.men): per skill [maxLv, prereq skill, prereq level, char level per skill level, SP per level];
// per job the in-game board slots (top-left of a 32 px icon) and the tree's bounding box
const tree = cx('skilltree');
write('skilltree.json', {
    rec: Object.fromEntries(Object.entries(tree.skills).map(([id, [, max, pre, preLv, lv, sp]]) => [id, [max, pre, preLv, lv, sp]])),
    jobs: tree.ui.jobs,
});

// ---------- quests: slim index + full records bucketed by 100 ----------
const quests = cx('quests');
write('quests.json', quests.map(q => prune({ i: q.i, n: q.n, t: q.t, flag: q.flag, lv: q.lv?.[0], giver: q.giver, maps: q.maps })));
const qb = {};
for (const q of quests) (qb[Math.floor(q.i / 100)] ??= []).push(q);
for (const [b, list] of Object.entries(qb)) write(`quests/${b}.json`, list);

// main story in play order: edges from `pre` ({q}) and `next` between main quests, Kahn's sort by journal flag
const mains = new Map(quests.filter(q => q.t === 'main').map(q => [q.i, q]));
const after = new Map([...mains.keys()].map(id => [id, new Set()]));
for (const q of mains.values()) {
    for (const p of q.pre ?? []) if (mains.has(p.q)) after.get(p.q).add(q.i);
    for (const n of q.next ?? []) if (mains.has(n)) after.get(q.i).add(n);
}
const indeg = new Map([...mains.keys()].map(id => [id, 0]));
for (const set of after.values()) for (const id of set) indeg.set(id, indeg.get(id) + 1);
const byFlag = (a, b) => (mains.get(a).flag ?? 1e9) - (mains.get(b).flag ?? 1e9) || a - b;
const order = [], ready = [...indeg].filter(([, d]) => !d).map(([id]) => id).sort(byFlag);
while (ready.length) {
    const id = ready.shift();
    order.push(id);
    for (const n of after.get(id)) if (indeg.set(n, indeg.get(n) - 1).get(n) === 0) { ready.push(n); ready.sort(byFlag); }
}
for (const id of [...mains.keys()].sort(byFlag)) if (!order.includes(id)) order.push(id); // caught in a cycle
// separate storylines = connected groups of linked quests; unlinked entries are listed apart, not guessed into order
const group = new Map([...mains.keys()].map(id => [id, id]));
const findG = id => (group.get(id) === id ? id : (group.set(id, findG(group.get(id))), group.get(id)));
for (const [a, set] of after) for (const b of set) group.set(findG(a), findG(b));
const linked = new Set([...after].flatMap(([a, set]) => (set.size ? [a, ...set] : [])));
const storyRow = id => {
    const q = mains.get(id);
    return prune({
        i: q.i, n: q.n, ch: q.alt?.replace(/\u0001/g, '…'), lv: q.lv, giver: q.giver, maps: q.maps, how: q.how, rw: q.rw,
        pre: (q.pre ?? []).map(p => p.q).filter(x => mains.has(x)), next: [...after.get(id)],
    });
};
const lines = new Map();
for (const id of order) if (linked.has(id)) {
    const g = findG(id);
    if (!lines.has(g)) lines.set(g, []);
    lines.get(g).push(storyRow(id));
}
const minLv = l => Math.min(...l.map(q => q.lv?.[0] ?? Infinity));
// Episode 2 = everything reachable from "Part 1 Ending"; the rest of that storyline is Episode 1
const p1 = [...mains.values()].find(q => q.n === 'Part 1 Ending')?.i;
const ep2 = new Set();
const walk = id => { for (const n of after.get(id) ?? []) if (!ep2.has(n)) { ep2.add(n); walk(n); } };
if (p1) walk(p1);
const sortedLines = [...lines.values()].sort((a, b) => minLv(a) - minLv(b) || byFlag(a[0].i, b[0].i));
for (const l of sortedLines) if (p1 && l.some(q => q.i === p1)) {
    for (const q of l) q.ep = ep2.has(q.i) ? 2 : 1;
    // nothing in Episode 1 depends on Episode 2, so Episode 1 first is still a valid play order
    l.sort((a, b) => a.ep - b.ep);
}
write('story.json', { lines: sortedLines, loose: order.filter(id => !linked.has(id)).map(storyRow) });

// ---------- dungeons: instance/raid/dungeon maps with monsters, bosses, rewards, missions, entries ----------
const DUNGEON_KINDS = /Dungeon|Instance|Raid|dimension|Survival/i;
const NOT_A_FIGHT = new Set(['trap', 'effect', 'circle', 'fire', 'box', 'gather']);
const monById = new Map(monsters.map(m => [m.i, m]));
const fighter = id => {
    const m = monById.get(id);
    return m && !NOT_A_FIGHT.has(kinds[id]?.k) && !/^\[Stealth\]|Trap_|Magic Circle|Sound Effect/i.test(m.n);
};
const missionsByMap = {};
for (const q of quests) for (const s of q.steps ?? []) if (s.k === 'dungeon' && s.map) push(missionsByMap, s.map, q.i);
const entries = {};
for (const m of maps) for (const g of m.gates ?? []) if (g.to !== m.i) push(entries, g.to, prune({ from: m.i, lv: g.lv, n: g.n }));
// entry requirements from Miriel NPC talk: rows of the entry NPC/gate named in the codex gate list, or
// level-gated apply rows that name the dungeon ("Apply for standard Alcanez (Level 150-185)")
const talkRows = mr('drop-finder/quests.json').rows;
const questByFlag = new Map(quests.filter(q => q.flag).map(q => [q.flag, q.i]));
const isExit = n => /^(exit|to outside|leave)/i.test(n ?? '');
function entryReqs(family, gateNames) {
    const token = family.split(/[\s']/)[0];
    const seen = new Set();
    return talkRows.filter(r => {
        const who = r.npcs?.[0]?.name;
        if (isExit(who) || isExit(r.title)) return false;
        const byGate = gateNames.has(who) && (r.warp || r.require?.levelMin);
        const byName = r.warp && token.length >= 6 && /lv|level/i.test(r.title ?? '') && new RegExp(token, 'i').test(r.title ?? '');
        return byGate || byName;
    }).map(r => prune({
        npc: r.npcs?.[0]?.id || undefined, who: r.npcs?.[0]?.name, t: r.title,
        lvMin: r.require?.levelMin, lvMax: r.require?.levelMax, fame: r.require?.fameMin, cegel: r.require?.cegelMin,
        items: (r.require?.items ?? []).map(i => [i.id, i.qty]), quest: r.require?.flag ? questByFlag.get(r.require.flag) ?? `flag ${r.require.flag}` : undefined,
    })).filter(x => (x.lvMin || x.lvMax || x.fame || x.cegel || x.items?.length || x.quest) && !seen.has(JSON.stringify(x)) && seen.add(JSON.stringify(x)));
}
write('dungeons.json', maps.filter(m => DUNGEON_KINDS.test(m.k ?? '')).map(m => {
    const fights = (m.mons ?? []).filter(fighter);
    const named = fights.filter(id => /^\[Boss\]/i.test(monById.get(id).n));
    const strongest = [...fights].sort((a, b) => (monById.get(b).hp ?? 0) - (monById.get(a).hp ?? 0)).slice(0, 3);
    return prune({
        i: m.i, n: m.n, k: m.k, img: m.img,
        family: m.n.replace(/\s*\((?:C|B|A|X Data)\)$|\s+\d+(?:st|nd|rd|th)? floor$|\s+B Map$|\s+\d+$/i, '').trim(),
        mons: fights, boss: named.length ? named : undefined, top: named.length ? undefined : strongest,
        // codex `extra.dun` reward lists are left out: unsourced and not confirmed for Miriel
        missions: uniq(missionsByMap[m.i] ?? []),
        entry: (entries[m.i] ?? []).filter(e => e.from !== m.i && !isExit(e.n)),
    });
}));
// requirements are per family (all floors share the entry NPC); attach to the first floor of each family
{
    const list = JSON.parse(readFileSync(join(OUT, 'dungeons.json'), 'utf8'));
    const fams = new Map();
    for (const d of list) if (!fams.has(d.family)) fams.set(d.family, d);
    for (const [family, first] of fams) {
        const gateNames = new Set(list.filter(d => d.family === family).flatMap(d => (d.entry ?? []).map(e => e.n)).filter(Boolean));
        const req = entryReqs(family, gateNames);
        if (req.length) first.req = req.slice(0, 8);
    }
    write('dungeons.json', list);
}

// ---------- letter quests: an item (often a monster drop) starts a quest; Miriel item quests win ----------
const journal = mr('site/data/quest_journal.json');
const letters = new Map();
for (const q of journal.itemQuests ?? []) letters.set(q.item, prune({
    item: q.item, n: q.title, d: q.pages, npc: q.npc,
    steps: (q.steps ?? []).map(s => prune({ npc: s.npc, need: s.need, cegel: s.reward?.cegel, exp: s.reward?.exp, fame: s.reward?.fame, items: s.reward?.items })),
    src: 'miriel',
}));
for (const q of quests.filter(q => q.src === 'token' && q.item && !letters.has(q.item))) letters.set(q.item, prune({
    item: q.item, n: q.n, quest: q.i,
    steps: (q.v ?? []).map(v => prune({ npc: v.npcs?.[0], need: v.give, cegel: v.rw?.cegel, exp: v.rw?.exp, fame: v.rw?.fame, items: v.rw?.items })),
    src: 'codex',
}));
write('letters.json', [...letters.values()]);

// ---------- exchanges ("tukar barang"): Miriel NPC talk actions that take items and give something back ----------
// Every row is Miriel data. A row that sets a quest flag or names a quest is a quest step (one-time); a row
// that needs a flag unlocks after that quest; anything else is a plain, repeatable exchange.
// Codex rewards are used only to fill a quest step whose Miriel row has no EXP/fame/Cegel at all (tagged codex).
const questById = new Map(quests.map(q => [q.i, q]));
const exStats = { quest: 0, needsQuest: 0, plain: 0, codexFill: 0, mismatch: [] };
write('exchanges.json', talkRows
    .filter(r => r.need?.length && (r.give?.length || r.random || r.cegel > 0 || r.exp || r.fame))
    .map(r => {
        const questId = r.flag != null ? questByFlag.get(r.flag) : undefined;
        const isQuest = r.flag != null || r.quest != null;
        const needs = r.require?.flag ? questByFlag.get(r.require.flag) ?? `flag ${r.require.flag}` : undefined;
        const row = {
            npc: r.npcs?.[0]?.id || undefined, who: r.npcs?.[0]?.name, t: r.title,
            need: r.need.map(x => [x.id, x.qty]), give: (r.give ?? []).map(x => [x.id, x.qty]),
            cegel: r.cegel, exp: r.exp, fame: r.fame, random: r.random ? true : undefined,
            kind: isQuest ? 'quest' : 'exchange', quest: questId, qname: r.quest ?? undefined, needs,
        };
        isQuest ? exStats.quest++ : exStats.plain++;
        if (needs) exStats.needsQuest++;
        const rw = questId ? questById.get(questId)?.rw : null;
        if (rw && isQuest) {
            const none = !r.exp && !r.fame && !(r.cegel > 0);
            if (none && (rw.exp || rw.fame || rw.cegel)) {
                Object.assign(row, { exp: rw.exp, fame: rw.fame, cegel: rw.cegel, codexRw: true });
                exStats.codexFill++;
            } else if (!none && ((rw.fame && r.fame && rw.fame !== r.fame) || (rw.cegel && r.cegel > 0 && rw.cegel !== r.cegel))) {
                exStats.mismatch.push([r.npcs?.[0]?.name, r.title, { miriel: [r.fame, r.cegel], codex: [rw.fame, rw.cegel] }]);
            }
        }
        return prune(row);
    }));
console.log(`exchanges: ${exStats.plain} plain, ${exStats.quest} quest steps, ${exStats.needsQuest} need a quest, ${exStats.codexFill} rewards filled from codex, ${exStats.mismatch.length} fame/Cegel differ from codex`);
if (exStats.mismatch.length) console.log('  e.g.', JSON.stringify(exStats.mismatch.slice(0, 3)));

// ---------- crafting, sets, pets, boxes ----------
const outs = cx('craft_outputs');
// Miriel recipe rows (same id + same materials as the codex recipe) win: their `mix` pool lists every result
// with cumulative weights out of 1,000,000, i.e. real chances. Codex results (read from manual text) fill the rest.
const mCraft = mr('site/data/craft.json');
const matKey = m => JSON.stringify([...(m ?? [])].map(([a, b]) => [+a, +b]).sort((x, y) => x[0] - y[0] || x[1] - y[1]));
const poolOf = mix => {
    const rows = mCraft.mix?.[mix];
    if (!rows?.length) return undefined;
    const total = rows.at(-1)[1];
    return rows.map(([id, cum], n) => [id, +(((cum - (n ? rows[n - 1][1] : 0)) / total) * 100).toFixed(2)]);
};
write('crafts.json', cx('crafts').map(c => {
    const row = mCraft.rows?.[c.i];
    // Miriel keeps the main material apart in `base`; the codex list includes it
    const miriel = row && matKey([...(row.base ? [row.base] : []), ...(row.materials ?? [])]) === matKey(c.m) ? row : null;
    const pool = miriel ? poolOf(miriel.mix) : undefined;
    return prune({
        i: c.i, n: c.n, m: c.m, man: c.man,
        pool, // [[item, % chance]] from Miriel
        out: pool ? undefined : outs[c.i]?.out?.map(([id, q]) => [id, q]),
        p: pool ? undefined : outs[c.i]?.success_pct, note: pool ? undefined : outs[c.i]?.notes,
        fee: miriel?.fee ?? c.f, exp: miriel?.exp, src: miriel ? 'miriel' : 'codex',
    });
}));
write('sets.json', cx('sets'));
write('pets.json', cx('pets').map(p => prune({ i: p.i, n: p.n, kind: p.kind, lv: p.lv, fam: p.fam, gen: p.gen, d: p.d, stats: p.stats, food: p.food, eats: p.eats, evo: p.evo })));
write('chests.json', Object.fromEntries(Object.entries(cx('chests')).map(([id, [, list]]) => [id, list])));
write('consumables.json', cx('consumables'));
const refineExtra = cx('refine');
// Miriel wins: a codex refine id that Miriel has as another item (or doesn't know) isn't the same thing there
const sameItem = id => !mirielIndex.has(id) || sameName(mirielIndex.get(id).name, codexItems.find(c => c.i === id)?.n);
const refineKinds = Object.keys(opts.refineKinds).filter(k => opts.refine[k].every(l => sameItem(l.gem)));
const refineHelpers = (refineExtra.helpers ?? []).filter(h => sameItem(h.i) && !/^Unknown Item/.test(mirielIndex.get(h.i)?.name ?? ''));
console.log(`refine: kinds ${refineKinds.join(',')} of ${Object.keys(opts.refineKinds).join(',')} (other gems are other items in Miriel); cash items ${refineHelpers.length} of ${refineExtra.helpers?.length}`);
write('refine.json', {
    kinds: Object.fromEntries(refineKinds.map(k => [k, opts.refineKinds[k]])), fail: opts.failModes,
    levels: Object.fromEntries(refineKinds.map(k => [k, opts.refine[k]])),
    runes: refineExtra.runes,
    // helpers: k = refine kinds, lo/hi = current-level range (-1 = none), sp = 0 normal items only (left out by prune) / 1 special only / 3 both;
    // d = the item's Miriel description, text = the codex refine table's line for it
    helpers: refineHelpers.map(h => prune({ i: h.i, k: h.k, lo: h.lo, hi: h.hi, sp: h.sp, text: h.text, d: details[Math.floor(h.i / 1000)]?.[h.i]?.d })),
    special: refineExtra.special, manuals: refineExtra.manuals, rules: refineExtra.rules,
});
const stats = cx('stats');
write('exp.json', { maxLv: stats.maxLv, exp: stats.exp });

// ---------- game systems ----------
// cooking: Miriel gourmet recipes (skill level, ingredients, result) win; the codex adds the main dish / plate
// item and its recipe books. Miriel's other `cook` table has no field names, so it isn't used.
const mCook = mCraft.gourmet ?? {};
const cCook = new Map((cx('cook').cook ?? []).map(r => [r.r, r]));
write('cooking.json', {
    recipes: Object.entries(mCook).map(([r, x]) => prune({
        r: +r, lv: x.skill, need: x.need, out: x.result, main: cCook.get(+r)?.main, dish: cCook.get(+r)?.dish, k: cCook.get(+r)?.k, src: 'miriel',
    })).concat([...cCook.values()].filter(c => !mCook[c.r]).map(c => prune({ r: c.r, lv: c.lv, need: [...c.m, ...(c.dish ? [c.dish] : [])], out: c.o, main: c.main, k: c.k, src: 'codex' }))),
    books: cx('cook').books ?? [],
});
// fusion: Miriel's table is unlabelled numbers, so the labelled codex list is used (tagged codex in the UI)
write('fusion.json', cx('fusion'));
// fishing: Miriel bait grades/prices, rods and rules (no catch table exists in either source)
const bait = mr('site/data/fishing_bait.json');
write('fishing.json', { fields: bait.baitFields, baits: bait.baits, rods: bait.rods, rules: bait.rules });
write('arcane.json', cx('arcane'));
write('indiv.json', cx('indiv'));
write('buffs.json', cx('buffs'));
write('gems.json', cx('skill_gems'));

// ---------- assets ----------
cpSync(join(CODEX, 'assets'), OUT, { recursive: true });
cpSync(join(MIRIEL, 'drop-finder/icons'), join(OUT, 'micons'), { recursive: true });
write('version.json', { built: new Date().toISOString(), items: itemList.length, monsters: monsters.length, quests: quests.length });
console.log(`items ${itemList.length}, monsters ${monsters.length} (${bales.size} Miriel), maps ${maps.length}, quests ${quests.length}`);
