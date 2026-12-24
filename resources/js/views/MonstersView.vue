<script setup>
import { computed } from 'vue';
import { idx, fmt } from '../data.js';
import Facts from '../components/Facts.vue';
import Refs from '../components/Refs.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const mon = computed(() => idx.monsters.get(props.id));
const facts = computed(() => [
    ['Level', mon.value.lv],
    ['HP', fmt(mon.value.hp)],
    ['Attack', mon.value.atk && fmt(mon.value.atk)],
    ['Defense', mon.value.def && fmt(mon.value.def)],
    ['Evasion', mon.value.eva && fmt(mon.value.eva)],
    ['EXP', mon.value.exp && fmt(mon.value.exp)],
    ['Element', mon.value.el],
    ['Kind', mon.value.k],
    ['Miriel locations', mon.value.mmaps],
]);
</script>

<template>
    <NotFound v-if="!mon" what="monster" />
    <article v-else class="detail">
        <header class="head">
            <img v-if="mon.img" :src="'/data/' + mon.img" alt="" class="portrait">
            <div>
                <h1>{{ mon.n }}</h1>
                <p class="sub">Monster #{{ mon.i }} · Level {{ mon.lv }}</p>
            </div>
        </header>
        <div class="grid">
            <section class="card">
                <h3>Stats</h3>
                <Facts :rows="facts" />
                <p class="note">{{ mon.src === 'codex' ? 'Data: Codex' : 'Data: Miriel (name, level, HP, drops); other stats from Codex' }}</p>
            </section>
        </div>
        <Refs v-for="[group, ids] in mon.drops ?? []" :key="group" :title="'Drops · ' + group" type="items" :list="ids" :tier="group" />
        <p v-if="!mon.drops?.length" class="empty">No recorded drops.</p>
        <Refs title="Found on maps" type="maps" :list="mon.maps ?? []" />
    </article>
</template>
