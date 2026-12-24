<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { idx, load, modalTo } from '../data.js';
import Thumb from './Thumb.vue';

// Minimap with every recorded spawn point; points are pixels on the 512 x 512 image.
const props = defineProps({ map: Object });
const route = useRoute();
const data = ref(null);
const failed = ref(false);
const focus = ref(null);
const showNpcs = ref(true);

async function fetchPoints() {
    data.value = null;
    failed.value = false;
    focus.value = null;
    try {
        data.value = await load(`spawns/${props.map.i}`);
    } catch {
        failed.value = true;
    }
}
watch(() => props.map.i, fetchPoints, { immediate: true });

// distinct hues, ordered by monster level so neighbours in the legend differ
const HUES = [8, 45, 130, 200, 275, 330, 90, 170, 235, 25, 305, 60];
const mons = computed(() => Object.entries(data.value?.mons ?? {})
    .map(([id, pts]) => ({ id: +id, pts, row: idx.monsters.get(+id) }))
    .sort((a, b) => (a.row?.lv ?? 0) - (b.row?.lv ?? 0) || a.id - b.id)
    .map((m, n) => ({ ...m, color: `hsl(${HUES[n % HUES.length]} 75% 60%)` })));
const toggle = id => (focus.value = focus.value === id ? null : id);
</script>

<template>
    <section class="card">
        <h3>Spawn map</h3>
        <p v-if="failed" class="empty" role="alert">Spawn points didn't load. <button type="button" @click="fetchPoints">Try again</button></p>
        <div v-else class="spawn">
            <div class="spawn-map">
                <img :src="'/data/' + map.img" :alt="`Map of ${map.n}`">
                <svg v-if="data" viewBox="0 0 512 512" aria-hidden="true">
                    <g v-for="m in mons" :key="m.id" :class="{ dim: focus !== null && focus !== m.id }" :fill="m.color">
                        <circle v-for="([x, y], n) in m.pts" :key="n" :cx="x" :cy="y" :r="focus === m.id ? 6 : 4.5"><title>{{ m.row?.n ?? '#' + m.id }}</title></circle>
                    </g>
                    <g v-if="showNpcs" class="npc-pts">
                        <template v-for="[id, pts] in data.npcs ?? []" :key="id">
                            <rect v-for="([x, y], n) in pts" :key="n" :x="x - 4" :y="y - 4" width="8" height="8" rx="2" :transform="`rotate(45 ${x} ${y})`"><title>{{ idx.npcs.get(id)?.n ?? 'NPC #' + id }}</title></rect>
                        </template>
                    </g>
                    <g class="places">
                        <text v-for="[name, x, y] in data.places ?? []" :key="name + x" :x="x" :y="y" :text-anchor="x > 400 ? 'end' : x < 110 ? 'start' : 'middle'">{{ name }}</text>
                    </g>
                </svg>
            </div>
            <div class="legend">
                <label class="npc-toggle"><input v-model="showNpcs" type="checkbox"> NPCs <span class="swatch npc"></span></label>
                <p v-if="!data" class="note" role="status">Loading spawn points…</p>
                <p v-else-if="!mons.length" class="note">No recorded spawn points.</p>
                <ul v-else>
                    <li v-for="m in mons" :key="m.id" :class="{ on: focus === m.id }">
                        <button type="button" :aria-pressed="focus === m.id" @click="toggle(m.id)">
                            <span class="swatch" :style="{ background: m.color }"></span>
                            <Thumb type="monsters" :row="m.row" :size="22" />
                            <span class="lname">{{ m.row?.n ?? '#' + m.id }}</span>
                            <small>Lv {{ m.row?.lv ?? '?' }} · {{ m.pts.length }}</small>
                        </button>
                        <RouterLink v-if="m.row" :to="modalTo(route, 'monsters', m.id)" class="open" :aria-label="`Open ${m.row.n}`">↗</RouterLink>
                    </li>
                </ul>
            </div>
        </div>
        <p class="note">Click a monster to show only its spots. Points come from the client spawn tables (codex); the Miriel server may differ.</p>
    </section>
</template>
