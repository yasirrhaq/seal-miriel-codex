<script setup>
import { computed } from 'vue';
import { idx, bookmarks, toggleBookmark, TYPES } from '../data.js';
import Ref from '../components/Ref.vue';

// "My list": everything starred with ☆ Save in a popup, grouped by kind. Stored in this browser only.
const LABELS = { items: 'Items', monsters: 'Monsters', maps: 'Maps', npcs: 'NPCs', skills: 'Skills', quests: 'Quests', crafts: 'Recipes', sets: 'Sets', pets: 'Pets' };
const groups = computed(() => Object.keys(TYPES)
    .map(type => ({ type, label: LABELS[type] ?? type, ids: bookmarks.list.filter(b => b.type === type && idx[type]?.has(b.id)).map(b => b.id) }))
    .filter(g => g.ids.length));
</script>

<template>
    <header class="page-head"><h1>My list</h1><span class="count">{{ bookmarks.list.length }} saved</span></header>
    <p class="lead">Anything you save with ☆ Save in a popup lands here. It's kept in this browser only, with no account.</p>
    <p v-if="!groups.length" class="empty">Nothing saved yet. Open any item, monster, quest or map and press ☆ Save at the top of the popup.</p>
    <section v-for="g in groups" :key="g.type" class="card section-gap">
        <h3>{{ g.label }} <small>{{ g.ids.length }}</small></h3>
        <div class="refs">
            <span v-for="id in g.ids" :key="id" class="bm">
                <Ref :type="g.type" :id="id" />
                <button type="button" class="ghost tiny" :aria-label="`Remove ${idx[g.type].get(id)?.n}`" @click="toggleBookmark(g.type, id)">✕</button>
            </span>
        </div>
    </section>
</template>
