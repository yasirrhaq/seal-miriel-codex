<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, load, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import Ref from '../components/Ref.vue';

// "Tukar barang": NPC trades from the Miriel talk tables - hand items in, get items, Cegel, EXP or fame back.
const route = useRoute();
const list = ref(null);
const failed = ref(false);
const fetchList = () => {
    failed.value = false;
    load('exchanges').then(d => (list.value = d)).catch(() => (failed.value = true));
};
fetchList();

const q = ref('');
const limit = ref(40);
const name = id => idx.items.get(id)?.n ?? '';
const npcName = e => (e.npc && idx.npcs.get(e.npc)?.n) || e.who || 'Unknown NPC';
const rows = computed(() => {
    const term = q.value.trim();
    if (!term) return list.value ?? [];
    return (list.value ?? []).filter(e => matches({ n: [npcName(e), e.t, ...e.need.map(([id]) => name(id)), ...(e.give ?? []).map(([id]) => name(id))].join(' '), i: '' }, term)
        || e.need.some(([id]) => String(id) === term) || e.give?.some(([id]) => String(id) === term));
});
// one card per NPC
const byNpc = computed(() => {
    const m = new Map();
    for (const e of rows.value) {
        const k = e.npc ?? e.who;
        if (!m.has(k)) m.set(k, { npc: e.npc, who: npcName(e), list: [], seen: new Map() });
        const g = m.get(k);
        // the same trade is listed once per possible random roll; show it once with a count
        const sig = JSON.stringify([e.t, e.need, e.give, e.cegel, e.exp, e.fame, e.random]);
        if (g.seen.has(sig)) g.seen.get(sig).times++;
        else { const row = { ...e, times: 1 }; g.seen.set(sig, row); g.list.push(row); }
    }
    return [...m.values()];
});
const where = npc => (idx.npcMaps[npc] ?? []).map(m => idx.maps.get(m)?.n).filter(Boolean).slice(0, 3).join(' · ');
</script>

<template>
    <header class="page-head">
        <h1>Exchanges</h1>
        <span v-if="list" class="count">{{ fmt(rows.length) }} trades at {{ fmt(byNpc.length) }} NPCs</span>
    </header>
    <p class="lead">Item trades (tukar barang): what each NPC takes, and what you get back. Search an item to see where to trade it, e.g. “Fallen Spirit”.</p>
    <p v-if="failed" class="empty" role="alert">Exchanges didn't load. <button type="button" @click="fetchList">Try again</button></p>
    <p v-else-if="!list" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search an item, NPC or trade" aria-label="Search exchanges" @input="limit = 40">
        </form>
        <p v-if="!byNpc.length" class="empty">No trade matches “{{ q }}”.</p>
        <div class="cards">
            <div v-for="g in byNpc.slice(0, limit)" :key="g.npc ?? g.who" class="card">
                <div class="mon-head">
                    <Thumb v-if="g.npc" type="npcs" :row="idx.npcs.get(g.npc)" :size="44" />
                    <div>
                        <RouterLink v-if="g.npc && idx.npcs.get(g.npc)" :to="modalTo(route, 'npcs', g.npc)" class="mon-name">{{ g.who }}</RouterLink>
                        <b v-else class="mon-name">{{ g.who }}</b>
                        <p v-if="g.npc && where(g.npc)" class="where">📍 {{ where(g.npc) }}</p>
                    </div>
                </div>
                <div v-for="(e, n) in g.list.slice(0, 8)" :key="n" class="trade">
                    <small v-if="e.t" class="trade-title">{{ e.t }}</small>
                    <div class="trade-io">
                        <div class="trade-col">
                            <span class="col-label">You give</span>
                            <Ref v-for="([id, k], j) in e.need" :key="j" type="items" :id="id" :q="k" :title="idx.items.get(id)?.n" />
                        </div>
                        <span class="arrow" aria-hidden="true">→</span>
                        <div class="trade-col">
                            <span class="col-label">You get</span>
                            <Ref v-for="([id, k], j) in e.give ?? []" :key="j" type="items" :id="id" :q="k" :title="idx.items.get(id)?.n" />
                            <span v-if="e.random" class="trade-chip">🎲 Random reward<template v-if="e.times > 1"> · {{ e.times }} outcomes</template></span>
                            <span v-if="e.cegel > 0" class="trade-chip"><b>{{ fmt(e.cegel) }}</b> Cegel</span>
                            <span v-if="e.exp" class="trade-chip"><b>{{ fmt(e.exp) }}</b> EXP</span>
                            <span v-if="e.fame" class="trade-chip"><b>{{ fmt(e.fame) }}</b> fame</span>
                        </div>
                    </div>
                </div>
                <small v-if="g.list.length > 8" class="note">+{{ g.list.length - 8 }} more trades — search to narrow down</small>
            </div>
        </div>
        <button v-if="byNpc.length > limit" type="button" class="more" @click="limit += 40">Show more ({{ fmt(byNpc.length - limit) }} left)</button>
    </template>
</template>
