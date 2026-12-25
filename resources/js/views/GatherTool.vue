<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { db, idx, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import Ref from '../components/Ref.vue';

// Gathering nodes: monsters the data marks as "gather", the item each gives, and where they spawn.
const route = useRoute();
const q = ref('');
const nodes = db.monsters.filter(m => m.k === 'gather');
const rows = computed(() => nodes.filter(m => !q.value.trim() || matches(m, q.value.trim()) || matches(idx.items.get(m.gi) ?? { n: '', i: 0 }, q.value.trim())));
// one card per gathered item
const byItem = computed(() => {
    const out = new Map();
    for (const m of rows.value) {
        const k = m.gi ?? 0;
        if (!out.has(k)) out.set(k, { item: m.gi, nodes: [] });
        out.get(k).nodes.push(m);
    }
    return [...out.values()].sort((a, b) => (idx.items.get(a.item)?.n ?? '~').localeCompare(idx.items.get(b.item)?.n ?? '~'));
});
// variants repeat a node under the same name and level; show each once
const unique = list => list.filter((m, n) => list.findIndex(o => o.n === m.n && o.lv === m.lv) === n);
const maps = list => [...new Set(list.flatMap(m => m.maps ?? []))];
</script>

<template>
    <header class="page-head"><h1>Gathering</h1><span class="count">{{ rows.length }} nodes</span></header>
    <p class="lead">Gathering nodes (trees, ores, plants…) grouped by the item they give, with the maps they grow on.</p>
    <form class="filters" role="search" @submit.prevent><input v-model="q" type="search" placeholder="Search a node or an item" aria-label="Search gathering"></form>
    <div class="cards">
        <div v-for="g in byItem" :key="g.item" class="card">
            <div class="refs"><Ref v-if="g.item" type="items" :id="g.item" /><b v-else>Item not recorded</b></div>
            <div class="refs"><RouterLink v-for="m in unique(g.nodes).slice(0, 8)" :key="m.i" :to="modalTo(route, 'monsters', m.i)" class="ref"><Thumb type="monsters" :row="m" :size="24" /><span>{{ m.n }}</span><small>Lv {{ m.lv }}</small></RouterLink></div>
            <div v-if="maps(g.nodes).length" class="evo-row"><span class="evo-label">Where</span><div class="refs"><Ref v-for="id in maps(g.nodes).slice(0, 6)" :key="id" type="maps" :id="id" /></div></div>
        </div>
    </div>
</template>
