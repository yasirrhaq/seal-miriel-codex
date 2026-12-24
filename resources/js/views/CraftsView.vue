<script setup>
import { computed } from 'vue';
import { idx } from '../data.js';
import Refs from '../components/Refs.vue';
import Thumb from '../components/Thumb.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const craft = computed(() => idx.crafts.get(props.id));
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
        <Refs title="Materials" type="items" :list="craft.m ?? []" />
        <Refs title="Manual" type="items" :list="craft.man ?? []" />
        <Refs title="Makes" type="items" :list="craft.out ?? []" />
        <p v-if="craft.note" class="note">{{ craft.note }}</p>
    </article>
</template>
