<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { db, idx, fmt, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import ItemIcon from '../components/ItemIcon.vue';

// Every NPC that sells something, searchable by NPC name or by an item on sale.
const route = useRoute();
const shops = db.npcs.filter(n => n.shop?.length);
const q = ref('');
const limit = ref(24);
const result = computed(() => {
    const term = q.value.trim();
    if (!term) return shops;
    return shops.filter(n => matches(n, term) || n.shop.some(id => matches(idx.items.get(id) ?? { n: '', i: id }, term)));
});
const where = n => (idx.npcMaps[n.i] ?? []).map(m => idx.maps.get(m)?.n).filter(Boolean);
</script>

<template>
    <header class="page-head">
        <h1>NPC shops</h1>
        <span class="count">{{ fmt(result.length) }} of {{ fmt(shops.length) }}</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search a shop or an item it sells" aria-label="Search shops" @input="limit = 24">
    </form>
    <p v-if="!result.length" class="empty">No shop sells that.</p>
    <div class="cards">
        <div v-for="n in result.slice(0, limit)" :key="n.i" class="card">
            <div class="mon-head">
                <Thumb type="npcs" :row="n" :size="56" />
                <div>
                    <RouterLink :to="modalTo(route, 'npcs', n.i)" class="mon-name">{{ n.n }}</RouterLink>
                    <p class="where">📍 {{ where(n).slice(0, 3).join(' · ') || 'Unknown map' }}</p>
                </div>
            </div>
            <div class="icon-grid">
                <RouterLink v-for="id in n.shop" :key="id" :to="modalTo(route, 'items', id)" :title="idx.items.get(id)?.n ?? '#' + id" class="icon-cell">
                    <ItemIcon :im="idx.items.get(id)?.im" />
                </RouterLink>
            </div>
        </div>
    </div>
    <button v-if="result.length > limit" type="button" class="more" @click="limit += 24">Show more ({{ fmt(result.length - limit) }} left)</button>
</template>
