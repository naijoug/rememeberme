import { createApp } from 'vue';
import '~/assets/paper-sage.css';
import './style.css';
import PracticeApp from '~/components/practice/PracticeApp.vue';
const requestedSession = new URLSearchParams(location.hash.slice(1)).get('filtered');
if (requestedSession !== null) history.replaceState(null, '', location.pathname);
createApp(PracticeApp, { requestedSession }).mount('#app');
