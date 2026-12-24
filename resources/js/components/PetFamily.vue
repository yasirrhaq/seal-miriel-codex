<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { idx } from '../data.js';
import Thumb from './Thumb.vue';
import Ref from './Ref.vue';

// One family as stage columns with curved links. Evolution is a many-to-many graph, so instead of a
// nested tree every pet appears once; clicking a pet highlights its parents and children.
const props = defineProps({ pets: Array, systems: Array, hit: Function });

const ids = computed(() => new Set(props.pets.map(p => p.i)));
const edges = computed(() => {
    const out = [];
    for (const p of props.pets) for (const e of p.evo ?? [])
        if (props.systems.includes(e.sys) && ids.value.has(e.to) && e.to !== p.i && !out.some(x => x.from === p.i && x.to === e.to)) out.push({ from: p.i, to: e.to, sys: e.sys, p: e.p });
    return out;
});
const linked = computed(() => new Set(edges.value.flatMap(e => [e.from, e.to])));

// column = longest path from a root (Kahn's order; pets caught in a cycle stay in the column they reached)
const columns = computed(() => {
    const indeg = new Map([...linked.value].map(id => [id, 0]));
    for (const e of edges.value) indeg.set(e.to, indeg.get(e.to) + 1);
    const level = new Map([...linked.value].map(id => [id, 0]));
    const queue = [...indeg].filter(([, d]) => !d).map(([id]) => id);
    while (queue.length) {
        const id = queue.shift();
        for (const e of edges.value) if (e.from === id) {
            level.set(e.to, Math.max(level.get(e.to), level.get(id) + 1));
            indeg.set(e.to, indeg.get(e.to) - 1);
            if (!indeg.get(e.to)) queue.push(e.to);
        }
    }
    const cols = [];
    for (const [id, lv] of level) (cols[lv] ??= []).push(id);
    return cols.map(c => c.sort((a, b) => (idx.pets.get(a)?.n ?? '').localeCompare(idx.pets.get(b)?.n ?? '')));
});
const loose = computed(() => props.pets.filter(p => !linked.value.has(p.i)).map(p => p.i));

const selected = ref(null);
const hover = ref(null);
const active = computed(() => hover.value ?? selected.value);
const related = computed(() => {
    const a = active.value;
    if (a === null) return null;
    const s = new Set([a]);
    for (const e of edges.value) if (e.from === a) s.add(e.to); else if (e.to === a) s.add(e.from);
    return s;
});
const from = computed(() => edges.value.filter(e => e.to === selected.value));
const into = computed(() => edges.value.filter(e => e.from === selected.value));
const SYS = { growth: 'Growth', stage: 'Stage', master: 'Master', smelt: 'Smelt' };
const label = e => SYS[e.sys] + (e.p !== undefined ? ` ${e.p}%` : '');

// link geometry from the rendered node positions
const box = ref(null);
const nodes = new Map();
const setNode = (id, el) => (el ? nodes.set(id, el) : nodes.delete(id));
const paths = ref([]);
const size = ref({ w: 0, h: 0 });
function measure() {
    const root = box.value;
    if (!root) return;
    const base = root.getBoundingClientRect();
    size.value = { w: root.scrollWidth, h: root.scrollHeight };
    paths.value = edges.value.map(e => {
        const a = nodes.get(e.from)?.getBoundingClientRect(), b = nodes.get(e.to)?.getBoundingClientRect();
        if (!a || !b) return null;
        const x1 = a.right - base.left + root.scrollLeft, y1 = a.top + a.height / 2 - base.top;
        const x2 = b.left - base.left + root.scrollLeft, y2 = b.top + b.height / 2 - base.top;
        const dx = Math.max(24, (x2 - x1) / 2);
        return { ...e, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` };
    }).filter(Boolean);
}
let ro;
onMounted(() => {
    ro = new ResizeObserver(measure);
    ro.observe(box.value);
    nextTick(measure);
    document.fonts?.ready.then(measure); // web font swap changes node widths
});
onBeforeUnmount(() => ro?.disconnect());
watch(edges, () => nextTick(measure));
</script>

<template>
    <div class="fam-body">
        <div ref="box" class="layers">
            <svg class="links" :width="size.w" :height="size.h" aria-hidden="true">
                <path v-for="(p, n) in paths" :key="n" :d="p.d" :class="['sys-' + p.sys, { on: active !== null && (p.from === active || p.to === active), off: active !== null && p.from !== active && p.to !== active }]" />
            </svg>
            <div v-for="(col, n) in columns" :key="n" class="layer">
                <div class="layer-head">Stage {{ n + 1 }}</div>
                <button v-for="id in col" :key="id" :ref="el => setNode(id, el)" type="button" class="pnode"
                    :class="{ sel: selected === id, dim: related && !related.has(id), hit: hit(id) }"
                    :aria-pressed="selected === id" @click="selected = selected === id ? null : id" @mouseenter="hover = id" @mouseleave="hover = null">
                    <Thumb type="pets" :row="idx.pets.get(id)" :size="26" />
                    <span>{{ idx.pets.get(id)?.n ?? '#' + id }}</span>
                </button>
            </div>
        </div>
        <aside v-if="selected !== null" class="pet-panel card">
            <div class="refs"><Ref type="pets" :id="selected" note="open details" /></div>
            <h3>Evolves from <small>{{ from.length }}</small></h3>
            <div v-if="from.length" class="refs"><Ref v-for="e in from" :key="e.from" type="pets" :id="e.from" :note="label(e)" /></div>
            <p v-else class="note">Starting pet.</p>
            <h3>Evolves into <small>{{ into.length }}</small></h3>
            <div v-if="into.length" class="refs"><Ref v-for="e in into" :key="e.to" type="pets" :id="e.to" :note="label(e)" /></div>
            <p v-else class="note">Final form.</p>
        </aside>
        <div v-if="loose.length" class="loose">
            <h3>No recorded evolution <small>{{ loose.length }}</small></h3>
            <div class="refs"><Ref v-for="id in loose" :key="id" type="pets" :id="id" /></div>
        </div>
    </div>
</template>
