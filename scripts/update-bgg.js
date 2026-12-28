// Actualiza ranking, complejidad y calificación de data/games.json desde BoardGameGeek.
// Uso: BGG_TOKEN=... node scripts/update-bgg.js
const fs = require('fs');
const path = require('path');
const { normalizeText } = require('../src/js/filters.js');

const API_URL = 'https://boardgamegeek.com/xmlapi2/thing';
const BATCH_SIZE = 20; // máximo de juegos por consulta
const PAUSE_MS = 5000; // espera entre consultas, para no saturar a BGG
const MAX_ATTEMPTS = 5;
// 202: BGG todavía prepara la respuesta; 429 y 5xx: demasiadas consultas o falla temporal
const RETRY_STATUSES = [202, 429, 500, 502, 503];

// Un objeto del JSON, sin objetos anidados (las llaves dentro de textos no cuentan)
const JSON_OBJECT = /\{(?:[^{}"]|"(?:[^"\\]|\\.)*")*\}/g;

function decodeEntities(text) {
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
    return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, entity) => {
        if (entity[0] !== '#') return named[entity] ?? match;
        const hex = entity[1].toLowerCase() === 'x';
        return String.fromCodePoint(parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10));
    });
}

// Atributo "value" de la primera etiqueta que coincida
function tagValue(xml, tag) {
    return xml.match(new RegExp(`<${tag}[^>]*?\\svalue="([^"]*)"`))?.[1];
}

// Respuesta de la API → Map de id a los datos que interesan
function parseThings(xml) {
    if (!/<items\b/.test(xml)) throw new Error('BGG no devolvió la lista de juegos esperada');
    const things = new Map();
    for (const [, attributes, body] of xml.matchAll(/<item\b([^>]*)>([\s\S]*?)<\/item>/g)) {
        const id = attributes.match(/\sid="(\d+)"/)?.[1];
        if (!id) continue;
        things.set(id, {
            name: decodeEntities(tagValue(body, 'name\\b[^>]*?\\stype="primary"') ?? ''),
            hasRanks: /<ranks\b/.test(body),
            rank: tagValue(body, 'rank\\b[^>]*?\\sname="boardgame"'),
            weight: tagValue(body, 'averageweight\\b'),
            average: tagValue(body, 'average\\b')
        });
    }
    return things;
}

// Campos que cambian en un juego. Sin votos (0) o sin dato, se conserva el valor anterior
function changesFor(game, thing) {
    const changes = {};
    const set = (field, value) => {
        // "2.080" y "2.08" son el mismo número: no vale la pena cambiarlo
        if (value !== game[field] && Number(value) !== Number(game[field])) changes[field] = value;
    };
    // Las expansiones y los juegos con pocos votos no tienen ranking
    if (thing.hasRanks) set('rank', /^\d+$/.test(thing.rank ?? '') ? thing.rank : 'N/A');
    if (Number(thing.weight) > 0) set('complejidad', Number(thing.weight).toFixed(3));
    if (Number(thing.average) > 0) set('calificacion', String(Number(Number(thing.average).toFixed(5))));
    return changes;
}

// Cambia solo esos valores en el texto, para no reformatear el resto del archivo
function applyChanges(text, changesById) {
    return text.replace(JSON_OBJECT, block => {
        const changes = changesById.get(JSON.parse(block).bgg_id) ?? {};
        return Object.entries(changes).reduce((result, [field, value]) => result.replace(
            new RegExp(`("${field}"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"`),
            (match, key) => key + JSON.stringify(value)
        ), block);
    });
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchBatch(ids, { token, request = fetch, wait = sleep }) {
    const url = `${API_URL}?id=${ids.join(',')}&stats=1`;
    const headers = {
        Authorization: `Bearer ${token}`,
        'User-Agent': 'boardgame-collection-updater/1.0'
    };
    let problem;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (attempt > 1) await wait(PAUSE_MS * attempt);
        let response;
        try {
            response = await request(url, { headers, signal: AbortSignal.timeout(30000) });
            if (response.status === 200) return await response.text();
        } catch (error) {
            problem = error.message; // falla de red: reintentar
            continue;
        }
        problem = `HTTP ${response.status}`;
        if (response.status === 401 || response.status === 403) {
            throw new Error(`BGG rechazó el token (${problem}). Revisa el secreto BGG_TOKEN.`);
        }
        if (!RETRY_STATUSES.includes(response.status)) break;
    }
    throw new Error(`No se pudo consultar BGG: ${problem}`);
}

async function main() {
    const token = (process.env.BGG_TOKEN ?? '').trim();
    if (!token) throw new Error('Falta la variable BGG_TOKEN.');

    const file = path.join(__dirname, '..', 'data', 'games.json');
    const text = fs.readFileSync(file, 'utf8');
    const games = JSON.parse(text).filter(game => Number(game.bgg_id) > 0);

    // Primero se consulta todo: si algo falla, el archivo queda como estaba
    const things = new Map();
    for (let i = 0; i < games.length; i += BATCH_SIZE) {
        if (i > 0) await sleep(PAUSE_MS);
        const ids = games.slice(i, i + BATCH_SIZE).map(game => game.bgg_id);
        parseThings(await fetchBatch(ids, { token })).forEach((thing, id) => things.set(id, thing));
    }
    if (games.length > 0 && things.size === 0) throw new Error('BGG no devolvió ningún juego');

    const changesById = new Map();
    for (const game of games) {
        const thing = things.get(game.bgg_id);
        if (!thing) {
            console.warn(`! ${game.juego}: BGG no devolvió el id ${game.bgg_id}`);
            continue;
        }
        // Informativo: sirve para detectar un bgg_id equivocado
        if (normalizeText(thing.name) !== normalizeText(game.juego)) {
            console.log(`? ${game.juego}: en BGG se llama "${thing.name}"`);
        }
        const changes = changesFor(game, thing);
        const summary = Object.entries(changes).map(([field, value]) => `${field} ${game[field]} → ${value}`);
        if (summary.length === 0) continue;
        changesById.set(game.bgg_id, changes);
        console.log(`${game.juego}: ${summary.join(', ')}`);
    }

    if (changesById.size > 0) fs.writeFileSync(file, applyChanges(text, changesById));
    // La página usa esta fecha para saber si los datos tienen más de un mes
    const statusFile = path.join(__dirname, '..', 'data', 'bgg-status.json');
    fs.writeFileSync(statusFile, `${JSON.stringify({ updated: new Date().toISOString() }, null, 4)}\n`);
    console.log(`✓ ${things.size} juegos consultados, ${changesById.size} con cambios.`);
}

if (require.main === module) {
    main().catch(error => {
        console.error(`✗ ${error.message}`);
        process.exit(1);
    });
}

module.exports = { parseThings, changesFor, applyChanges, fetchBatch };
