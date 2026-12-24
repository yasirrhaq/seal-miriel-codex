<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, load, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';

// Dungeons, instances and raids grouped by name (Sage's Tower 1-3, Alcanez C/A, ...), each with
// how you get in, bosses, monsters, missions and what its monsters drop (Miriel vs codex lists kept apart).
const route = useRoute();
const list = ref(null);
const failed = ref(false);
const fetchList = () => {
    failed.value = false;
    load('dungeons').then(d => (list.value = d)).catch(() => (failed.value = true));
};
fetchList();

const q = ref('');
const kind = ref('');
const KINDS = ['Instance dungeon', 'Raid', 'Dungeon', 'Another dimension', 'Monster Survival'];
const families = computed(() => {
    const out = new Map();
    for (const d of list.value ?? []) {
        if (kind.value && d.k !== kind.value) continue;
        if (q.value.trim() && !matches(d, q.value.trim()) && !d.mons?.some(id => matches(idx.monsters.get(id) ?? { n: '', i: id }, q.value.trim()))) continue;
        if (!out.has(d.family)) out.set(d.family, []);
        out.get(d.family).push(d);
    }
    return [...out].map(([name, floors]) => ({ name, floors, kind: floors[0].k }))
        .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.name.localeCompare(b.name));
});
const open = ref({});
const isOpen = n => open.value[n] ?? !!q.value.trim();
const flip = n => (open.value = { ...open.value, [n]: !isOpen(n) });

const levels = d => (d.mons ?? []).map(id => idx.monsters.get(id)?.lv).filter(Boolean);
const range = floors => { const l = floors.flatMap(levels); return l.length ? (Math.min(...l) === Math.max(...l) ? `Lv ${Math.min(...l)}` : `Lv ${Math.min(...l)}–${Math.max(...l)}`) : ''; };
// every item the dungeon's monsters drop, rarest tier first, each item once
const TIER_RANK = { 'Very rare': 0, Rare: 1, Uncommon: 2, Common: 3 };
// loot is split by source: Miriel Bale drop lists vs codex lists for monsters Miriel doesn't have
const loot = (d, miriel) => {
    const best = new Map();
    for (const id of d.mons ?? []) {
        const mon = idx.monsters.get(id);
        if (!mon || (mon.src !== 'codex') !== miriel) continue;
        for (const [group, ids] of mon.drops ?? []) for (const it of ids) {
        const r = TIER_RANK[group] ?? 4;
        if (!best.has(it) || r < best.get(it)[1]) best.set(it, [group, r]);
        }
    }
    return [...best].sort((a, b) => a[1][1] - b[1][1]).map(([it, [group]]) => [it, 0, group]);
};
const others = d => (d.mons ?? []).filter(id => !(d.boss ?? d.top ?? []).includes(id));

// guide helpers: what to bring back = items its monsters drop that an NPC trades or a letter quest wants
const trades = ref(null);
const letters = ref(null);
load('exchanges').then(x => (trades.value = x)).catch(() => {});
load('letters').then(x => (letters.value = x)).catch(() => {});
// only items that mostly come from this dungeon: at least half the monsters dropping it live here
// (Ruby or Egg drop everywhere and would drown out the dungeon's own items)
const familyLoot = f => {
    const here = new Set(f.floors.flatMap(d => d.mons ?? []));
    const all = new Set(f.floors.flatMap(d => [...loot(d, true), ...loot(d, false)].map(([id]) => id)));
    return new Set([...all].filter(id => {
        const by = new Set((idx.dropBy[id] ?? []).map(([m]) => m));
        return by.size && [...by].filter(m => here.has(m)).length / by.size >= 0.5;
    }));
};
const collect = f => {
    const dropped = familyLoot(f);
    const out = [];
    for (const e of trades.value ?? []) {
        if (!e.need.some(([id]) => dropped.has(id))) continue;
        out.push({ kind: 'trade', who: e.npc, name: (e.npc && idx.npcs.get(e.npc)?.n) || e.who, need: e.need, give: e.give ?? [],
            extra: [e.cegel > 0 && `${fmt(e.cegel)} Cegel`, e.exp && `${fmt(e.exp)} EXP`, e.fame && `${fmt(e.fame)} fame`, e.random && 'random reward'].filter(Boolean) });
    }
    for (const l of letters.value ?? []) for (const st of l.steps ?? []) {
        if (!(st.need ?? []).some(([id]) => dropped.has(id))) continue;
        out.push({ kind: 'letter', who: st.npc, name: idx.npcs.get(st.npc)?.n ?? l.n, need: st.need, give: st.items ?? [],
            extra: [st.fame && `${fmt(st.fame)} fame`, st.cegel && `${fmt(st.cegel)} Cegel`, st.exp && `${fmt(st.exp)} EXP`].filter(Boolean) });
    }
    const seen = new Set();
    return out.filter(x => { const k = JSON.stringify([x.who, x.need, x.give]); return !seen.has(k) && seen.add(k); }).slice(0, 12);
};
// quests that send you to one of the family's maps (missions are listed per floor already)
const related = f => {
    const ids = new Set(f.floors.map(d => d.i));
    const missions = new Set(f.floors.flatMap(d => d.missions ?? []));
    return [...idx.quests.values()].filter(x => !missions.has(x.i) && (x.maps ?? []).some(m => ids.has(m))).slice(0, 12).map(x => x.i);
};
const reqLine = r => [r.lvMin && `Lv ${r.lvMin}${r.lvMax ? '–' + r.lvMax : '+'}`, r.fame && `${fmt(r.fame)} fame`, r.cegel && `${fmt(r.cegel)} Cegel`].filter(Boolean).join(' · ');
</script>

