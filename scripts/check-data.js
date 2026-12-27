// Revisa data/games.json y data/categories.json. Uso: node scripts/check-data.js
const fs = require('fs');
const path = require('path');
const { normalizeText } = require('../src/js/filters.js');

const CATEGORY_FIELDS = ['categoria', 'categoria2', 'categoria3'];
const REQUIRED_TEXT = ['juego', 'imagen', 'trata', 'categoria'];

// Reglas de los campos numéricos: rango permitido y excepciones
const NUMBER_RULES = {
    rank: { min: 1, allowNA: true },
    complejidad: { min: 1, max: 5 },
    calificacion: { min: 1, max: 10 },
    recomm_players: { min: 1 },
    minplayers: { min: 1 },
    maxplayers: { min: 1, allowPlus: true },
    minplaytime: { min: 1, allowNA: true },
    maxplaytime: { min: 1, allowNA: true }
};

// Número de un campo, o NaN si no lo es (más estricto que parseFloat: "90 min" no pasa)
function toNumber(value, { allowPlus = false } = {}) {
    let text = String(value ?? '').trim();
    if (allowPlus) text = text.replace(/\+$/, '');
    return text === '' ? NaN : Number(text);
}

// Nombre reducido a letras y números, para comparar
function nameKey(name) {
    return normalizeText(String(name)).replace(/[^a-z0-9]+/g, ' ').trim();
}

// Distancia de Levenshtein: cuántas letras hay que cambiar, quitar o agregar
function editDistance(a, b) {
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const current = [i];
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
        }
        previous = current;
    }
    return previous[b.length];
}

// Nombres casi iguales, probablemente un error de dedo
function looksAlike(a, b) {
    // "Juego 2" y "Juego 3" son secuelas, no errores
    const withoutDigits = text => text.replace(/\d+/g, '');
    if (a !== b && withoutDigits(a) === withoutDigits(b)) return false;
    
    const length = Math.min(a.length, b.length);
    const allowed = length >= 12 ? 2 : length >= 5 ? 1 : 0;
    return editDistance(a, b) <= allowed;
}

function findDuplicates(games) {
    const problems = [];
    games.forEach((game, i) => {
        games.slice(0, i).forEach(other => {
            const name = nameKey(game.juego ?? '');
            const otherName = nameKey(other.juego ?? '');
            if (!name || !otherName) return;
            
            if (name === otherName) {
                problems.push(`Juego repetido: "${other.juego}" y "${game.juego}"`);
            } else if (looksAlike(name, otherName)) {
                problems.push(`Nombres casi iguales: "${other.juego}" y "${game.juego}"`);
            } else if (game.imagen && game.imagen === other.imagen) {
                problems.push(`Misma imagen en "${other.juego}" y "${game.juego}"`);
            } else if (Number(game.bgg_id) > 0 && game.bgg_id === other.bgg_id) {
                problems.push(`Mismo "bgg_id" en "${other.juego}" y "${game.juego}"`);
            }
        });
    });
    return problems;
}

function checkGame(game, label, categories) {
    const problems = [];
    const report = message => problems.push(`${label}: ${message}`);
    
    REQUIRED_TEXT.forEach(field => {
        if (!String(game[field] ?? '').trim()) report(`falta "${field}"`);
    });
    
    // "N/A" es para un juego que no está en BoardGameGeek
    if (!/^([1-9]\d*|N\/A)$/.test(game.bgg_id ?? '')) {
        report(`"bgg_id" debe ser el número de su página en BoardGameGeek o "N/A", no "${game.bgg_id ?? ''}"`);
    }
    
    if (!['si', 'no'].includes(normalizeText(String(game.se_jugar ?? '')))) {
        report(`"se_jugar" debe ser "Sí" o "No", no "${game.se_jugar}"`);
    }
    
    const numbers = {};
    Object.entries(NUMBER_RULES).forEach(([field, rule]) => {
        if (rule.allowNA && game[field] === 'N/A') return;
        const number = toNumber(game[field], rule);
        if (isNaN(number)) {
            report(`"${field}" no es un número: "${game[field]}"`);
        } else if (number < rule.min || (rule.max !== undefined && number > rule.max)) {
            const range = rule.max !== undefined ? `entre ${rule.min} y ${rule.max}` : `al menos ${rule.min}`;
            report(`"${field}" debe ser ${range}, no ${game[field]}`);
        } else {
            numbers[field] = number;
        }
    });
    
    // "10+" significa sin límite superior
    const maxPlayers = String(game.maxplayers).endsWith('+') ? Infinity : numbers.maxplayers;
    const { minplayers, recomm_players: recommended, minplaytime, maxplaytime } = numbers;
    if (minplayers > maxPlayers) {
        report(`el mínimo de jugadores (${game.minplayers}) es mayor que el máximo (${game.maxplayers})`);
    } else if (recommended < minplayers || recommended > maxPlayers) {
        report(`los jugadores recomendados (${game.recomm_players}) están fuera de ${game.minplayers}–${game.maxplayers}`);
    }
    if (minplaytime > maxplaytime) {
        report(`el tiempo mínimo (${game.minplaytime}) es mayor que el máximo (${game.maxplaytime})`);
    }
    
    const used = CATEGORY_FIELDS.map(field => game[field]).filter(Boolean);
    new Set(used.filter((category, i) => used.indexOf(category) !== i))
        .forEach(category => report(`la categoría "${category}" está repetida`));
    
    CATEGORY_FIELDS.forEach(field => {
        const category = game[field];
        if (!category) return;
        const info = categories[category];
        if (!info || !info.desc || !info.ejemplo) {
            report(`la categoría "${category}" no tiene descripción y ejemplo en categories.json`);
        }
    });
    
    return problems;
}

// "expansion_de" debe nombrar un juego base que exista en la lista
function findBrokenExpansions(games) {
    const baseGames = new Set(games.filter(game => !game.expansion_de).map(game => game.juego));
    return games
        .filter(game => game.expansion_de && !baseGames.has(game.expansion_de))
        .map(game => `${game.juego}: "expansion_de" apunta a "${game.expansion_de}", que no es un juego base de la lista`);
}

// Devuelve la lista de problemas; vacía si todo está bien
function checkData(games, categories) {
    if (!Array.isArray(games)) return ['games.json debe ser una lista de juegos'];
    return [
        ...games.flatMap((game, i) => checkGame(game, game.juego || `Juego #${i + 1}`, categories)),
        ...findDuplicates(games),
        ...findBrokenExpansions(games)
    ];
}

function main() {
    const read = file => {
        try {
            return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', file), 'utf8'));
        } catch (error) {
            console.error(`✗ data/${file} no se puede leer: ${error.message}`);
            process.exit(1);
        }
    };
    const games = read('games.json');
    const problems = checkData(games, read('categories.json'));
    
    if (problems.length > 0) {
        problems.forEach(problem => console.error(`✗ ${problem}`));
        console.error(`\n${problems.length} problema(s) en los datos.`);
        process.exit(1);
    }
    console.log(`✓ ${games.length} juegos sin problemas.`);
}

if (require.main === module) main();

module.exports = { checkData };
