<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { modalTo } from '../data.js';
import Thumb from './Thumb.vue';
import SkillBoard from './SkillBoard.vue';

// One job in the class tree: framed header (icon, tier, name, first learn level) over its skill board.
const props = defineProps({ job: Object, tier: String, board: Object, rec: Object });
const route = useRoute();
// the level its skills start at, from the skill tree table (falls back to the skill list)
const from = computed(() => {
    const lv = props.job.list.map(s => props.rec?.[s.i]?.[3]?.[0] ?? s.req).filter(Boolean);
    return lv.length ? Math.min(...lv) : null;
});
</script>

<template>
    <section :id="'job-' + job.name" class="job-panel">
        <header class="jp-head">
            <Thumb type="skills" :row="job.list.at(-1)" :size="34" />
            <div>
                <small>{{ tier }}</small>
                <b>{{ job.name }}</b>
                <small v-if="from">skills from Lv {{ from }} · {{ job.list.length }} skills</small>
            </div>
        </header>
        <div class="jp-body">
            <SkillBoard v-if="board" :job="board" :rec="rec" />
            <div v-else class="skill-grid">
                <RouterLink v-for="s in job.list" :key="s.i" :to="modalTo(route, 'skills', s.i)" class="skill-tile">
                    <Thumb type="skills" :row="s" :size="36" />
                    <span>{{ s.n }}</span>
                    <small v-if="s.req">Lv {{ s.req }}</small>
                </RouterLink>
            </div>
        </div>
    </section>
</template>
