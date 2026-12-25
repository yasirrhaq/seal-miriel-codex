<script setup>
import { ref, computed } from 'vue';
import { fmt, load, matches, idx } from '../data.js';
import Ref from '../components/Ref.vue';

// Fishing: Miriel's bait table (grade, currency kind, buy price per item) and rod price limits.
// Neither source has a catch table or fishing spots, so those aren't shown.
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('fishing').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
const q = ref('');
const grade = ref('');
const limit = ref(60);
const rows = computed(() => Object.entries(data.value?.baits ?? {})
    .map(([id, [g, cash, buy]]) => ({ id: +id, g, cash, buy }))
    .filter(b => idx.items.has(b.id) && (!grade.value || b.g === +grade.value) && (!q.value.trim() || matches(idx.items.get(b.id), q.value.trim())))
    .sort((a, b) => b.g - a.g || b.buy - a.buy));
const grades = computed(() => [...new Set(Object.values(data.value?.baits ?? {}).map(b => b[0]))].sort((a, b) => a - b));
</script>

<template>
    <header class="page-head"><h1>Fishing</h1><span v-if="data" class="count">{{ fmt(rows.length) }} items in the bait table</span></header>
    <p class="lead">Miriel's fishing tables: each item's bait grade and buy price, and the price limit of each fishing rod.</p>
    <p class="warn-note">Where to fish and what you can catch aren't recorded in the Miriel or codex data. The columns below are named as Miriel's file names them (grade, buy); what each grade does in game isn't documented there.</p>
    <p v-if="failed" class="empty" role="alert">Fishing data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <section v-if="data.rods" class="card section-gap">
            <h3>Fishing rods</h3>
            <div class="refs"><Ref v-for="(r, id) in data.rods" :key="id" type="items" :id="+id" :note="`price limit ${fmt(r.priceLimit)}`" /></div>
        </section>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search an item" aria-label="Search bait table" @input="limit = 60">
            <label><span>Grade</span><select v-model="grade" @change="limit = 60"><option value="">All</option><option v-for="g in grades" :key="g" :value="String(g)">{{ g }}</option></select></label>
        </form>
        <div class="table-wrap">
            <table class="list">
                <thead><tr><th scope="col">Item</th><th scope="col" class="num">Grade</th><th scope="col" class="num">Buy</th></tr></thead>
                <tbody>
                    <tr v-for="b in rows.slice(0, limit)" :key="b.id"><td><Ref type="items" :id="b.id" /></td><td class="num">{{ b.g }}</td><td class="num">{{ fmt(b.buy) }}</td></tr>
                </tbody>
            </table>
        </div>
        <button v-if="rows.length > limit" type="button" class="more" @click="limit += 60">Show more ({{ fmt(rows.length - limit) }} left)</button>
    </template>
</template>
