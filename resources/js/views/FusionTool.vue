<script setup>
import { ref, computed } from 'vue';
import { fmt, load, matches, idx } from '../data.js';
import Ref from '../components/Ref.vue';

// Item fusion: a refined source item plus materials and Cegel becomes a new item. Codex list (Miriel's is unlabelled).
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('fusion').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
const q = ref('');
const name = id => idx.items.get(id)?.n ?? '';
const rows = computed(() => (data.value ?? []).filter(f => !q.value.trim() || matches({ n: [name(f.s), name(f.o), ...f.m.map(([id]) => name(id))].join(' '), i: f.o }, q.value.trim())));
</script>

<template>
    <header class="page-head"><h1>Fusion</h1><span v-if="data" class="count">{{ rows.length }} fusions</span></header>
    <p class="lead">Fuse a refined item with materials and Cegel into a new item.</p>
    <p class="warn-note">From the codex (another server). Miriel's own fusion table exists but its fields aren't labelled, so it isn't shown; values may differ on Miriel.</p>
    <p v-if="failed" class="empty" role="alert">Fusion data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent><input v-model="q" type="search" placeholder="Search an item" aria-label="Search fusions"></form>
        <div class="cards">
            <div v-for="f in rows" :key="f.i" class="card">
                <div class="trade-io">
                    <div class="trade-col">
                        <span class="col-label">Source</span>
                        <Ref type="items" :id="f.s" :note="f.r ? `+${f.r}` : undefined" />
                        <Ref v-for="([id, k], j) in f.m" :key="j" type="items" :id="id" :q="k" />
                        <span class="trade-chip"><b>{{ fmt(f.c) }}</b> Cegel</span>
                    </div>
                    <span class="arrow" aria-hidden="true">→</span>
                    <div class="trade-col">
                        <span class="col-label">Result · {{ f.p }}%</span>
                        <Ref type="items" :id="f.o" />
                    </div>
                </div>
            </div>
        </div>
    </template>
</template>
