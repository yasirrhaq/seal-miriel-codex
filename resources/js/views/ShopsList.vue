<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { db, idx, fmt, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import ItemIcon from '../components/ItemIcon.vue';

// Every NPC that sells something, grouped by the map it stands in; search by NPC or by an item on sale.
const route = useRoute();
const shops = db.npcs.filter(n => n.shop?.length);
const mapsOf = n => idx.npcMaps[n.i] ?? [];
const mapOptions = [...new Set(shops.flatMap(mapsOf))].map(id => idx.maps.get(id)).filter(Boolean).sort((a, b) => a.n.localeCompare(b.n));

const q = ref('');
const map = ref('');
const grouped = ref(true);
const result = computed(() => {
    const term = q.value.trim();
    return shops.filter(n => (!map.value || mapsOf(n).includes(+map.value)) &&
        (!term || matches(n, term) || n.shop.some(id => matches(idx.items.get(id) ?? { n: '', i: id }, term))));
});
const groups = computed(() => {
    const out = new Map();
    for (const n of result.value) {
        const ms = mapsOf(n).filter(m => !map.value || m === +map.value);
        for (const m of ms.length ? ms : [0]) {
            if (!out.has(m)) out.set(m, []);
            out.get(m).push(n);
        }
    }
    return [...out].map(([m, list]) => ({ map: idx.maps.get(m), id: m, list }))
        .sort((a, b) => !a.map - !b.map || (a.map?.n ?? '').localeCompare(b.map?.n ?? '')); // unknown map last
});
const hit = id => q.value.trim().length >= 2 && matches(idx.items.get(id) ?? { n: '', i: id }, q.value.trim());
</script>

<template>
    <header class="page-head">
        <h1>NPC shops</h1>
        <span class="count">{{ fmt(result.length) }} of {{ fmt(shops.length) }} shops</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search a shop or an item it sells" aria-label="Search shops">
        <label>
            <span>Map</span>
            <select v-model="map">
                <option value="">All maps</option>
                <option v-for="m in mapOptions" :key="m.i" :value="String(m.i)">{{ m.n }}</option>
            </select>
        </label>
        <label class="check"><input v-model="grouped" type="checkbox"> Group by map</label>
    </form>
    <p v-if="!result.length" class="empty">No shop sells that here.</p>

    <template v-if="grouped">
        <section v-for="g in groups" :key="g.id" class="set-group">
            <h2 class="group-head">
                <Thumb v-if="g.map" type="maps" :row="g.map" :size="28" />
                <RouterLink v-if="g.map" :to="modalTo(route, 'maps', g.id)">{{ g.map.n }}</RouterLink>
                <span v-else>Unknown map</span>
                <small>{{ g.list.length }} {{ g.list.length === 1 ? 'shop' : 'shops' }}</small>
            </h2>
            <div class="cards">
                <div v-for="n in g.list" :key="n.i" class="card">
                    <div class="mon-head">
                        <Thumb type="npcs" :row="n" :size="48" />
                        <div>
                            <RouterLink :to="modalTo(route, 'npcs', n.i)" class="mon-name">{{ n.n }}</RouterLink>
                            <small class="note">{{ n.shop.length }} items <span class="src-tag" :title="n.shopSrc === 'miriel' ? 'Shop list from Miriel' : 'Not in Miriel\'s shop data; list from the codex (another server)'">{{ n.shopSrc }}</span></small>
                        </div>
                    </div>
                    <div class="icon-grid">
                        <RouterLink v-for="id in n.shop" :key="id" :to="modalTo(route, 'items', id)" :title="idx.items.get(id)?.n ?? '#' + id" class="icon-cell" :class="{ hit: hit(id) }">
                            <ItemIcon :im="idx.items.get(id)?.im" />
                        </RouterLink>
                    </div>
                </div>
            </div>
        </section>
    </template>
    <div v-else class="cards">
        <div v-for="n in result" :key="n.i" class="card">
            <div class="mon-head">
                <Thumb type="npcs" :row="n" :size="48" />
                <div>
                    <RouterLink :to="modalTo(route, 'npcs', n.i)" class="mon-name">{{ n.n }}</RouterLink>
                    <p class="where">📍 {{ mapsOf(n).map(m => idx.maps.get(m)?.n).filter(Boolean).slice(0, 3).join(' · ') || 'Unknown map' }}</p>
                </div>
            </div>
            <div class="icon-grid">
                <RouterLink v-for="id in n.shop" :key="id" :to="modalTo(route, 'items', id)" :title="idx.items.get(id)?.n ?? '#' + id" class="icon-cell" :class="{ hit: hit(id) }">
                    <ItemIcon :im="idx.items.get(id)?.im" />
                </RouterLink>
            </div>
        </div>
    </div>
</template>
