<script setup>
import { ref, computed, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { db, fmt, matches, modalTo, load } from '../data.js';
import Thumb from '../components/Thumb.vue';
import SkillBoard from '../components/SkillBoard.vue';
import ClassTree from '../components/ClassTree.vue';
import JobPanel from '../components/JobPanel.vue';

// Basic skills first, then one card per class line: 1st job, its 2nd jobs, their 3rd jobs.
const route = useRoute();
const JOBS = { 1: 'Warrior', 2: 'Knight', 3: 'Jester', 4: 'Mage', 5: 'Priest', 6: 'Craftsman', 9: 'Hunter', 31: 'Cook', 11: 'Berserker', 12: 'Renegade', 13: 'Assassin', 14: 'Ice Wizard', 15: 'Templar', 16: 'Demolitionist', 19: 'Archer', 21: 'Swordmaster', 22: 'Defender', 23: 'Gambler', 24: 'Fire Wizard', 25: 'Apostle', 26: 'Artisan', 29: 'Gunner', 131: 'Chef', 231: 'Food Fighter', 1011: 'Hellbringer', 1012: 'Gladiator', 1013: 'Shadow Dancer', 1014: 'Frostlord', 1015: 'Crusader', 1016: 'Devastator', 1019: 'Windrunner', 1021: 'Bloodreaver', 1022: 'Paladin', 1023: 'High Roller', 1024: 'Pyromancer', 1025: 'Lightbringer', 1026: 'Warforger', 1029: 'Sharpshooter', 1131: 'Feastmaster', 1231: 'Grill Slayer' };
// base classes are listed, not derived: Cook is 31, which a digit rule would file under Warrior (1).
// 2nd job = base + 10/20 (Cook: +100/+200), 3rd job = 2nd + 1000
const BASE = [1, 2, 3, 4, 5, 6, 9, 31];
const firstOf = id => (id >= 1000 ? firstOf(id - 1000) : BASE.includes(id) ? id : id >= 100 ? id % 100 : id % 10);
const tierOf = id => (id >= 1000 ? 3 : BASE.includes(id) ? 1 : 2);
const idOf = Object.fromEntries(Object.entries(JOBS).map(([id, n]) => [n, +id]));
const BASIC = { Common: 'Common', 'Element / passive': 'Element & passive' };

const q = ref('');
const term = computed(() => q.value.trim());
const skills = computed(() => db.skills.filter(s => !term.value || matches(s, term.value) || matches({ n: s.j ?? '', i: '' }, term.value)));
const byClass = computed(() => {
    const m = new Map();
    for (const s of skills.value) {
        if (!m.has(s.j)) m.set(s.j, []);
        m.get(s.j).push(s);
    }
    for (const list of m.values()) list.sort((a, b) => (a.req ?? 0) - (b.req ?? 0) || a.i - b.i);
    return m;
});
const basic = computed(() => Object.entries(BASIC).map(([j, label]) => ({ label, list: byClass.value.get(j) ?? [] })).filter(g => g.list.length));
const lines = computed(() => Object.entries(JOBS).filter(([id]) => tierOf(+id) === 1).map(([id, name]) => {
    const jobs = [1, 2, 3].map(t => Object.entries(JOBS)
        .filter(([j]) => tierOf(+j) === t && firstOf(+j) === +id)
        .map(([, n]) => ({ name: n, list: byClass.value.get(n) ?? [] }))
        .filter(x => x.list.length));
    return { name, jobs, total: jobs.flat().reduce((a, x) => a + x.list.length, 0) };
}).filter(l => l.total));
// classes the id table doesn't place (e.g. Beggar)
const other = computed(() => [...byClass.value].filter(([j]) => !BASIC[j] && !(j in idOf)).map(([name, list]) => ({ name, list })));
const TIER = ['1st job', '2nd job', '3rd job'];
// one colour per branch of the class tree (left warm, right cool, like the in-game advancement screen)
const BRANCH = ['#e98a6f', '#6fb3ea', '#8fd18f', '#c79af0'];

// in-game tree boards; until they load (or for a job without one) the tile grid is shown
const tree = ref(null);
load('skilltree').then(t => (tree.value = t)).catch(() => {});
const view = ref('tree');
const boardFor = name => (view.value === 'tree' && !term.value ? tree.value?.jobs[idOf[name]] : null);

// accordion: closed by default, a search opens every card that has a match
const open = ref({});
const isOpen = key => open.value[key] ?? !!term.value;
const flip = key => (open.value = { ...open.value, [key]: !isOpen(key) });

// class tree: a 3rd job (id + 1000) belongs to the 2nd job it came from
const thirdOf = second => Object.entries(JOBS).filter(([id]) => +id >= 1000 && +id - 1000 === idOf[second]).map(([, n]) => n);
// clicking a job in the class tree opens the card and jumps to that job's board
async function pickJob(line, name) {
    open.value = { ...open.value, [line]: true };
    await nextTick();
    document.getElementById('job-' + name)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
</script>

<template>
    <header class="page-head">
        <h1>Skills</h1>
        <span class="count">{{ fmt(skills.length) }} of {{ fmt(db.skills.length) }}</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" placeholder="Search a skill or a class" aria-label="Search skills">
        <div class="tabs" role="group" aria-label="Layout">
            <button type="button" :class="{ on: view === 'tree' }" :aria-pressed="view === 'tree'" @click="view = 'tree'">Skill tree</button>
            <button type="button" :class="{ on: view === 'list' }" :aria-pressed="view === 'list'" @click="view = 'list'">List</button>
        </div>
    </form>
    <p v-if="!skills.length" class="empty">No skill matches “{{ q }}”.</p>
    <p v-else-if="view === 'tree' && !term" class="note">Arrows point from the skill you need first; the number on an arrow is the level that skill needs, the badge is the character level to learn it. Hover a skill to light up its path.</p>

    <section v-if="basic.length" class="card skill-line acc">
        <button type="button" class="acc-head" :aria-expanded="isOpen('basic')" @click="flip('basic')">
            <span class="line-head">Basic skills <small>everyone · {{ basic.reduce((a, g) => a + g.list.length, 0) }} skills</small></span>
            <span class="chev" aria-hidden="true">▸</span>
        </button>
        <div v-for="g in isOpen('basic') ? basic : []" :key="g.label" class="job-block">
            <h3>{{ g.label }} <small>{{ g.list.length }}</small></h3>
            <div class="skill-grid">
                <RouterLink v-for="s in g.list" :key="s.i" :to="modalTo(route, 'skills', s.i)" class="skill-tile">
                    <Thumb type="skills" :row="s" :size="36" />
                    <span>{{ s.n }}</span>
                    <small v-if="s.req">Lv {{ s.req }}</small>
                </RouterLink>
            </div>
        </div>
    </section>

    <div class="line-grid">
        <section v-for="l in lines" :key="l.name" class="card skill-line acc">
            <button type="button" class="acc-head" :aria-expanded="isOpen(l.name)" @click="flip(l.name)">
                <span class="line-head">{{ l.name }} <small>{{ l.total }} skills · {{ l.jobs.flat().map(j => j.name).join(', ') }}</small></span>
                <span class="chev" aria-hidden="true">▸</span>
            </button>
            <!-- closed: compact class path; open: the full tree, 1st job on top, each 2nd job branching down to its 3rd job -->
            <ClassTree v-if="!isOpen(l.name)" :jobs="l.jobs" :third-of="thirdOf" @pick="name => pickJob(l.name, name)" />
            <div v-else class="jobtree">
                <div class="jt-root">
                    <JobPanel v-if="l.jobs[0][0]" :job="l.jobs[0][0]" tier="1st job" :board="boardFor(l.jobs[0][0].name)" :rec="tree?.rec" />
                </div>
                <div v-if="l.jobs[1].length" class="jt-branches">
                    <div v-for="(b, n) in l.jobs[1]" :key="b.name" class="jt-col" :style="{ '--branch': BRANCH[n % BRANCH.length] }">
                        <JobPanel :job="b" tier="2nd job" :board="boardFor(b.name)" :rec="tree?.rec" />
                        <template v-for="t in l.jobs[2].filter(x => thirdOf(b.name).includes(x.name))" :key="t.name">
                            <div class="jt-down" aria-hidden="true"></div>
                            <JobPanel :job="t" tier="3rd job" :board="boardFor(t.name)" :rec="tree?.rec" />
                        </template>
                    </div>
                </div>
            </div>
        </section>
        <section v-for="o in other" :key="o.name" class="card skill-line acc">
            <button type="button" class="acc-head" :aria-expanded="isOpen(o.name)" @click="flip(o.name)">
                <span class="line-head">{{ o.name }} <small>{{ o.list.length }} skills</small></span>
                <span class="chev" aria-hidden="true">▸</span>
            </button>
            <div v-if="isOpen(o.name)" class="skill-grid">
                <RouterLink v-for="s in o.list" :key="s.i" :to="modalTo(route, 'skills', s.i)" class="skill-tile">
                    <Thumb type="skills" :row="s" :size="36" />
                    <span>{{ s.n }}</span>
                    <small v-if="s.req">Lv {{ s.req }}</small>
                </RouterLink>
            </div>
        </section>
    </div>
</template>
