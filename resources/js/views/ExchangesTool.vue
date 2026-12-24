<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, load, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import TradeRow from '../components/TradeRow.vue';

// "Tukar barang": NPC trades from the Miriel talk tables - hand items in, get items, Cegel, EXP or fame back.
const route = useRoute();
const list = ref(null);
const failed = ref(false);
const fetchList = () => {
    failed.value = false;
    load('exchanges').then(d => (list.value = d)).catch(() => (failed.value = true));
};
fetchList();

const name = id => idx.items.get(id)?.n ?? '';
const npcName = e => (e.npc && idx.npcs.get(e.npc)?.n) || e.who || 'Unknown NPC';
const mapsOf = e => (e.npc ? idx.npcMaps[e.npc] ?? [] : []);
const where = npc => (idx.npcMaps[npc] ?? []).map(m => idx.maps.get(m)?.n).filter(Boolean).slice(0, 3).join(' · ');

// the same trade is listed once per possible random roll; keep one row with a count
const trades = computed(() => {
    const seen = new Map();
    for (const e of list.value ?? []) {
        const sig = JSON.stringify([e.npc ?? e.who, e.t, e.need, e.give, e.cegel, e.exp, e.fame, e.random]);
        if (seen.has(sig)) seen.get(sig).times++;
        else seen.set(sig, { ...e, times: 1 });
    }
    return [...seen.values()];
});

const q = ref('');
const gets = ref('');
const kind = ref('');
const cost = ref('');
const map = ref('');
const sort = ref('npc');
const limit = ref(40);
const GETS = {
    exp: ['Gives EXP', e => e.exp > 0],
    fame: ['Gives fame', e => e.fame > 0],
    cegel: ['Gives Cegel', e => e.cegel > 0],
    items: ['Gives items', e => !!e.give?.length],
    random: ['Random reward', e => !!e.random],
    noexp: ['No EXP', e => !e.exp],
    nofame: ['No fame', e => !e.fame],
    nocegel: ['No Cegel', e => !(e.cegel > 0)],
};
const TYPES = {
    exchange: ['Exchanges only (repeatable)', e => e.kind === 'exchange'],
    open: ['Exchanges with no quest needed', e => e.kind === 'exchange' && !e.needs],
    locked: ['Needs a quest first', e => !!e.needs],
    quest: ['Quest steps (one-time)', e => e.kind === 'quest'],
};
const COSTS = { fee: ['Costs Cegel', e => e.cegel < 0], free: ['No Cegel fee', e => !(e.cegel < 0)] };
const handIn = e => e.need.reduce((a, [, k]) => a + (k ?? 1), 0);
const SORTS = {
    npc: ['By NPC'],
    exp: ['Most EXP', (a, b) => (b.exp ?? 0) - (a.exp ?? 0)],
    fame: ['Most fame', (a, b) => (b.fame ?? 0) - (a.fame ?? 0)],
    cegel: ['Most Cegel', (a, b) => Math.max(0, b.cegel ?? 0) - Math.max(0, a.cegel ?? 0)],
    cheap: ['Fewest items to hand in', (a, b) => handIn(a) - handIn(b)],
};
// sorting by a reward only shows trades that give it
const SORT_NEEDS = { exp: e => e.exp > 0, fame: e => e.fame > 0, cegel: e => e.cegel > 0 };
const mapOptions = computed(() => [...new Set(trades.value.flatMap(mapsOf))].map(id => idx.maps.get(id)).filter(Boolean).sort((a, b) => a.n.localeCompare(b.n)));

const rows = computed(() => {
    const term = q.value.trim();
    let out = trades.value.filter(e =>
        (!kind.value || TYPES[kind.value][1](e)) &&
        (!gets.value || GETS[gets.value][1](e)) &&
        (!cost.value || COSTS[cost.value][1](e)) &&
        (!map.value || mapsOf(e).includes(+map.value)) &&
        (!SORT_NEEDS[sort.value] || SORT_NEEDS[sort.value](e)) &&
        (!term || matches({ n: [npcName(e), e.t, ...e.need.map(([id]) => name(id)), ...(e.give ?? []).map(([id]) => name(id))].join(' '), i: '' }, term)
            || e.need.some(([id]) => String(id) === term) || e.give?.some(([id]) => String(id) === term)));
    const cmp = SORTS[sort.value][1];
    return cmp ? [...out].sort(cmp) : out;
});
// grouped view: one card per NPC
const byNpc = computed(() => {
    const m = new Map();
    for (const e of rows.value) {
        const k = e.npc ?? e.who;
        if (!m.has(k)) m.set(k, { npc: e.npc, who: npcName(e), list: [] });
        m.get(k).list.push(e);
    }
    return [...m.values()];
});
const npcCount = computed(() => new Set(rows.value.map(e => e.npc ?? e.who)).size);
watch([q, kind, gets, cost, map, sort], () => (limit.value = 40));
const reset = () => { q.value = kind.value = gets.value = cost.value = map.value = ''; sort.value = 'npc'; };
</script>

