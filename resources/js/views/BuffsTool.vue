<script setup>
import { ref, computed } from 'vue';
import { load, matches } from '../data.js';
import Ref from '../components/Ref.vue';

// Buffs and debuffs (codex): each status icon and the skills or items that give it.
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('buffs').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
const q = ref('');
const kind = ref('');
const rows = computed(() => (data.value ?? []).filter(b =>
    (!kind.value || (kind.value === 'debuff' ? b.k.startsWith('d') : b.k.startsWith('b'))) &&
    (!q.value.trim() || matches({ n: [b.n, ...b.src.map(s => s.n), ...b.src.flatMap(s => s.fx ?? [])].join(' '), i: '' }, q.value.trim()))));
</script>

<template>
    <header class="page-head"><h1>Buffs &amp; debuffs</h1><span v-if="data" class="count">{{ rows.length }}</span></header>
    <p class="warn-note">From the codex (another server); not confirmed for Miriel.</p>
    <p v-if="failed" class="empty" role="alert">Buff data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search a buff, a skill or an effect" aria-label="Search buffs">
            <label><span>Kind</span><select v-model="kind"><option value="">All</option><option value="buff">Buffs</option><option value="debuff">Debuffs</option></select></label>
        </form>
        <div class="cards">
            <div v-for="b in rows" :key="b.k" class="card">
                <div class="mon-head">
                    <img v-if="b.img" :src="'/data/' + b.img" alt="" class="buff-icon" loading="lazy">
                    <b class="mon-name">{{ b.n }}</b>
                </div>
                <div v-for="(s, n) in b.src" :key="n" class="evo-row">
                    <span class="evo-label">{{ s.n }}</span>
                    <div class="refs">
                        <span v-for="fx in s.fx ?? []" :key="fx" class="badge soft">{{ fx }}</span>
                        <Ref v-for="id in s.sk ?? []" :key="'s' + id" type="skills" :id="id" />
                        <Ref v-for="id in (s.it ?? []).slice(0, 4)" :key="'i' + id" type="items" :id="id" />
                        <small v-if="(s.it?.length ?? 0) > 4" class="note">+{{ s.it.length - 4 }} items</small>
                    </div>
                </div>
            </div>
        </div>
    </template>
</template>
