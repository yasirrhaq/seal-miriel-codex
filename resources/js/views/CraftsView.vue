<script setup>
import { ref, computed, watch } from 'vue';
import { idx, fmt, itemDetail } from '../data.js';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import Thumb from '../components/Thumb.vue';
import Facts from '../components/Facts.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const craft = computed(() => idx.crafts.get(props.id));
// the manual's own text often names what it makes; show it next to the recorded results
const manualText = ref('');
watch(() => craft.value?.man?.[0], async id => {
    manualText.value = '';
    if (id) manualText.value = (await itemDetail(id).catch(() => ({}))).d ?? '';
}, { immediate: true });
const pool = computed(() => [...(craft.value?.pool ?? [])].sort((a, b) => b[1] - a[1]));
</script>

<template>
    <NotFound v-if="!craft" what="recipe" />
    <article v-else class="detail">
        <header class="head">
            <Thumb type="crafts" :row="craft" :size="56" />
            <div>
                <h1>{{ craft.n }}</h1>
                <p class="sub">Recipe #{{ craft.i }}<template v-if="craft.p"> · {{ craft.p }}% success</template></p>
            </div>
        </header>
        <p v-if="manualText" class="desc">{{ manualText }}</p>
        <p v-if="craft.src === 'codex'" class="warn-note">This recipe isn't in the Miriel recipe table. Its materials{{ craft.out?.length ? ' and results' : '' }} come from the codex (another server) and may not match Miriel; some codex recipes list obviously wrong materials.</p>

        <div class="grid">
            <section class="card">
                <h3>Info</h3>
                <Facts :rows="[['Fee', craft.fee ? fmt(craft.fee) + ' Cegel' : null], ['Crafting EXP', craft.exp ? fmt(craft.exp) : null], ['Results from', craft.pool ? 'Miriel recipe table' : craft.out ? 'codex (manual text)' : null]]" />
                <div v-if="craft.man?.length" class="evo-row"><span class="evo-label">Manual</span><div class="refs"><Ref v-for="id in craft.man" :key="id" type="items" :id="id" /></div></div>
            </section>
        </div>

        <Refs title="Materials" type="items" :list="craft.m ?? []" />

        <section v-if="pool.length" class="card">
            <h3>You get one of <small>{{ pool.length }} results · chances from the Miriel recipe table</small></h3>
            <ul class="pool">
                <li v-for="[id, pct] in pool" :key="id">
                    <Ref type="items" :id="id" />
                    <span class="rate" :style="{ '--p': Math.min(100, pct) + '%' }">{{ pct }}%</span>
                </li>
            </ul>
        </section>
        <template v-else-if="craft.out?.length">
            <Refs title="Makes" type="items" :list="craft.out" />
            <p v-if="craft.note" class="note">{{ craft.note }}</p>
        </template>
        <p v-else class="empty">The result isn't recorded in the Miriel or codex recipe tables. The manual's description above is the only hint.</p>
    </article>
</template>