<template>
    <header class="page-head">
        <h1>Exchanges</h1>
        <span v-if="list" class="count">{{ fmt(rows.length) }} trades at {{ fmt(npcCount) }} NPCs</span>
    </header>
    <p class="lead">Item trades (tukar barang): what each NPC takes, and what you get back. Each trade is tagged with what it gives. Search an item to see where to trade it, e.g. “Fallen Spirit”.</p>
    <p v-if="failed" class="empty" role="alert">Exchanges didn't load. <button type="button" @click="fetchList">Try again</button></p>
    <p v-else-if="!list" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search an item, NPC or trade" aria-label="Search exchanges">
            <label><span>Type</span>
                <select v-model="kind"><option value="">Everything</option><option v-for="(o, k) in TYPES" :key="k" :value="k">{{ o[0] }}</option></select></label>
            <label><span>You get</span>
                <select v-model="gets"><option value="">Anything</option><option v-for="(o, k) in GETS" :key="k" :value="k">{{ o[0] }}</option></select></label>
            <label><span>Cost</span>
                <select v-model="cost"><option value="">Any</option><option v-for="(o, k) in COSTS" :key="k" :value="k">{{ o[0] }}</option></select></label>
            <label><span>Map</span>
                <select v-model="map"><option value="">All maps</option><option v-for="m in mapOptions" :key="m.i" :value="String(m.i)">{{ m.n }}</option></select></label>
            <label><span>Sort</span>
                <select v-model="sort"><option v-for="(o, k) in SORTS" :key="k" :value="k">{{ o[0] }}</option></select></label>
            <button type="button" class="ghost" @click="reset">Reset</button>
        </form>
        <p v-if="!rows.length" class="empty">No trade matches these filters.</p>

        <!-- by NPC: one card per NPC -->
        <div v-if="sort === 'npc'" class="cards">
            <div v-for="g in byNpc.slice(0, limit)" :key="g.npc ?? g.who" class="card">
                <div class="mon-head">
                    <Thumb v-if="g.npc" type="npcs" :row="idx.npcs.get(g.npc)" :size="44" />
                    <div>
                        <RouterLink v-if="g.npc && idx.npcs.get(g.npc)" :to="modalTo(route, 'npcs', g.npc)" class="mon-name">{{ g.who }}</RouterLink>
                        <b v-else class="mon-name">{{ g.who }}</b>
                        <p v-if="g.npc && where(g.npc)" class="where">📍 {{ where(g.npc) }}</p>
                    </div>
                </div>
                <TradeRow v-for="(e, n) in g.list.slice(0, 8)" :key="n" :e="e" />
                <small v-if="g.list.length > 8" class="note">+{{ g.list.length - 8 }} more trades — search or filter to narrow down</small>
            </div>
        </div>
        <!-- any other sort: one ranked list across all NPCs -->
        <div v-else class="cards">
            <div v-for="(e, n) in rows.slice(0, limit)" :key="n" class="card">
                <div class="mon-head">
                    <span class="rank">{{ n + 1 }}</span>
                    <Thumb v-if="e.npc" type="npcs" :row="idx.npcs.get(e.npc)" :size="36" />
                    <div>
                        <RouterLink v-if="e.npc && idx.npcs.get(e.npc)" :to="modalTo(route, 'npcs', e.npc)" class="mon-name">{{ npcName(e) }}</RouterLink>
                        <b v-else class="mon-name">{{ npcName(e) }}</b>
                        <p v-if="e.npc && where(e.npc)" class="where">📍 {{ where(e.npc) }}</p>
                    </div>
                </div>
                <TradeRow :e="e" />
            </div>
        </div>
        <button v-if="(sort === 'npc' ? byNpc.length : rows.length) > limit" type="button" class="more" @click="limit += 40">
            Show more ({{ fmt((sort === 'npc' ? byNpc.length : rows.length) - limit) }} left)
        </button>
        <p class="note">“Exchange · repeatable” trades set no quest flag, so they can be repeated; “Quest step” trades record quest progress and normally work once. Rewards and fees come from Miriel's NPC dialogue tables. A negative Cegel value there is a fee, shown as “Cegel fee” on the side you give.</p>
    </template>
</template>
