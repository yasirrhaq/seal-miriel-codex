<script setup>
import { computed } from 'vue';
import { idx } from '../data.js';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import Thumb from '../components/Thumb.vue';
import SpawnMap from '../components/SpawnMap.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const map = computed(() => idx.maps.get(props.id));
const mons = computed(() => (map.value.mons ?? [])
    .map(id => [id, 0, map.value.cnt?.[id] ? `${map.value.cnt[id]} spawns` : undefined])
    .sort((a, b) => (idx.monsters.get(a[0])?.lv ?? 0) - (idx.monsters.get(b[0])?.lv ?? 0)));
</script>

<template>
    <NotFound v-if="!map" what="map" />
    <article v-else class="detail">
        <header class="head">
            <Thumb type="maps" :row="map" :size="56" />
            <div>
                <h1>{{ map.n }}</h1>
                <p class="sub">Map #{{ map.i }}<template v-if="map.k"> · {{ map.k }}</template></p>
            </div>
        </header>
        <SpawnMap v-if="map.img" :map="map" />
        <section v-if="map.gates?.length" class="card">
            <h3>Exits</h3>
            <ul class="plain">
                <li v-for="g in map.gates" :key="g.n + g.to">
                    {{ g.n }} → <Ref type="maps" :id="g.to" /><small v-if="g.lv"> (level {{ g.lv }}+)</small>
                </li>
            </ul>
        </section>
        <Refs :title="map.img ? 'All monsters' : 'Monsters'" type="monsters" :list="mons" />
        <Refs title="NPCs" type="npcs" :list="map.npcs ?? []" />
    </article>
</template>
