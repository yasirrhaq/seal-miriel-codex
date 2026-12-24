<script setup>
import { ref, reactive, computed } from 'vue';
import { db, fmt, matches } from '../data.js';
import PetFamily from '../components/PetFamily.vue';
import Thumb from '../components/Thumb.vue';

// Evolution charts per family, like Reunion's pet page.
const byFam = new Map();
for (const p of db.pets) {
    const k = p.fam ?? 'Other';
    if (!byFam.has(k)) byFam.set(k, []);
    byFam.get(k).push(p);
}
const families = [...byFam].map(([key, pets]) => {
    const incoming = new Set(pets.flatMap(p => (p.evo ?? []).map(e => e.to)));
    // name: the family's own name when it has one, else its first egg/seed that starts a chain
    const root = pets.find(p => p.evo?.length && !incoming.has(p.i) && !/unknown/i.test(p.n)) ?? pets[0];
    return { key, pets, root, name: /^Family \d+$|^Other$/.test(key) ? `${root.n} family` : `${key} family` };
}).sort((a, b) => b.pets.length - a.pets.length);

const SYSTEMS = [['growth', 'Growth'], ['stage', 'Stage'], ['master', 'Master'], ['smelt', 'Smelt']];
const systems = ref(['growth', 'stage']);
const toggleSys = s => (systems.value = systems.value.includes(s) ? systems.value.filter(x => x !== s) : [...systems.value, s]);

const open = reactive({});
const q = ref('');
const term = computed(() => q.value.trim());
const hitIds = computed(() => new Set(term.value.length < 2 ? [] : db.pets.filter(p => matches(p, term.value)).map(p => p.i)));
const shown = computed(() => (term.value.length < 2 ? families : families.filter(f => f.pets.some(p => hitIds.value.has(p.i)))));
const hit = id => hitIds.value.has(id);
const isOpen = f => open[f.key] ?? term.value.length >= 2;
</script>

<template>
    <header class="page-head">
        <h1>Pet evolution</h1>
        <span class="count">{{ fmt(db.pets.length) }} pets in {{ families.length }} families</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search a pet, e.g. Baby Piya" aria-label="Search pets">
        <div class="tabs" role="group" aria-label="Evolution systems">
            <button v-for="[k, l] in SYSTEMS" :key="k" type="button" :class="{ on: systems.includes(k) }" :aria-pressed="systems.includes(k)" @click="toggleSys(k)">{{ l }}</button>
        </div>
    </form>
    <p v-if="!shown.length" class="empty">No pet matches “{{ q }}”.</p>
    <section v-for="f in shown" :key="f.key" class="card family">
        <button type="button" class="fam-head" :aria-expanded="isOpen(f)" @click="open[f.key] = !isOpen(f)">
            <Thumb type="pets" :row="f.root" :size="32" />
            <b>{{ f.name }}</b>
            <small>{{ f.pets.length }} pets</small>
            <span class="chev" aria-hidden="true">▸</span>
        </button>
        <PetFamily v-if="isOpen(f)" :pets="f.pets" :systems="systems" :hit="hit" />
    </section>
    <p class="note">Click a pet to see what it evolves from and into. % = the chance the client data lists for that result (codex); the server decides the real outcome.</p>
</template>
