import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import { boot, TYPES } from './data.js';

const views = import.meta.glob('./views/*.vue');
const view = name => views[`./views/${name}.vue`];
const sections = Object.keys(TYPES);

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', component: view('Home') },
        ...sections.map(s => ({ path: `/${s}`, component: view(TYPES[s] + 'List') })),
        // records open as a modal; old /items/260 links land on the list with that modal open
        ...sections.map(s => ({ path: `/${s}/:id(\\d+)`, redirect: r => ({ path: `/${s}`, query: { m: `${s}-${r.params.id}` } }) })),
        { path: '/shops', component: view('ShopsList') },
        { path: '/compare', component: view('CompareTool') },
        { path: '/refining', component: view('RefineTool') },
        { path: '/exp', component: view('ExpTool') },
        { path: '/leveling', component: view('LevelingTool') },
        { path: '/cooking', component: view('CookingTool') },
        { path: '/fusion', component: view('FusionTool') },
        { path: '/fishing', component: view('FishingTool') },
        { path: '/arcane', component: view('ArcaneTool') },
        { path: '/individuality', component: view('IndivTool') },
        { path: '/buffs', component: view('BuffsTool') },
        { path: '/gems', component: view('GemsTool') },
        { path: '/gathering', component: view('GatherTool') },
        { path: '/my-list', component: view('BookmarksTool') },
        { path: '/story', component: view('StoryTool') },
        { path: '/dungeons', component: view('DungeonsTool') },
        { path: '/letters', component: view('LettersTool') },
        { path: '/exchanges', component: view('ExchangesTool') },
        { path: '/:rest(.*)*', component: view('NotFound') },
    ],
    // opening/closing a modal only changes ?m, so keep the list's scroll position
    scrollBehavior: (to, from, saved) => saved ?? (to.path !== from.path ? { top: 0 } : false),
});

// after a new deploy, an open tab still asks for the old hashed chunk files; reload to get the new build,
// but at most once per 30 s so a file that is really missing shows the error message instead of looping
window.addEventListener('vite:preloadError', e => {
    const last = +sessionStorage.getItem('chunk-reload') || 0;
    if (Date.now() - last < 30000) return;
    sessionStorage.setItem('chunk-reload', String(Date.now()));
    e.preventDefault();
    location.reload();
});

boot();
createApp(App).use(router).mount('#app');
