import { markRaw, reactive } from 'vue';

// Lists every page needs; loaded once at start (like the codex). Details load per page.
const CORE = ['items', 'monsters', 'npcs', 'maps', 'skills', 'quests', 'crafts', 'sets', 'pets', 'chests', 'consumables'];

export const state = reactive({ ready: false, error: '', loaded: 0, total: CORE.length });
export const db = {};
export const idx = {};

const cache = {};
export function load(name) {
    return (cache[name] ??= fetch(`/data/${name}.json`)
        .then(r => {
            if (!r.ok) throw new Error(`${name}.json: HTTP ${r.status}`);
            return r.json();
        })
        .catch(e => {
            delete cache[name];
            throw e;
        }));
}

export const itemDetail = id => load(`items/${Math.floor(id / 1000)}`).then(b => b[id] ?? {});
export const questDetail = id => load(`quests/${Math.floor(id / 100)}`).then(l => l.find(q => q.i === id) ?? null);

const push = (map, key, value) => (map[key] ??= []).push(value);
const byId = list => new Map(list.map(x => [x.i, x]));

// Record types that open in the modal, keyed by URL type -> view component prefix.
export const TYPES = { items: 'Items', monsters: 'Monsters', maps: 'Maps', npcs: 'Npcs', skills: 'Skills', quests: 'Quests', crafts: 'Crafts', sets: 'Sets', pets: 'Pets' };

// Link that opens a record in the modal on top of the current page (?m=items-260).
export const modalTo = (route, type, id) => ({ path: route.path, query: { ...route.query, m: `${type}-${id}` } });

// Picture for any record: { im: [sheet, cell] } for item sprites, { src } for images, or null.
export function thumbOf(type, row) {
    if (!row) return null;
    switch (type) {
        case 'items': return row.im ? { im: row.im } : null;
        case 'pets': return thumbOf('items', idx.items.get(row.i));
        case 'sets': return thumbOf('items', row.m.map(id => idx.items.get(id)).find(x => x?.im));
        case 'crafts': return thumbOf('items', idx.items.get(row.pool?.[0]?.[0] ?? row.out?.[0]?.[0] ?? row.man?.[0]));
        case 'monsters': case 'npcs': return row.img ? { src: row.img } : null;
        case 'skills': return row.icon ? { src: row.icon } : null;
        case 'maps': return row.img ? { src: row.img } : null;
        case 'quests': return { src: 'icons/quest_scroll.png' };
        default: return null;
    }
}

export async function boot() {
    state.error = '';
    try {
        await Promise.all(CORE.map(async n => {
            db[n] = markRaw(await load(n));
            state.loaded++;
        }));
        buildIndexes();
        state.ready = true;
    } catch (e) {
        state.error = e.message;
    }
}

function buildIndexes() {
    Object.assign(idx, {
        items: byId(db.items), monsters: byId(db.monsters), npcs: byId(db.npcs), maps: byId(db.maps),
        skills: byId(db.skills), quests: byId(db.quests), crafts: byId(db.crafts), sets: byId(db.sets.sets), pets: byId(db.pets),
        dropBy: {}, soldBy: {}, inBox: {}, craftUses: {}, craftMakes: {}, manualFor: {}, setsOf: {}, npcQuests: {}, npcMaps: {},
    });
    for (const m of db.monsters) for (const [group, ids] of m.drops ?? []) for (const id of ids) push(idx.dropBy, id, [m.i, group]);
    for (const n of db.npcs) for (const id of n.shop ?? []) push(idx.soldBy, id, n.i);
    for (const [box, ids] of Object.entries(db.chests)) for (const id of ids) push(idx.inBox, id, +box);
    for (const c of db.crafts) {
        for (const [id] of c.m ?? []) push(idx.craftUses, id, c.i);
        for (const [id] of c.pool ?? c.out ?? []) push(idx.craftMakes, id, c.i);
        for (const id of c.man ?? []) push(idx.manualFor, id, c.i);
    }
    for (const s of db.sets.sets) for (const id of s.m) push(idx.setsOf, id, s.i);
    for (const q of db.quests) for (const id of q.giver ?? []) push(idx.npcQuests, id, q.i);
    for (const m of db.maps) for (const id of m.npcs ?? []) push(idx.npcMaps, id, m.i);
    idx.questByFlag = new Map(db.quests.filter(q => q.flag).map(q => [q.flag, q.i]));
    idx.petFrom = {};
    for (const p of db.pets) for (const e of p.evo ?? []) if (e.to !== p.i) push(idx.petFrom, e.to, { ...e, from: p.i });
}

// bookmarks ("My list"): [{ type, id }] kept in this browser only
const BM_KEY = 'codex-bookmarks';
const readBm = () => { try { return JSON.parse(localStorage.getItem(BM_KEY) || '[]'); } catch { return []; } };
export const bookmarks = reactive({ list: readBm() });
export const isBookmarked = (type, id) => bookmarks.list.some(b => b.type === type && b.id === id);
export function toggleBookmark(type, id) {
    bookmarks.list = isBookmarked(type, id) ? bookmarks.list.filter(b => !(b.type === type && b.id === id)) : [{ type, id }, ...bookmarks.list];
    try { localStorage.setItem(BM_KEY, JSON.stringify(bookmarks.list)); } catch {}
}

export const fmt = n => (n === undefined || n === null ? '—' : Number(n).toLocaleString('en-US'));
export const signed = n => (n > 0 ? '+' : '') + fmt(n);
export const uniq = list => [...new Set(list)];

// Plain-text search: every word must appear in the name or match the ID.
export function matches(row, q) {
    if (!q) return true;
    const hay = (row.n + ' ' + row.i).toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}

// Sorted distinct values of a field, as [value, label] select options.
export const options = (rows, get) => uniq(rows.flatMap(r => [get(r)].flat()).filter(v => v !== undefined && v !== null && v !== ''))
    .sort((a, b) => (typeof a === 'number' ? a - b : String(a).localeCompare(String(b))))
    .map(v => [v, String(v)]);
export const byName = (a, b) => (a.n ?? '').localeCompare(b.n ?? '') || a.i - b.i;
// missing values sort last in either direction
export const byNum = (key, dir = 1) => (a, b) => (a[key] === undefined) - (b[key] === undefined) || dir * ((a[key] ?? 0) - (b[key] ?? 0)) || a.i - b.i;
