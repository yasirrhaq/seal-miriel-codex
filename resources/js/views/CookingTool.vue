<script setup>
import { ref, computed } from 'vue';
import { fmt, load, matches, idx } from '../data.js';
import Ref from '../components/Ref.vue';

// Cooking (gourmet) recipes: skill level, ingredients and the dish. Miriel recipes first; codex adds the cookbooks.
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('cooking').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
const q = ref('');
const name = id => idx.items.get(id)?.n ?? '';
const recipes = computed(() => (data.value?.recipes ?? [])
    .filter(r => !q.value.trim() || matches({ n: [name(r.out), ...r.need.map(([id]) => name(id))].join(' '), i: r.out }, q.value.trim()))
    .sort((a, b) => (a.lv ?? 0) - (b.lv ?? 0) || a.r - b.r));
</script>

<template>
    <header class="page-head"><h1>Cooking</h1><span v-if="data" class="count">{{ recipes.length }} recipes</span></header>
    <p class="lead">Cooking recipes by cooking skill level: what goes in and what comes out.</p>
    <p v-if="failed" class="empty" role="alert">Cooking data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search a dish or an ingredient" aria-label="Search recipes">
        </form>
        <div class="cards">
            <div v-for="r in recipes" :key="r.r" class="card">
                <div class="refs"><Ref type="items" :id="r.out" /><span class="badge">Cooking Lv {{ r.lv }}</span><span class="src-tag">{{ r.src }}</span></div>
                <div class="evo-row"><span class="evo-label">Ingredients</span><div class="refs"><Ref v-for="([id, k], j) in r.need" :key="j" type="items" :id="id" :q="k" /></div></div>
            </div>
        </div>
        <section v-if="data.books?.length" class="card section-gap">
            <h3>Cookbooks <small>codex</small></h3>
            <div v-for="b in data.books" :key="b.r" class="evo-row book">
                <span class="evo-label">Book Lv {{ b.lv }}</span>
                <div class="refs">
                    <Ref v-for="id in b.book" :key="id" type="items" :id="id" />
                    <span v-if="b.c" class="badge">{{ fmt(b.c) }} Cegel</span>
                    <span v-if="b.p" class="badge soft">{{ b.p }}%</span>
                </div>
                <div class="refs"><span class="note">Needs</span><Ref v-for="([id, k], j) in b.m" :key="j" type="items" :id="id" :q="k" /></div>
                <div v-if="b.hide?.length" class="refs"><span class="note">Unlocks</span><Ref v-for="([id, , fx], j) in b.hide" :key="j" type="items" :id="id" :note="fx || undefined" /></div>
            </div>
        </section>
    </template>
</template>
