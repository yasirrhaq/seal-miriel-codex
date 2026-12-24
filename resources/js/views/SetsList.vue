<script setup>
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { db, idx, fmt, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';

// Sets grouped by how many pieces they need, then by which slots they cover (head, top, bottom, ...).
const route = useRoute();
const router = useRouter();
const SLOT_ORDER = ['Head', 'Top', 'Bottom', 'Shoes', 'Weapon', 'Shield', 'Accessory', 'Costume'];
function slotOf(sub = '') {
    if (/helmet|hat/i.test(sub)) return 'Head';
    if (/top/i.test(sub)) return 'Top';
    if (/bottom/i.test(sub)) return 'Bottom';
    if (/shoes|boots/i.test(sub)) return 'Shoes';
    if (/shield/i.test(sub)) return 'Shield';
    if (/accessory|ring|necklace|earring/i.test(sub)) return 'Accessory';
    if (/costume/i.test(sub)) return 'Costume';
    return 'Weapon';
}
const cols = db.sets.cols;
const sets = db.sets.sets.map(s => {
    const bySlot = new Map();
    for (const id of s.m) {
        const it = idx.items.get(id);
        if (!it) continue;
        const slot = slotOf(it.s);
        if (!bySlot.has(slot)) bySlot.set(slot, it); // first member per slot = the base piece
    }
    const slots = SLOT_ORDER.filter(k => bySlot.has(k));
    const tiers = Object.keys(s.b ?? {}).map(Number).sort((a, b) => a - b);
    const top = tiers.at(-1);
    return {
        ...s, slots, bySlot, tiers, pieces: top ?? s.m.length,
        best: (s.b?.[top] ?? []).map((v, n) => (v ? `${cols[n].n} +${fmt(v)}${cols[n].u ?? ''}` : null)).filter(Boolean),
    };
});

const q = ref('');
const piece = ref(null);
const term = computed(() => q.value.trim());
const filtered = computed(() => sets.filter(s => !term.value || matches(s, term.value) || s.m.some(id => matches(idx.items.get(id) ?? { n: '', i: id }, term.value))));
const pieceTabs = computed(() => [...new Set(sets.map(s => s.pieces))].sort((a, b) => a - b).map(p => [p, filtered.value.filter(s => s.pieces === p).length]));
const groups = computed(() => {
    const out = new Map();
    for (const s of filtered.value) {
        if (piece.value !== null && s.pieces !== piece.value) continue;
        const key = `${s.pieces}|${s.slots.join(' · ')}`;
        if (!out.has(key)) out.set(key, { pieces: s.pieces, slots: s.slots, sets: [] });
        out.get(key).sets.push(s);
    }
    return [...out.values()].sort((a, b) => a.pieces - b.pieces || b.sets.length - a.sets.length);
});
const limit = ref({});
const shown = g => g.sets.slice(0, limit.value[g.pieces + g.slots.join()] ?? 12);
const more = g => (limit.value = { ...limit.value, [g.pieces + g.slots.join()]: (limit.value[g.pieces + g.slots.join()] ?? 12) + 24 });
const open = (e, s) => !e.target.closest('a, button') && router.push(modalTo(route, 'sets', s.i));
</script>

<template>
    <header class="page-head">
        <h1>Set bonuses</h1>
        <span class="count">{{ fmt(filtered.length) }} of {{ fmt(sets.length) }}</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search a set or any of its pieces" aria-label="Search sets">
        <div class="tabs" role="group" aria-label="Pieces needed">
            <button type="button" :class="{ on: piece === null }" :aria-pressed="piece === null" @click="piece = null">All</button>
            <button v-for="[p, n] in pieceTabs" :key="p" type="button" :class="{ on: piece === p }" :aria-pressed="piece === p" @click="piece = p">{{ p }}-piece <small>{{ n }}</small></button>
        </div>
    </form>
    <p v-if="!groups.length" class="empty">No set matches “{{ q }}”.</p>
    <section v-for="g in groups" :key="g.pieces + g.slots.join()" class="set-group">
        <h2 class="group-head">
            <span class="pill">{{ g.pieces }}-piece</span>
            {{ g.slots.join(' · ') || 'Other' }}
            <small>{{ g.sets.length }}</small>
        </h2>
        <div class="cards">
            <div v-for="s in shown(g)" :key="s.i" class="card clickable set-card" @click="open($event, s)">
                <RouterLink :to="modalTo(route, 'sets', s.i)" class="mon-name">{{ s.n }}</RouterLink>
                <div class="slot-row">
                    <RouterLink v-for="slot in s.slots" :key="slot" :to="modalTo(route, 'items', s.bySlot.get(slot).i)" class="slot" :title="`${slot}: ${s.bySlot.get(slot).n}`">
                        <Thumb type="items" :row="s.bySlot.get(slot)" :size="32" />
                        <small>{{ slot }}</small>
                    </RouterLink>
                </div>
                <p class="bonus"><b>{{ s.pieces }} pieces:</b> {{ s.best.join(', ') || '—' }}</p>
                <p class="note">Bonus at {{ s.tiers.join(' / ') }} pieces<template v-if="s.m.length > s.slots.length"> · {{ s.m.length }} items count toward it</template></p>
            </div>
        </div>
        <button v-if="g.sets.length > shown(g).length" type="button" class="more" @click="more(g)">Show more ({{ g.sets.length - shown(g).length }} left)</button>
    </section>
</template>
