<script setup>
import { computed } from 'vue';
import Thumb from './Thumb.vue';

// The class path of one line: 1st job, its 2nd jobs, and the 3rd job each of those leads to.
// jobs = [[1st], [2nd...], [3rd...]] with { name, list }; thirdOf maps a 2nd job name to its 3rd job names.
const props = defineProps({ jobs: Array, thirdOf: Function });
const emit = defineEmits(['pick']);
const root = computed(() => props.jobs[0][0] ?? null);
const branches = computed(() => props.jobs[1].map(j => ({ job: j, next: props.jobs[2].filter(t => props.thirdOf(j.name).includes(t.name)) })));
// highest-level skill: the lowest ones (basic combos) look the same for every class
const icon = j => j.list.at(-1);
</script>

<template>
    <div v-if="root" class="class-tree" role="group" aria-label="Class path">
        <button type="button" class="class-node root" @click="emit('pick', root.name)">
            <Thumb type="skills" :row="icon(root)" :size="28" />
            <span><b>{{ root.name }}</b><small>1st job · {{ root.list.length }} skills</small></span>
        </button>
        <div v-if="branches.length" class="class-kids">
            <div v-for="b in branches" :key="b.job.name" class="class-branch">
                <button type="button" class="class-node" @click="emit('pick', b.job.name)">
                    <Thumb type="skills" :row="icon(b.job)" :size="28" />
                    <span><b>{{ b.job.name }}</b><small>2nd job · {{ b.job.list.length }}</small></span>
                </button>
                <template v-for="t in b.next" :key="t.name">
                    <span class="class-link" aria-hidden="true"></span>
                    <button type="button" class="class-node third" @click="emit('pick', t.name)">
                        <Thumb type="skills" :row="icon(t)" :size="28" />
                        <span><b>{{ t.name }}</b><small>3rd job · {{ t.list.length }}</small></span>
                    </button>
                </template>
            </div>
        </div>
    </div>
</template>
