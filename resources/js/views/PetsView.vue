<script setup>
import { computed } from 'vue';
import { idx } from '../data.js';
import Facts from '../components/Facts.vue';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import Thumb from '../components/Thumb.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const pet = computed(() => idx.pets.get(props.id));
const item = computed(() => idx.items.get(props.id));
const SYS = { growth: 'Growth', stage: 'Stage', master: 'Pet Master', smelt: 'Soul smelting' };
const pct = e => (e.p !== undefined ? `${e.p}%` : undefined);

// growth evolutions come in paths (codex `group`): one catalyst, a list of path items, several possible results
const paths = computed(() => {
    const byGroup = new Map();
    for (const e of pet.value.evo ?? []) if (e.sys === 'growth') {
        if (!byGroup.has(e.group)) byGroup.set(e.group, { cat: e.cat, diet: e.diet ?? [], res: [] });
        const g = byGroup.get(e.group);
        if (!g.res.some(r => r.to === e.to)) g.res.push(e);
    }
    return [...byGroup.values()];
});
const other = computed(() => {
    const seen = new Set();
    return (pet.value.evo ?? []).filter(e => e.sys !== 'growth' && e.to !== props.id && !seen.has(e.sys + e.to) && seen.add(e.sys + e.to));
});
const from = computed(() => {
    const seen = new Set();
    return (idx.petFrom[props.id] ?? []).filter(e => !seen.has(e.sys + e.from) && seen.add(e.sys + e.from));
});
</script>

<template>
    <NotFound v-if="!pet" what="pet" />
    <article v-else class="detail">
        <header class="head">
            <Thumb type="pets" :row="pet" :size="64" />
            <div>
                <h1>{{ pet.n }}</h1>
                <p class="sub">Pet #{{ pet.i }}<template v-if="pet.fam"> · {{ pet.fam }}</template></p>
            </div>
        </header>
        <p v-if="pet.d" class="desc">{{ pet.d }}</p>
        <div class="grid">
            <section class="card">
                <h3>Info</h3>
                <Facts :rows="[['Kind', pet.kind], ['Family', pet.fam], ['Generation', pet.gen], ['Level', pet.lv]]" />
                <div v-if="item" class="refs"><Ref type="items" :id="pet.i" note="item details" /></div>
            </section>
            <section v-if="pet.stats?.length" class="card">
                <h3>Stats</h3>
                <Facts :rows="pet.stats.map(([k, v]) => [k, v])" />
            </section>
            <section v-if="pet.food" class="card">
                <h3>Food</h3>
                <div class="refs"><Ref type="items" :id="pet.food" /></div>
            </section>
        </div>

        <section v-if="from.length" class="card">
            <h3>Evolves from <small>{{ from.length }}</small></h3>
            <div class="refs"><Ref v-for="e in from" :key="e.sys + e.from" type="pets" :id="e.from" :note="[SYS[e.sys] ?? e.sys, pct(e)].filter(Boolean).join(' ')" /></div>
        </section>

        <section v-if="paths.length" class="card">
            <h3>Growth evolution <small>{{ paths.length }} {{ paths.length === 1 ? 'path' : 'paths' }}</small></h3>
            <p class="note">At +9 [100%] the Pet Trainer evolves the pet. Each path uses its catalyst and items; the result is one of the pets listed, with the chance shown.</p>
            <div v-for="(path, n) in paths" :key="n" class="evo-path">
                <div class="evo-row">
                    <b>Path {{ n + 1 }}</b>
                    <Ref v-if="path.cat" type="items" :id="path.cat" note="catalyst" />
                </div>
                <div class="evo-row">
                    <span class="evo-label">Becomes</span>
                    <div class="refs"><Ref v-for="r in path.res" :key="r.to" type="pets" :id="r.to" :note="pct(r)" /></div>
                </div>
                <div v-if="path.diet.length" class="evo-row">
                    <span class="evo-label">Path items <small>{{ path.diet.length }}</small></span>
                    <div class="refs"><Ref v-for="id in path.diet" :key="id" type="items" :id="id" /></div>
                </div>
            </div>
        </section>
        <p v-else-if="!other.length" class="note">Final form: no evolution listed.</p>

        <section v-if="other.length" class="card">
            <h3>Other evolutions <small>{{ other.length }}</small></h3>
            <div class="refs"><Ref v-for="e in other" :key="e.sys + e.to" type="pets" :id="e.to" :note="[SYS[e.sys] ?? e.sys, pct(e)].filter(Boolean).join(' ')" /></div>
        </section>
        <Refs title="Eats" type="items" :list="pet.eats ?? []" />
    </article>
</template>
