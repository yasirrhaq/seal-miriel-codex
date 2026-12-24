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
                <article v-for="d in f.floors" :key="d.i" class="floor">
                    <div class="floor-head">
                        <Thumb type="maps" :row="d" :size="44" />
                        <div>
                            <RouterLink :to="modalTo(route, 'maps', d.i)" class="mon-name">{{ d.n }}</RouterLink>
                            <small class="note">{{ d.k }}<template v-if="range([d])"> · {{ range([d]) }}</template> · {{ d.mons?.length ?? 0 }} monsters</small>
                        </div>
                    </div>
                    <div v-if="d.entry?.length" class="evo-row">
                        <span class="evo-label">Enter from</span>
                        <div class="refs"><Ref v-for="(e, n) in d.entry" :key="n" type="maps" :id="e.from" :note="[e.n, e.lv ? `Lv ${e.lv}+` : ''].filter(Boolean).join(' · ')" /></div>
                    </div>
                    <div v-if="(d.boss ?? d.top)?.length" class="evo-row">
                        <span class="evo-label">{{ d.boss ? 'Bosses' : 'Strongest' }}</span>
                        <div class="refs"><Ref v-for="id in d.boss ?? d.top" :key="id" type="monsters" :id="id" :note="`Lv ${idx.monsters.get(id)?.lv} · ${fmt(idx.monsters.get(id)?.hp)} HP`" /></div>
                    </div>
                    <div v-if="d.missions?.length" class="evo-row">
                        <span class="evo-label">Missions <small>codex</small></span>
                        <div class="refs"><Ref v-for="id in d.missions" :key="id" type="quests" :id="id" /></div>
                    </div>
                    <Refs title="Monsters" type="monsters" :list="others(d)" />
                    <Refs title="Loot · Miriel Bale drop lists" type="items" :list="loot(d, true)" />
                    <Refs title="Loot · codex lists (other server, not confirmed for Miriel)" type="items" :list="loot(d, false)" />
                    <p v-if="!loot(d, true).length && !loot(d, false).length" class="note">No drop list recorded for these monsters.</p>
                </article>
            </template>
        </section>
        <p class="note">Bosses are monsters the data names “[Boss]”; where none are named, the three with the most HP are shown. Traps and effects are left out. Most dungeon monsters aren't in the Miriel archive, so their stats and drops come from the codex, which covers a different server: treat those as unconfirmed for Miriel. Dungeon clear rewards and quest requirements to enter aren't recorded for Miriel, so they aren't shown.</p>
    </template>
</template>
