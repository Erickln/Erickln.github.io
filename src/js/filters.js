// Lógica de filtros y orden, sin tocar la página. La usan app.js y las pruebas.

// Minúsculas y sin acentos, para comparar texto escrito a mano
function normalizeText(value) {
    return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Función para comparar valores numéricos según operador
function compareValues(gameValue, filterValue, operator) {
    if (filterValue === '') return true;
    const numFilter = parseFloat(filterValue);
    if (isNaN(numFilter)) return true;
    
    const numGame = parseFloat(gameValue);
    // Si el valor del juego no es numérico (N/A, etc.), mostrarlo igual
    if (isNaN(numGame)) return true;
    
    switch (operator) {
        case '>=': return numGame >= numFilter;
        case '<=': return numGame <= numFilter;
        case '=': return numGame === numFilter;
        default: return true;
    }
}

function fitsPlayers(game, players) {
    const min = parseFloat(game.minplayers);
    // "10+" significa sin límite superior
    const max = String(game.maxplayers).endsWith('+') ? Infinity : parseFloat(game.maxplayers);
    return (isNaN(min) || players >= min) && (isNaN(max) || players <= max);
}

// Los valores de `filters` vienen tal como están en la página: '' o null significa sin filtrar
function matchesFilters(game, filters, categoryFields) {
    const {
        search = '', onlyKnown = false, players = null, time = '',
        complejidad = '', complejidadOp = '<=', rank = '', rankOp = '<=', category = ''
    } = filters;
    const wanted = category.toLowerCase();
    
    return (
        normalizeText(game.juego).includes(normalizeText(search)) &&
        (!onlyKnown || normalizeText(game.se_jugar) === 'si') &&
        (players === null || fitsPlayers(game, players)) &&
        compareValues(game.maxplaytime, time, '<=') &&
        compareValues(game.complejidad, complejidad, complejidadOp) &&
        compareValues(game.rank, rank, rankOp) &&
        // La categoría puede estar en cualquiera de las columnas de categoría
        (wanted === '' || categoryFields.some(field => (game[field] || '').toLowerCase() === wanted))
    );
}

// Las expansiones no se pueden jugar solas
function playableAlone(list) {
    return list.filter(game => !game.expansion_de);
}

// Complejidad de BoardGameGeek (1 a 5) en palabras
function difficultyLabel(complexity) {
    // Redondear igual que el número que se muestra, para que no se contradigan
    const value = Number(parseFloat(complexity).toFixed(1));
    if (isNaN(value)) return 'Sin dato';
    if (value < 2) return 'Fácil';
    return value < 3 ? 'Media' : 'Difícil';
}

// Ordena la lista en su lugar. Los valores N/A quedan al final en ambas direcciones.
function sortGames(list, field, { ascending = true, numeric = false } = {}) {
    return list.sort((a, b) => {
        let valA = a[field];
        let valB = b[field];
        
        // N/A siempre al final
        const aIsNA = valA === 'N/A' || valA === '' || valA === null || valA === undefined;
        const bIsNA = valB === 'N/A' || valB === '' || valB === null || valB === undefined;
        
        if (aIsNA && bIsNA) return 0;
        if (aIsNA) return 1;  // A va al final
        if (bIsNA) return -1; // B va al final
        
        if (numeric) {
            valA = parseFloat(valA);
            valB = parseFloat(valB);
            // Si después de parsear es NaN, tratar como N/A
            if (isNaN(valA)) return 1;
            if (isNaN(valB)) return -1;
        } else {
            valA = (valA || '').toLowerCase();
            valB = (valB || '').toLowerCase();
        }
        
        if (valA < valB) return ascending ? -1 : 1;
        if (valA > valB) return ascending ? 1 : -1;
        return 0;
    });
}

// Para las pruebas en Node; en el navegador las funciones quedan globales
if (typeof module !== 'undefined') {
    module.exports = { normalizeText, compareValues, fitsPlayers, matchesFilters, playableAlone, difficultyLabel, sortGames };
}
