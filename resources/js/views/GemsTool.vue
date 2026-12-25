<script setup>
import { ref, computed } from 'vue';
import { fmt, load } from '../data.js';
import Ref from '../components/Ref.vue';

// Skill gems (codex): gems by kind with grade, fee and effect, socket slot costs, patterns, and which skills take which kind.
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('gems').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
const kind = ref(0);
const skills = computed(() => data.value?.skills?.[kind.value] ?? []);
</script>

<template>
    <header class="page-head"><h1>Skill gems</h1></header>
    <p class="warn-note">From the codex (another server); not confirmed for Miriel.</p>
    <p v-if="failed" class="empty" role="alert">Gem data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <div class="tabs" role="tablist">
            <button v-for="(k, n) in data.kinds" :key="k" type="button" role="tab" :aria-selected="kind === n" :class="{ on: kind === n }" @click="kind = n">{{ k }} gems</button>
        </div>
        <div class="grid section-gap">
            <section class="card">
                <h3>Socket slots</h3>
                <div class="refs"><span v-for="([lv, cost], n) in data.slots" :key="n" class="badge soft">Slot {{ n + 1 }}: Lv {{ lv }} · {{ fmt(cost) }} Cegel</span></div>
                <h3 class="section-gap">Patterns</h3>
                <div class="refs"><span v-for="([p, lo, hi]) in data.patterns" :key="p" class="badge soft">{{ p }} {{ lo }}–{{ hi }}</span></div>
            </section>
            <section class="card">
                <h3>Skills that take {{ data.kinds[kind] }} gems <small>{{ skills.length }}</small></h3>
                <div class="refs"><Ref v-for="id in skills.slice(0, 40)" :key="id" type="skills" :id="id" /></div>
            </section>
        </div>
        <div class="cards section-gap">
            <div v-for="(g, n) in data.gems.filter(g => g.c === kind)" :key="n" class="card">
                <b class="mon-name">{{ g.e }}</b>
                <div class="refs"><span class="badge">{{ g.g }}</span><span class="badge soft">fee {{ fmt(g.fee) }}</span></div>
                <div class="refs"><Ref v-for="(id, t) in g.it" :key="t" type="items" :id="id" :note="t" /></div>
            </div>
        </div>
    </template>
</template>
