<script setup>
import { ref, computed } from 'vue';
import { idx, load } from '../data.js';
import Facts from '../components/Facts.vue';
import Ref from '../components/Ref.vue';
import Thumb from '../components/Thumb.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const skill = computed(() => idx.skills.get(props.id));

// skill tree record: [maxLv, prereq skill, prereq level, char level per skill level, SP per level]
const tree = ref(null);
load('skilltree').then(t => (tree.value = t)).catch(() => {});
const rec = computed(() => tree.value?.rec[props.id] ?? null);
const unlocks = computed(() => Object.entries(tree.value?.rec ?? {}).filter(([, r]) => r[1] === props.id).map(([id, r]) => [+id, r[2]]));

// show only level-table columns that have a value somewhere
const COLS = [['ap', 'AP'], ['cd', 'Cooldown'], ['dur', 'Duration'], ['rng', 'Range'], ['dmg', 'Damage %'], ['text', 'Effect']];
const rows = computed(() => {
    const n = Math.max(skill.value.lv?.length ?? 0, rec.value?.[3]?.length ?? 0);
    return Array.from({ length: n }, (_, k) => ({ lv: k + 1, ...(skill.value.lv?.[k] ?? {}), char: rec.value?.[3]?.[k], sp: rec.value?.[4]?.[k] }));
});
const cols = computed(() => [
    ...(rec.value ? [['char', 'Char. lv'], ['sp', 'SP']] : [['req', 'Req. lv']]),
    ...COLS,
].filter(([k]) => rows.value.some(l => l[k] !== undefined && l[k] !== null)));
</script>

<template>
    <NotFound v-if="!skill" what="skill" />
    <article v-else class="detail">
        <header class="head">
            <Thumb type="skills" :row="skill" :size="48" />
            <div>
                <h1>{{ skill.n }}</h1>
                <p class="sub">Skill #{{ skill.i }} · {{ skill.j }}</p>
            </div>
        </header>
        <p v-if="skill.d" class="desc">{{ skill.d }}</p>
        <div class="grid">
            <section class="card">
                <h3>Info</h3>
                <Facts :rows="[['Class', skill.j], ['Type', skill.type], ['Element', skill.el], ['Learn at', rec?.[3]?.[0] ?? skill.req], ['Max level', rec?.[0] ?? skill.max]]" />
            </section>
            <section class="card">
                <h3>Skill tree</h3>
                <p v-if="rec?.[1]" class="evo-row"><span class="evo-label">Take first</span><Ref type="skills" :id="rec[1]" :note="`to Lv ${rec[2]}`" /></p>
                <p v-else-if="rec" class="note">No skill needed first.</p>
                <p v-else-if="skill.pre" class="evo-row"><span class="evo-label">Take first</span><Ref type="skills" :id="skill.pre[0]" :note="`Lv ${skill.pre[1]} (unverified)`" /></p>
                <div v-if="unlocks.length" class="evo-row">
                    <span class="evo-label">Unlocks</span>
                    <div class="refs"><Ref v-for="[id, lv] in unlocks" :key="id" type="skills" :id="id" :note="`at Lv ${lv}`" /></div>
                </div>
            </section>
        </div>
        <section v-if="rows.length && cols.length" class="card">
            <h3>Per level</h3>
            <div class="table-wrap">
                <table class="list">
                    <thead><tr><th scope="col">Lv</th><th v-for="[, l] in cols" :key="l" scope="col">{{ l }}</th></tr></thead>
                    <tbody>
                        <tr v-for="l in rows" :key="l.lv">
                            <td>{{ l.lv }}</td>
                            <td v-for="[k] in cols" :key="k">{{ l[k] ?? '' }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </article>
</template>
