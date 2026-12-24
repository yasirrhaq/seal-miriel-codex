<script setup>
import { computed } from 'vue';
import { idx } from '../data.js';
import Facts from '../components/Facts.vue';
import Ref from '../components/Ref.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const skill = computed(() => idx.skills.get(props.id));
// show only level-table columns that have a value somewhere
const COLS = [['req', 'Req. lv'], ['ap', 'AP'], ['cd', 'Cooldown'], ['dur', 'Duration'], ['rng', 'Range'], ['dmg', 'Damage %'], ['text', 'Effect']];
const cols = computed(() => COLS.filter(([k]) => skill.value.lv?.some(l => l[k] !== undefined)));
</script>

<template>
    <NotFound v-if="!skill" what="skill" />
    <article v-else class="detail">
        <header class="head">
            <img v-if="skill.icon" :src="'/data/' + skill.icon" alt="" class="skill-icon">
            <div>
                <h1>{{ skill.n }}</h1>
                <p class="sub">Skill #{{ skill.i }} · {{ skill.j }}</p>
            </div>
        </header>
        <p v-if="skill.d" class="desc">{{ skill.d }}</p>
        <div class="grid">
            <section class="card">
                <h3>Info</h3>
                <Facts :rows="[['Class', skill.j], ['Type', skill.type], ['Element', skill.el], ['Required level', skill.req], ['Max level', skill.max]]" />
                <p v-if="skill.pre">Requires <Ref type="skills" :id="skill.pre[0]" /> level {{ skill.pre[1] }} <small class="note">(prerequisite is unverified in the source data)</small></p>
            </section>
        </div>
        <section v-if="skill.lv?.length && cols.length" class="card">
            <h3>Per level</h3>
            <div class="table-wrap">
                <table class="list">
                    <thead><tr><th scope="col">Lv</th><th v-for="[, l] in cols" :key="l" scope="col">{{ l }}</th></tr></thead>
                    <tbody>
                        <tr v-for="l in skill.lv" :key="l.lv">
                            <td>{{ l.lv }}</td>
                            <td v-for="[k] in cols" :key="k">{{ l[k] ?? '' }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </article>
</template>
