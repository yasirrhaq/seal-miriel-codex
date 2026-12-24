<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, modalTo } from '../data.js';
import Thumb from './Thumb.vue';

// One job's in-game skill tree: icons in their board slots, arrows from each prerequisite
// (labelled with the level it needs) and a badge with the character level to learn it.
const props = defineProps({ job: Object, rec: Object });
const route = useRoute();
const ICON = 32, PAD = 14;
const SCALE = 36 / ICON; // fixed scale: every icon is 36 px, same as the list tiles
const [tx, ty, tw, th] = props.job.tree;
const W = tw + PAD * 2, H = th + PAD * 2;
const slots = computed(() => Object.entries(props.job.slots).map(([id, [x, y]]) => {
    const r = props.rec[id] ?? [];
    return { id: +id, x: x - tx + PAD, y: y - ty + PAD, row: idx.skills.get(+id), pre: r[1], preLv: r[2], learn: r[3]?.[0], max: r[0] };
}));
const at = computed(() => new Map(slots.value.map(s => [s.id, s])));
const links = computed(() => {
    return slots.value.filter(s => s.pre && at.value.has(s.pre)).map(s => {
        const a = at.value.get(s.pre), c = ICON / 2;
        // leave the arrow at the icon edge, not its centre
        const x1 = a.x + c, y1 = a.y + c, x2 = s.x + c, y2 = s.y + c, len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const k = (c + 2) / len;
        return { from: a.id, to: s.id, lv: s.preLv, x1: x1 + (x2 - x1) * k, y1: y1 + (y2 - y1) * k, x2: x2 - (x2 - x1) * k, y2: y2 - (y2 - y1) * k };
    });
});
const hover = ref(null);
// hovering a skill lights up its whole prerequisite chain and what it unlocks
const chain = computed(() => {
    if (hover.value === null) return null;
    const s = new Set([hover.value]);
    for (let id = hover.value; at.value.get(id)?.pre && !s.has(at.value.get(id).pre);) s.add((id = at.value.get(id).pre));
    for (const l of links.value) if (l.from === hover.value) s.add(l.to);
    return s;
});
const pct = v => `${(v / W) * 100}%`;
const pctY = v => `${(v / H) * 100}%`;
const tip = s => [s.row?.n ?? `#${s.id}`, s.learn ? `learn at Lv ${s.learn}` : '', s.pre && at.value.has(s.pre) ? `needs ${at.value.get(s.pre).row?.n} Lv ${s.preLv}` : '', s.max ? `max Lv ${s.max}` : ''].filter(Boolean).join(' · ');
</script>

<template>
    <div class="board-wrap">
    <div class="board" :style="{ width: `${W * SCALE}px`, aspectRatio: `${W} / ${H}` }">
        <svg :viewBox="`0 0 ${W} ${H}`" aria-hidden="true">
            <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" /></marker>
            </defs>
            <g v-for="l in links" :key="l.from + '-' + l.to" :class="{ on: chain && chain.has(l.from) && chain.has(l.to), off: chain && !(chain.has(l.from) && chain.has(l.to)) }">
                <line :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" marker-end="url(#arrow)" />
                <text v-if="l.lv" :x="(l.x1 + l.x2) / 2" :y="(l.y1 + l.y2) / 2 - 2.5">{{ l.lv }}</text>
            </g>
        </svg>
        <RouterLink v-for="s in slots" :key="s.id" :to="modalTo(route, 'skills', s.id)" class="bslot"
            :class="{ dim: chain && !chain.has(s.id), on: hover === s.id }"
            :style="{ left: pct(s.x), top: pctY(s.y), width: pct(ICON) }"
            :title="tip(s)" :aria-label="tip(s)"
            @mouseenter="hover = s.id" @mouseleave="hover = null" @focus="hover = s.id" @blur="hover = null">
            <Thumb type="skills" :row="s.row" :size="64" />
            <span v-if="s.learn" class="learn">{{ s.learn }}</span>
        </RouterLink>
    </div>
    </div>
</template>
