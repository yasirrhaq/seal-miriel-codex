<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { db, idx, fmt, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import ItemIcon from '../components/ItemIcon.vue';
import Refs from '../components/Refs.vue';

// Recipes grouped like the game's manuals: type tabs, then one row per manual family
// ("Production Manual(KW)" 1..n), each level showing materials -> result.
const route = useRoute();
const TYPES = [
    ['Production', /Production Manual/i],
    // refinement covers manuals, tickets, scrolls and books ("Ref. Manual", "Refinement Ticket(XG)", "Refine Scroll")
    ['Refinement', /Refine(ment)?\b.*(Manual|Ticket|Scroll|Book)|Ref\. Manual/i],
    ['Bombs', /Bomb|Grenade|Dynamite/i],
    ['Gear', /Helmet|Top|Bottom|Shoes|Head|Chest|Ancient Knight|God Dragon|Advanced Manual/i],
    ['Other', /./],
];
const typeOf = n => TYPES.find(([, re]) => re.test(n))[0];
const familyOf = n => n.replace(/\s*\d+$/, '').trim();
const stepOf = n => +(n.match(/(\d+)$/)?.[1] ?? 0);
const name = id => idx.items.get(id)?.n ?? '';

const families = (() => {
    const m = new Map();
    for (const c of db.crafts) {
        const key = familyOf(c.n);
        if (!m.has(key)) m.set(key, { name: key, type: typeOf(c.n), list: [] });
        m.get(key).list.push(c);
    }
    for (const f of m.values()) f.list.sort((a, b) => stepOf(a.n) - stepOf(b.n) || a.i - b.i);
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
})();

const type = ref('Production');
// grade written in the recipe name: (XG), .XG, XG Aura ...; checked longest first so DG isn't read as G
const GRADES = ['XG', 'DG', 'G'];
const gradeOf = n => GRADES.find(g => new RegExp(`[(.\\s]${g}(?![a-z])`, 'i').test(n)) ?? '';
const grade = ref('');
const q = ref('');
const term = computed(() => q.value.trim());
// "Refinement Manual(G)5" is known in game as G5: search the short form too
const shortName = n => n.replace(/\((\w+)\)\s*(\d+)$/, ' $1$2');
const hitRecipe = c => !term.value || matches(c, term.value) || matches({ n: shortName(c.n), i: '' }, term.value)
    || (c.m ?? []).some(([id]) => matches({ n: name(id), i: id }, term.value))
    || (c.pool ?? c.out ?? []).some(([id]) => matches({ n: name(id), i: id }, term.value));
const shown = computed(() => families
    .filter(f => term.value || f.type === type.value)
    .map(f => ({ ...f, hits: f.list.filter(c => hitRecipe(c) && (!grade.value || gradeOf(c.n) === grade.value)) }))
    .filter(f => f.hits.length));
const counts = computed(() => Object.fromEntries(TYPES.map(([t]) => [t, families.filter(f => f.type === t).reduce((a, f) => a + f.list.length, 0)])));
const open = ref({});
const isOpen = f => open.value[f.name] ?? (!!term.value && shown.value.length <= 6);
const flip = f => (open.value = { ...open.value, [f.name]: !isOpen(f) });
// refinement manuals and tickets that exist as items but no recipe uses (G18-20, DG/XG tickets, ...)
const usedManuals = new Set(db.crafts.flatMap(c => c.man ?? []));
const noRecipe = db.items.filter(it => TYPES[1][1].test(it.n) && !usedManuals.has(it.i)).map(it => it.i);
const results = f => [...new Set(f.list.flatMap(c => (c.pool ?? c.out ?? []).map(([id]) => idx.items.get(id)?.c)).filter(Boolean))].join(', ');
</script>

<template>
    <header class="page-head">
        <h1>Crafting</h1>
        <span class="count">{{ fmt(db.crafts.length) }} recipes in {{ families.length }} manuals</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search a recipe, a material or what it makes" aria-label="Search recipes">
        <label>
            <span>Grade</span>
            <select v-model="grade"><option value="">All</option><option v-for="g in GRADES" :key="g" :value="g">{{ g }}</option></select>
        </label>
        <div v-if="!term" class="tabs" role="tablist">
            <button v-for="[t] in TYPES" :key="t" type="button" role="tab" :aria-selected="type === t" :class="{ on: type === t }" @click="type = t">{{ t }} <small>{{ counts[t] }}</small></button>
        </div>
    </form>
    <p v-if="term" class="note">Showing matches across every type.</p>
    <p v-if="!shown.length" class="empty">No recipe uses or makes “{{ q }}”.</p>

    <section v-for="f in shown" :key="f.name" class="card acc craft-family">
        <button type="button" class="acc-head" :aria-expanded="isOpen(f)" @click="flip(f)">
            <span class="craft-title">
                <Thumb type="crafts" :row="f.list[0]" :size="32" />
                <span class="line-head">{{ f.name }} <small>{{ f.hits.length }} {{ f.hits.length === 1 ? 'recipe' : 'recipes' }}<template v-if="results(f)"> · makes {{ results(f) }}</template></small></span>
            </span>
            <span class="chev" aria-hidden="true">▸</span>
        </button>
        <ol v-if="isOpen(f)" class="recipes">
            <li v-for="c in f.hits" :key="c.i" class="recipe">
                <span class="recipe-step" :title="c.n">{{ stepOf(c.n) || '•' }}</span>
                <div class="recipe-mats">
                    <RouterLink v-for="([id, k], j) in c.m ?? []" :key="j" :to="modalTo(route, 'items', id)" class="mat" :title="name(id)">
                        <ItemIcon :im="idx.items.get(id)?.im" :size="28" />
                        <small>×{{ fmt(k) }}</small>
                    </RouterLink>
                </div>
                <span class="arrow" aria-hidden="true">→</span>
                <div class="recipe-out">
                    <template v-if="c.pool">
                        <RouterLink v-for="[id, pct] in c.pool.slice(0, 6)" :key="id" :to="modalTo(route, 'items', id)" class="mat out" :title="`${name(id)} · ${pct}%`">
                            <ItemIcon :im="idx.items.get(id)?.im" :size="28" />
                            <small>{{ pct }}%</small>
                        </RouterLink>
                        <RouterLink v-if="c.pool.length > 6" :to="modalTo(route, 'crafts', c.i)" class="note">+{{ c.pool.length - 6 }} more</RouterLink>
                    </template>
                    <template v-else>
                        <RouterLink v-for="([id, k], j) in c.out ?? []" :key="j" :to="modalTo(route, 'items', id)" class="mat out" :title="name(id)">
                            <ItemIcon :im="idx.items.get(id)?.im" :size="28" />
                            <small v-if="k > 1">×{{ fmt(k) }}</small>
                        </RouterLink>
                        <span v-if="c.out?.length === 1" class="out-name">{{ name(c.out[0][0]) }}</span>
                        <span v-if="!c.out?.length" class="note">result not recorded</span>
                    </template>
                </div>
                <span class="recipe-end">
                    <span v-if="c.src === 'codex'" class="badge soft" title="Not in the Miriel recipe table; materials and results come from the codex (other server)">codex</span>
                    <span v-if="c.p !== undefined" class="badge">{{ c.p }}%</span>
                    <RouterLink :to="modalTo(route, 'crafts', c.i)" class="btn tiny">Details</RouterLink>
                </span>
            </li>
        </ol>
    </section>
    <template v-if="type === 'Refinement' && !term && !grade">
        <Refs title="Refinement manuals and tickets with no recipe" type="items" :list="noRecipe" />
        <p class="note">These exist as items but no Miriel or codex recipe makes them; open one to see whether a monster, shop or trade gives it.</p>
    </template>
    <p class="note">Hover an icon for its name; click it to open the item. “Details” opens the full recipe. % under a result is its chance from the Miriel recipe table. Rows marked “codex” aren't in the Miriel recipe table: their materials and results come from the codex (another server) and may not match Miriel.</p>
</template>