<template>
    <header class="page-head"><h1>Dungeons &amp; raids</h1></header>
    <p class="lead">Instance dungeons, raids and field dungeons: how you get in, the bosses, every monster, its missions and what its monsters drop, with the source of each list shown.</p>
    <p v-if="failed" class="empty" role="alert">Dungeon data didn't load. <button type="button" @click="fetchList">Try again</button></p>
    <p v-else-if="!list" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search a dungeon or a monster in it" aria-label="Search dungeons">
            <div class="tabs" role="group" aria-label="Kind">
                <button type="button" :class="{ on: !kind }" :aria-pressed="!kind" @click="kind = ''">All</button>
                <button v-for="k in KINDS" :key="k" type="button" :class="{ on: kind === k }" :aria-pressed="kind === k" @click="kind = k">{{ k }}</button>
            </div>
        </form>
        <p v-if="!families.length" class="empty">Nothing matches.</p>
        <section v-for="f in families" :key="f.name" class="card acc dungeon">
            <button type="button" class="acc-head" :aria-expanded="isOpen(f.name)" @click="flip(f.name)">
                <span class="line-head">{{ f.name }} <small>{{ f.kind }} · {{ f.floors.length }} {{ f.floors.length === 1 ? 'map' : 'maps' }}<template v-if="range(f.floors)"> · {{ range(f.floors) }}</template></small></span>
                <span class="chev" aria-hidden="true">▸</span>
            </button>
            <template v-if="isOpen(f.name)">
                <ol class="guide">
                    <li class="guide-step">
                        <span class="step-no">1</span>
                        <div>
                            <h3>Get in</h3>
                            <div v-for="(e, n) in f.floors[0].entry ?? []" :key="'e' + n" class="evo-row">
                                <span class="evo-label">Go to</span>
                                <div class="refs"><Ref type="maps" :id="e.from" :note="[e.n, e.lv ? `Lv ${e.lv}+` : ''].filter(Boolean).join(' · ')" /></div>
                            </div>
                            <div v-for="(r, n) in f.floors[0].req ?? []" :key="'r' + n" class="req">
                                <div class="refs">
                                    <Ref v-if="r.npc && idx.npcs.get(r.npc)" type="npcs" :id="r.npc" :note="r.t" />
                                    <b v-else>{{ r.who }}</b>
                                    <span v-if="reqLine(r)" class="badge">{{ reqLine(r) }}</span>
                                </div>
                                <div v-if="r.items?.length || r.quest" class="refs">
                                    <span class="note">Needs</span>
                                    <Ref v-for="([id, k], j) in r.items ?? []" :key="j" type="items" :id="id" :q="k" />
                                    <Ref v-if="typeof r.quest === 'number'" type="quests" :id="r.quest" note="quest done" />
                                    <span v-else-if="r.quest" class="badge soft">{{ r.quest }}</span>
                                </div>
                            </div>
                            <p v-if="!f.floors[0].entry?.length && !f.floors[0].req?.length" class="note">No entry point or requirement is recorded for this one.</p>
                            <p v-else-if="!f.floors[0].req?.length" class="note">No level, item or quest requirement is recorded in Miriel's NPC dialogue.</p>
                        </div>
                    </li>
                    <li v-for="(d, n) in f.floors" :key="d.i" class="guide-step">
                        <span class="step-no">{{ n + 2 }}</span>
                        <div>
                            <div class="floor-head">
                                <Thumb type="maps" :row="d" :size="40" />
                                <div>
                                    <h3><RouterLink :to="modalTo(route, 'maps', d.i)">{{ f.floors.length > 1 ? `Floor ${n + 1}: ` : '' }}{{ d.n }}</RouterLink></h3>
                                    <small class="note">{{ range([d]) || 'level unknown' }} · {{ d.mons?.length ?? 0 }} monsters</small>
                                </div>
                            </div>
                            <div v-if="(d.boss ?? d.top)?.length" class="evo-row">
                                <span class="evo-label">{{ d.boss ? 'Bosses to kill' : 'Strongest' }}</span>
                                <div class="refs"><Ref v-for="id in d.boss ?? d.top" :key="id" type="monsters" :id="id" :note="`Lv ${idx.monsters.get(id)?.lv} · ${fmt(idx.monsters.get(id)?.hp)} HP`" /></div>
                            </div>
                            <div v-if="d.missions?.length" class="evo-row">
                                <span class="evo-label">Missions <small>codex</small></span>
                                <div class="refs"><Ref v-for="id in d.missions" :key="id" type="quests" :id="id" /></div>
                            </div>
                            <details class="more-details">
                                <summary>All monsters and loot on this floor</summary>
                                <Refs title="Monsters" type="monsters" :list="others(d)" />
                                <Refs title="Loot · Miriel Bale drop lists" type="items" :list="loot(d, true)" />
                                <Refs title="Loot · codex lists (other server, not confirmed for Miriel)" type="items" :list="loot(d, false)" />
                                <p v-if="!loot(d, true).length && !loot(d, false).length" class="note">No drop list recorded for these monsters.</p>
                            </details>
                        </div>
                    </li>
                    <li v-if="collect(f).length" class="guide-step">
                        <span class="step-no">{{ f.floors.length + 2 }}</span>
                        <div>
                            <h3>What to bring back</h3>
                            <p class="note">Items that mostly drop in this dungeon and that an NPC trades or a letter quest asks for.</p>
                            <div v-for="(c, n) in collect(f)" :key="n" class="trade">
                                <div class="refs">
                                    <Ref v-if="c.who && idx.npcs.get(c.who)" type="npcs" :id="c.who" :note="c.kind === 'letter' ? 'letter quest' : 'exchange'" />
                                    <b v-else>{{ c.name }}</b>
                                </div>
                                <div class="trade-io">
                                    <div class="trade-col"><span class="col-label">You give</span><Ref v-for="([id, k], j) in c.need" :key="j" type="items" :id="id" :q="k" /></div>
                                    <span class="arrow" aria-hidden="true">→</span>
                                    <div class="trade-col">
                                        <span class="col-label">You get</span>
                                        <Ref v-for="([id, k], j) in c.give" :key="j" type="items" :id="id" :q="k" />
                                        <span v-for="x in c.extra" :key="x" class="trade-chip">{{ x }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </li>
                    <li v-if="related(f).length" class="guide-step">
                        <span class="step-no">{{ f.floors.length + (collect(f).length ? 3 : 2) }}</span>
                        <div>
                            <h3>Quests that send you here</h3>
                            <div class="refs"><Ref v-for="id in related(f)" :key="id" type="quests" :id="id" /></div>
                            <p class="note">Open a quest for its step-by-step walkthrough.</p>
                        </div>
                    </li>
                </ol>
            </template>
        </section>
        <p class="note">Bosses are monsters the data names “[Boss]”; where none are named, the three with the most HP are shown. Traps and effects are left out. Most dungeon monsters aren't in the Miriel archive, so their stats and drops come from the codex, which covers a different server: treat those as unconfirmed for Miriel. Entry requirements come from Miriel's NPC dialogue where it has them; dungeon clear rewards aren't recorded for Miriel, so they aren't shown.</p>
    </template>
</template>
