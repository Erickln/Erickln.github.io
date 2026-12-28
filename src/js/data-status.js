// Aviso sobre los datos de BoardGameGeek: si tienen más de un mes, enlaza a la Action que
// los actualiza; mientras corre, lo dice; y cuando hay datos nuevos, ofrece recargar.
const REPOSITORY = 'Erickln/Erickln.github.io';
const WORKFLOW = 'update-bgg.yml';
const ACTIONS_URL = `https://github.com/${REPOSITORY}/actions/workflows/${WORKFLOW}`;
// API pública de GitHub: no necesita token (60 consultas por hora por visitante)
const RUNS_URL = `https://api.github.com/repos/${REPOSITORY}/actions/workflows/${WORKFLOW}/runs?per_page=1`;

const STALE_MS = 30 * 24 * 60 * 60 * 1000;
const PUBLISH_MS = 15 * 60 * 1000; // pasado este tiempo ya no se espera la publicación
const POLL_MS = 15 * 1000;
const GIVE_UP_MS = 10 * 60 * 1000;

// Según la fecha de los datos publicados y la última ejecución de la Action:
// 'running', 'publishing' (terminó, pero la página aún no cambia), 'stale' o 'current'
function dataState(updated, run, now) {
    if (run && run.status !== 'completed') return 'running';
    const published = Date.parse(updated);
    if (run && run.conclusion === 'success' && Date.parse(run.created_at) > published
        && now - Date.parse(run.updated_at) < PUBLISH_MS) return 'publishing';
    return now - published > STALE_MS ? 'stale' : 'current';
}

async function readJson(url) {
    try {
        const response = await fetch(url, { cache: 'no-store' });
        return response.ok ? await response.json() : null;
    } catch {
        return null; // sin conexión o sin permiso: la página funciona igual
    }
}

// El parámetro evita que la red de GitHub Pages entregue una copia vieja
const readUpdated = async () => (await readJson(`data/bgg-status.json?t=${Date.now()}`))?.updated ?? null;
const readRun = async () => (await readJson(RUNS_URL))?.workflow_runs?.[0] ?? null;

function watchData(element) {
    let loaded = null;    // fecha de los datos que se están mostrando
    let shown = 'current';
    let waitingSince = 0; // 0 = no se espera ninguna actualización
    let activeRun = null; // ejecución que se vio en curso
    let timer = null;
    let checking = false;

    function show(state) {
        if (state === shown) return;
        shown = state;
        element.hidden = state === 'current';
        element.classList.toggle('is-live', state !== 'stale' && state !== 'current');
        if (element.hidden) return;

        const date = new Date(loaded).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
        const close = '<button type="button" class="data-status-close" aria-label="Cerrar aviso">✕</button>';
        element.innerHTML = {
            stale: `<span>Los datos de BoardGameGeek son del ${date}: tienen más de un mes.</span>
                <a href="${ACTIONS_URL}" target="_blank" rel="noopener">Actualizar (solo el dueño) ↗</a>`,
            running: `<span>🔄 Actualizando los datos de BoardGameGeek… Te aviso cuando estén listos.</span>${close}`,
            ready: `<span>✅ Hay datos nuevos de BoardGameGeek.</span>
                <button type="button" class="data-status-reload">Recargar</button>${close}`,
            failed: `<span>No se pudieron actualizar los datos; estás viendo los anteriores.</span>${close}`,
            slow: `<span>La actualización está tardando. Recarga más tarde.</span>${close}`
        }[state];
    }

    function schedule() {
        if (Date.now() - waitingSince < GIVE_UP_MS) {
            timer = setTimeout(check, POLL_MS);
            return;
        }
        waitingSince = 0;
        // Si nunca se vio una ejecución (no se presionó "Run workflow"), se queda el aviso anterior
        if (activeRun) show('slow');
    }

    async function check() {
        if (checking || shown === 'ready') return;
        checking = true;
        clearTimeout(timer);
        const [updated, run] = await Promise.all([readUpdated(), readRun()]);
        checking = false;

        if (updated && updated !== loaded) return show('ready');
        const state = dataState(loaded, run, Date.now());
        if (state === 'running' || state === 'publishing') {
            waitingSince ||= Date.now();
            activeRun = run.id;
            show('running');
        } else if (run && run.id === activeRun && run.conclusion !== 'success') {
            waitingSince = 0;
            return show('failed');
        } else if (!waitingSince) {
            return show(state);
        }
        schedule();
    }

    element.addEventListener('click', (e) => {
        if (e.target.closest('.data-status-reload')) location.reload();
        if (e.target.closest('.data-status-close')) element.hidden = true;
        // Al ir a GitHub a actualizar, empezar a vigilar
        if (e.target.closest('a')) {
            waitingSince = Date.now();
            clearTimeout(timer);
            schedule();
        }
    });
    // Al volver a la pestaña puede haber una actualización en curso o ya publicada
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && loaded) check();
    });

    readUpdated().then(updated => {
        if (!updated) return;
        loaded = updated;
        check();
    });
}

if (typeof document !== 'undefined') watchData(document.getElementById('data-status'));
if (typeof module !== 'undefined') module.exports = { dataState };
