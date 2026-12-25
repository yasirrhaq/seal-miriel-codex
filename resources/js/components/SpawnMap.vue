<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { idx, load, modalTo, fmt } from '../data.js';
import Thumb from './Thumb.vue';
import ItemIcon from './ItemIcon.vue';

// Minimap with every recorded spawn point; points are pixels on the 512 x 512 image.
const props = defineProps({ map: Object });
const route = useRoute();
const data = ref(null);
const failed = ref(false);
const focus = ref(null);
const showNpcs = ref(true);
const showMons = ref(true);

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

// Clicking the map opens a small card for everything drawn near that spot (dots overlap a lot),
// so you stay on the map; "Details" opens the full record and Back returns here.
const svg = ref(null);
const pop = ref(null); // { x, y, hits: [{ kind, id, row, color }] } in 512-space
const RADIUS = 10;
function pick(e) {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.value.getScreenCTM().inverse());
    const near = new Map();
    const consider = (kind, id, x, y, color) => {
        const d = Math.hypot(x - pt.x, y - pt.y);
        const key = kind + id;
        if (d <= RADIUS && (!near.has(key) || near.get(key).d > d)) near.set(key, { kind, id, d, color });
    };
    if (showMons.value) for (const m of mons.value) if (focus.value === null || focus.value === m.id) for (const [x, y] of m.pts) consider('monsters', m.id, x, y, m.color);
    if (showNpcs.value) for (const [id, pts] of data.value.npcs ?? []) for (const [x, y] of pts) consider('npcs', id, x, y, '#fff');
    const hits = [...near.values()].sort((a, b) => a.d - b.d).slice(0, 6)
        .map(h => ({ ...h, row: idx[h.kind].get(h.id) }));
    pop.value = hits.length ? { x: pt.x, y: pt.y, hits } : null;
}
const POP_W = 280;
const popStyle = computed(() => {
    if (!pop.value) return null;
    const x = (pop.value.x / 512) * 100, y = (pop.value.y / 512) * 100;
    // centred on the dot but clamped inside the map; opens toward the side with more room and never taller than it
    const below = y < 50;
    return {
        width: `min(${POP_W}px, calc(100% - 8px))`,
        left: `clamp(4px, calc(${x}% - ${POP_W / 2}px), calc(100% - min(${POP_W}px, calc(100% - 8px)) - 4px))`,
        top: below ? `calc(${y}% + 12px)` : 'auto',
        bottom: below ? 'auto' : `calc(${100 - y}% + 12px)`,
        maxHeight: below ? `calc(${100 - y}% - 16px)` : `calc(${y}% - 16px)`,
    };
});
// a waypoint is an NPC marker named like one of this map's gates ("To Lime"); the gate says where it leads
const gateTo = row => props.map.gates?.find(g => g.n === row?.n)?.to;
const drops = row => (row?.drops ?? []).flatMap(([, ids]) => ids).slice(0, 6);
watch(() => props.map.i, () => (pop.value = null));
watch([focus, showNpcs, showMons], () => (pop.value = null));
// Esc closes the card first instead of the whole modal
function onKey(e) {
    if (e.key === 'Escape' && pop.value) {
        e.preventDefault();
        e.stopPropagation();
        pop.value = null;
    }
}
window.addEventListener('keydown', onKey, true);
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true));
</script>

<template>
    <section class="card">
        <h3>Spawn map</h3>
        <p v-if="failed" class="empty" role="alert">Spawn points didn't load. <button type="button" @click="fetchPoints">Try again</button></p>
        <div v-else class="spawn">
            <div class="spawn-map">
                <img :src="'/data/' + map.img" :alt="`Map of ${map.n}`">
                <svg v-if="data" ref="svg" viewBox="0 0 512 512" aria-hidden="true" @click="pick">
                    <g v-for="m in showMons ? mons : []" :key="m.id" :class="{ dim: focus !== null && focus !== m.id }" :fill="m.color">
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
                    <circle v-if="pop" class="pick-ring" :cx="pop.x" :cy="pop.y" :r="RADIUS" />
                </svg>
                <div v-if="pop" class="map-pop" :style="popStyle" role="dialog" aria-label="Spots here">
                    <div class="map-pop-head">
                        <b>{{ pop.hits.length === 1 ? 'Here' : `${pop.hits.length} here` }}</b>
                        <button type="button" class="ghost tiny" aria-label="Close" @click="pop = null">✕</button>
                    </div>
                    <div v-for="h in pop.hits" :key="h.kind + h.id" class="pop-item">
                        <div class="pop-title">
                            <Thumb :type="h.kind" :row="h.row" :size="36" />
                            <div>
                                <b>{{ h.row?.n ?? '#' + h.id }}</b>
                                <small v-if="h.kind === 'monsters'">Lv {{ h.row?.lv ?? '?' }}<template v-if="h.row?.el"> · {{ h.row.el }}</template></small>
                                <small v-else-if="gateTo(h.row)">Waypoint → {{ idx.maps.get(gateTo(h.row))?.n ?? 'map #' + gateTo(h.row) }}</small>
                                <small v-else>NPC<template v-if="h.row?.shop?.length"> · shop, {{ h.row.shop.length }} items</template></small>
                            </div>
                        </div>
                        <template v-if="h.kind === 'monsters' && h.row">
                            <p class="pop-stats">HP {{ fmt(h.row.hp) }} · ATK {{ fmt(h.row.atk) }} · DEF {{ fmt(h.row.def) }} · EXP {{ fmt(h.row.exp) }}</p>
                            <div v-if="drops(h.row).length" class="pop-icons">
                                <ItemIcon v-for="id in drops(h.row)" :key="id" :im="idx.items.get(id)?.im" :size="24" :title="idx.items.get(id)?.n" />
                            </div>
                        </template>
                        <div v-else-if="h.row?.shop?.length" class="pop-icons">
                            <ItemIcon v-for="id in h.row.shop.slice(0, 8)" :key="id" :im="idx.items.get(id)?.im" :size="24" :title="idx.items.get(id)?.n" />
                        </div>
                        <div class="pop-actions">
                            <RouterLink v-if="h.kind === 'npcs' && gateTo(h.row)" :to="modalTo(route, 'maps', gateTo(h.row))" class="btn tiny go">Go to {{ idx.maps.get(gateTo(h.row))?.n ?? 'map' }}</RouterLink>
                            <RouterLink v-else-if="h.row" :to="modalTo(route, h.kind, h.id)" class="btn tiny">Details</RouterLink>
                            <button v-if="h.kind === 'monsters'" type="button" class="tiny" @click="toggle(h.id)">{{ focus === h.id ? 'Show all' : 'Only this' }}</button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="legend">
                <div class="map-toggles">
                    <label class="npc-toggle"><input v-model="showNpcs" type="checkbox"> NPCs <span class="swatch npc"></span></label>
                    <label class="npc-toggle"><input v-model="showMons" type="checkbox"> Monsters <span class="swatch mon"></span></label>
                </div>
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
