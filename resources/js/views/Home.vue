<script setup>
import { ref, computed } from 'vue';
import { db, idx, fmt, matches } from '../data.js';
import Ref from '../components/Ref.vue';
import Thumb from '../components/Thumb.vue';

const q = ref('');
// [type, label, rows, icon type, icon record]
const groups = [
    ['monsters', 'Monsters', db.monsters, 'monsters', { img: 'monsters/m1.webp' }],
    ['items', 'Items', db.items, 'items', idx.items.get(112)],
    ['maps', 'Maps', db.maps, 'items', idx.items.get(3676)],
    ['npcs', 'NPCs', db.npcs, 'npcs', idx.npcs.get(361)],
    ['skills', 'Skills', db.skills, 'skills', { icon: 'skillicons/5.webp' }],
    ['quests', 'Quests', db.quests, 'quests', {}],
    ['crafts', 'Crafting', db.crafts, 'items', idx.items.get(4371)],
    ['sets', 'Set bonuses', db.sets.sets, 'items', idx.items.get(260)],
    ['pets', 'Pets', db.pets, 'items', idx.items.get(99)],
];
const hits = computed(() => {
    const term = q.value.trim();
    if (term.length < 2) return [];
    return groups.map(([type, label, rows]) => {
        const found = rows.filter(r => matches(r, term));
        return { type, label, total: found.length, rows: found.slice(0, 12) };
    }).filter(g => g.total);
});
</script>

<template>
    <header class="hero">
        <h1>Seal Miriel Codex</h1>
        <p class="lead">Bale, items, maps, NPCs, skills and quests in one place. Miriel data first; the codex fills the gaps. Click anything to open it.</p>
    </header>
    <form role="search" class="filters" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search everything by name or ID" aria-label="Search everything" autofocus>
    </form>

    <template v-if="q.trim().length >= 2">
        <p v-if="!hits.length" class="empty">Nothing found for “{{ q }}”.</p>
        <div class="detail">
            <section v-for="g in hits" :key="g.type" class="card">
                <h3>{{ g.label }} <small>{{ fmt(g.total) }}</small></h3>
                <div class="refs"><Ref v-for="r in g.rows" :key="r.i" :type="g.type" :id="r.i" /></div>
                <RouterLink v-if="g.total > g.rows.length" :to="'/' + g.type" class="more-link">Browse all {{ g.label.toLowerCase() }}</RouterLink>
            </section>
        </div>
    </template>
    <div v-else class="tiles">
        <RouterLink v-for="[type, label, rows, iconType, iconRow] in groups" :key="type" :to="'/' + type" class="tile">
            <Thumb :type="iconType" :row="iconRow" :size="32" />
            <b>{{ label }}</b>
            <span>{{ fmt(rows.length) }}</span>
        </RouterLink>
    </div>
</template>
