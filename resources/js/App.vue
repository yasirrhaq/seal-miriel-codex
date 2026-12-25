<script setup>
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { state, boot, idx } from './data.js';
import Thumb from './components/Thumb.vue';
import ModalHost from './components/ModalHost.vue';

// [path, label, icon type, icon record] — icons are game sprites resolved once data is in
const it = id => () => idx.items?.get(id);
const nav = [
    ['Database', [
        ['monsters', 'Monsters', 'monsters', () => ({ img: 'monsters/m1.webp' })],
        ['items', 'Items', 'items', it(112)],
        ['sets', 'Set bonuses', 'items', it(260)],
        ['compare', 'Compare items', 'items', it(6855)],
        ['skills', 'Skills', 'skills', () => ({ icon: 'skillicons/5.webp' })],
    ]],
    ['World', [
        ['maps', 'Maps', 'items', it(3676)],
        ['npcs', 'NPCs', 'npcs', () => idx.npcs?.get(361)],
        ['shops', 'NPC shops', 'items', it(749)],
        ['exchanges', 'Exchanges', 'items', it(1398)],
        ['dungeons', 'Dungeons & raids', 'monsters', () => ({ img: 'monsters/m302.webp' })],
        ['story', 'Main story', 'quests', () => ({})],
        ['quests', 'Quests', 'quests', () => ({})],
        ['letters', 'Letter quests', 'items', it(711)],
    ]],
    ['Crafting & refining', [
        ['crafts', 'Crafting', 'items', it(4371)],
        ['refining', 'Refining', 'items', it(432)],
    ]],
    ['Systems', [
        ['cooking', 'Cooking', 'items', it(5108)],
        ['fusion', 'Fusion', 'items', it(28607)],
        ['fishing', 'Fishing', 'items', it(48)],
        ['gathering', 'Gathering', 'items', it(2)],
        ['arcane', 'Arcane stones', 'items', it(26322)],
        ['individuality', 'Individuality', 'items', it(30359)],
        ['gems', 'Skill gems', 'items', it(27402)],
        ['buffs', 'Buffs & debuffs', 'items', it(9288)],
    ]],
    ['Other', [
        ['my-list', 'My list', 'quests', () => ({})],
        ['pets', 'Pets', 'items', it(99)],
        ['leveling', 'Levelling guide', 'monsters', () => ({ img: 'monsters/m1.webp' })],
        ['exp', 'EXP calculator', 'items', it(13357)],
    ]],
];

const theme = ref(document.documentElement.dataset.theme || 'dark');
watch(theme, t => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch {}
});

const year = new Date().getFullYear();
const menu = ref(false);
const route = useRoute();
watch(() => route.path, () => (menu.value = false));
</script>

<template>
    <a href="#main" class="skip">Skip to content</a>
    <div class="shell" :class="{ 'menu-open': menu }">
        <aside class="side">
            <div class="side-top">
                <RouterLink to="/" class="brand">Seal Miriel Codex<small>by Bugon</small></RouterLink>
                <button type="button" class="ghost theme" :aria-label="theme === 'dark' ? 'Use light theme' : 'Use dark theme'" @click="theme = theme === 'dark' ? 'light' : 'dark'">
                    {{ theme === 'dark' ? '☀' : '☾' }}
                </button>
            </div>
            <nav aria-label="Sections">
                <section v-for="[group, links] in nav" :key="group">
                    <h2 class="side-group">{{ group }}</h2>
                    <RouterLink v-for="[to, label, type, row] in links" :key="to" :to="'/' + to">
                        <Thumb v-if="state.ready" :type="type" :row="row()" :size="22" />
                        <span v-else class="icon blank" style="width:22px;height:22px" aria-hidden="true"></span>
                        {{ label }}
                    </RouterLink>
                </section>
            </nav>
        </aside>
        <button type="button" class="burger" :aria-expanded="menu" aria-label="Menu" @click="menu = !menu">☰</button>
        <div class="scrim" @click="menu = false"></div>
        <main id="main" class="main">
            <div v-if="state.error" class="boot" role="alert">
                <p>Data didn't load: {{ state.error }}</p>
                <button type="button" @click="boot">Try again</button>
            </div>
            <div v-else-if="!state.ready" class="boot" role="status">
                <div class="bar"><span :style="{ transform: `scaleX(${state.loaded / state.total})` }"></span></div>
                Loading data… {{ state.loaded }}/{{ state.total }}
            </div>
            <template v-else>
                <RouterView v-slot="{ Component, route: r }">
                    <KeepAlive :include="/List$/" :max="10">
                        <component :is="Component" :key="r.path" />
                    </KeepAlive>
                </RouterView>
                <ModalHost />
            </template>
            <footer class="site-foot">© {{ year }} Bugon · Seal Miriel Codex. Fan-made reference, not an official Seal Miriel site.</footer>
        </main>
    </div>
</template>
