<script setup>
import { computed } from 'vue';
import { idx } from '../data.js';
import Facts from '../components/Facts.vue';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import ItemIcon from '../components/ItemIcon.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const pet = computed(() => idx.pets.get(props.id));
const item = computed(() => idx.items.get(props.id));
</script>

<template>
    <NotFound v-if="!pet" what="pet" />
    <article v-else class="detail">
        <header class="head">
            <ItemIcon :im="item?.im" :size="64" />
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
        <section v-if="pet.evo?.length" class="card">
            <h3>Evolution</h3>
            <ul class="plain">
                <li v-for="(e, n) in pet.evo" :key="n">
                    {{ e.sys }} → <Ref type="pets" :id="e.to" /><small v-if="e.p !== undefined"> ({{ e.p }}%)</small>
                </li>
            </ul>
        </section>
        <Refs title="Eats" type="items" :list="pet.eats ?? []" />
    </article>
</template>
