<script setup>
import { computed } from 'vue';
import { idx, fmt } from '../data.js';
import Facts from '../components/Facts.vue';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const npc = computed(() => idx.npcs.get(props.id));
</script>

<template>
    <NotFound v-if="!npc" what="NPC" />
    <article v-else class="detail">
        <header class="head">
            <img v-if="npc.img" :src="'/data/' + npc.img" alt="" class="portrait">
            <div>
                <h1>{{ npc.n }}</h1>
                <p class="sub">NPC #{{ npc.i }}<template v-if="npc.k"> · {{ npc.k }}</template></p>
            </div>
        </header>
        <div class="grid">
            <section class="card">
                <h3>Info</h3>
                <Facts :rows="[['Level', npc.lv], ['HP', npc.hp && fmt(npc.hp)], ['Kind', npc.k]]" />
            </section>
            <section v-if="npc.at?.length" class="card">
                <h3>Locations</h3>
                <ul class="plain">
                    <li v-for="([map, spots], n) in npc.at" :key="n">
                        <Ref type="maps" :id="map" /><small v-if="spots.length"> at {{ spots.map(p => p.join(', ')).join(' · ') }}</small>
                    </li>
                </ul>
            </section>
        </div>
        <Refs :title="npc.shopSrc === 'codex' ? 'Shop · codex list (not in Miriel shop data)' : 'Shop · Miriel'" type="items" :list="npc.shop ?? []" />
        <Refs title="Gives quests" type="quests" :list="idx.npcQuests[npc.i] ?? []" />
    </article>
</template>
