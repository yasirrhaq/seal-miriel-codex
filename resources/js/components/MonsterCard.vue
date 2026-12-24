<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, modalTo } from '../data.js';
import Thumb from './Thumb.vue';
import Ref from './Ref.vue';

// Reunion-style Bale card: portrait, badges, locations, stat strip, top drops.
const props = defineProps({ mon: Object });
const route = useRoute();
const TOP = 8;
const drops = computed(() => (props.mon.drops ?? []).flatMap(([group, ids]) => ids.map(id => [id, group])));
const places = computed(() => (props.mon.maps ?? []).slice(0, 4));
</script>

<template>
    <div class="mon-head">
        <Thumb type="monsters" :row="mon" :size="64" />
        <div>
            <div class="badges">
                <span class="badge">Lv {{ mon.lv ?? '?' }}</span>
                <span v-if="/^\[Boss\]/i.test(mon.n)" class="badge boss">Boss</span>
                <span v-if="mon.el" class="badge" :data-el="mon.el">{{ mon.el }}</span>
                <span v-if="mon.k" class="badge soft">{{ mon.k }}</span>
                <span v-if="mon.src !== 'codex'" class="badge miriel" title="Name, level, HP and drops from Miriel">Miriel</span>
            </div>
            <RouterLink :to="modalTo(route, 'monsters', mon.i)" class="mon-name">{{ mon.n }}</RouterLink>
        </div>
    </div>
    <p v-if="mon.mmaps?.length" class="where">📍 {{ mon.mmaps.join(' · ') }}</p>
    <p v-else-if="places.length" class="where">
        📍
        <template v-for="(m, n) in places" :key="m">
            <RouterLink :to="modalTo(route, 'maps', m)">{{ idx.maps.get(m)?.n ?? '#' + m }}</RouterLink><span v-if="n < places.length - 1"> · </span>
        </template>
        <span v-if="mon.maps.length > places.length"> +{{ mon.maps.length - places.length }}</span>
    </p>
    <dl class="strip">
        <div><dt>HP</dt><dd>{{ fmt(mon.hp) }}</dd></div>
        <div><dt>ATK</dt><dd>{{ fmt(mon.atk) }}</dd></div>
        <div><dt>DEF</dt><dd>{{ fmt(mon.def) }}</dd></div>
        <div><dt>EXP</dt><dd>{{ fmt(mon.exp) }}</dd></div>
    </dl>
    <ul v-if="drops.length" class="drops">
        <li v-for="[id, group] in drops.slice(0, TOP)" :key="id + group" :data-tier="group">
            <Ref type="items" :id="id" />
            <span class="tier" :data-tier="group">{{ group }}</span>
        </li>
    </ul>
    <p v-else class="note">No recorded drops.</p>
    <RouterLink v-if="drops.length > TOP" :to="modalTo(route, 'monsters', mon.i)" class="more-link">All drops ({{ drops.length }})</RouterLink>
</template>
