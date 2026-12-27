let games = [];
let filteredGames = [];
let currentSort = { field: null, ascending: true };
let categoryDescriptions = {};

// Columnas de la tabla, en orden. De aquí salen los encabezados y los menús.
const COLUMNS = [
    { field: '__index', label: '#' },
    { field: 'imagen', label: 'Imagen' },
    { field: 'juego', label: 'Juego', sortable: true },
    { field: 'rank', label: 'Rank', sortable: true, numeric: true },
    { field: 'complejidad', label: 'Complejidad', sortable: true, numeric: true },
    { field: 'trata', label: '¿De qué trata?', sortable: true, wide: true },
    { field: 'calificacion', label: 'Calificación', sortable: true, numeric: true, hidden: true },
    { field: 'recomm_players', label: 'Recomm Players', sortable: true, numeric: true },
    { field: 'maxplayers', label: 'Max Players', sortable: true, numeric: true },
    { field: 'minplaytime', label: 'Min Playtime', sortable: true, numeric: true },
    { field: 'maxplaytime', label: 'Max Playtime', sortable: true, numeric: true },
    { field: 'minplayers', label: 'Min Players', sortable: true, numeric: true },
    { field: 'categoria', label: 'Cat. Principal', sortable: true, category: true },
    { field: 'categoria2', label: 'Cat. Secundaria', sortable: true, category: true },
    { field: 'categoria3', label: 'Cat. Terciaria', sortable: true, category: true },
    { field: 'se_jugar', label: 'Sé jugarlo', sortable: true }
];
const NUMERIC_FIELDS = COLUMNS.filter(column => column.numeric).map(column => column.field);
const CATEGORY_FIELDS = COLUMNS.filter(column => column.category).map(column => column.field);
const FREEZABLE_COLUMNS = 7; // El menú de congelar llega hasta "Calificación"
// Campos visibles en las tarjetas, por los que se puede ordenar en teléfonos
const CARD_SORT_FIELDS = ['juego', 'rank', 'complejidad', 'minplayers', 'maxplayers', 'minplaytime', 'maxplaytime', 'se_jugar'];

// Colores para categorías (se asignan dinámicamente)
const categoryColors = {};
const categoryColorPalette = [
    '#1e3a5f', '#2d4a3e', '#4a2d4a', '#3d3d1e', '#1e3d3d',
    '#4a3d2d', '#2d2d4a', '#3d1e3d', '#1e4a3d', '#4a1e2d',
    '#2d4a1e', '#3d2d1e', '#1e2d4a', '#4a2d1e', '#2d1e4a',
    '#1e4a1e', '#4a1e4a', '#2d3d2d', '#3d1e1e', '#1e1e4a'
];
let colorIndex = 0;

// Obtener color para una categoría
function getCategoryColor(category) {
    if (!category) return '#3d3d3d';
    if (!categoryColors[category]) {
        categoryColors[category] = categoryColorPalette[colorIndex % categoryColorPalette.length];
        colorIndex++;
    }
    return categoryColors[category];
}

// Color para "Sé jugarlo"
function getSeJugarColor(value) {
    if (!value) return '#3d3d3d';
    const normalized = value.toLowerCase().trim();
    if (normalized === 'sí' || normalized === 'si') return '#1b5e20'; // Verde oscuro - Sí
    if (normalized === 'no') return '#b71c1c'; // Rojo oscuro - No
    return '#e65100'; // Naranja oscuro - Otro valor
}

// Calcular percentiles para ignorar valores atípicos
function calculatePercentiles(values, lower = 50, upper = 95) {
    const sorted = [...values].filter(v => !isNaN(v)).sort((a, b) => a - b);
    if (sorted.length === 0) return { min: 0, max: 1, mid: 0.5 };
    
    const getPercentileValue = (p) => {
        const index = Math.floor(sorted.length * p / 100);
        return sorted[Math.min(index, sorted.length - 1)];
    };
    
    return {
        min: getPercentileValue(0),
        mid: getPercentileValue(lower),  // Punto medio (amarillo) - percentil 50
        max: getPercentileValue(upper)   // Rojo - percentil 95
    };
}

// Obtener color de gradiente para valores numéricos
// Usa 3 colores: verde (mejor) → amarillo (medio) → rojo (peor)
// invertir = true para rank (menor es mejor)
function getGradientColor(value, min, max, invertir = false, mid = null) {
    const num = parseFloat(value);
    if (isNaN(num)) return '#555555'; // Color por defecto si no es numérico
    
    // Si no hay punto medio, usar el promedio
    if (mid === null) mid = (min + max) / 2;
    
    let normalized;
    let r, g, b;
    
    // Colores: verde (#1b5e20), amarillo oscuro (#b8860b - DarkGoldenrod), rojo (#b71c1c)
    const verde = { r: 27, g: 94, b: 32 };
    const amarillo = { r: 184, g: 134, b: 11 };
    const rojo = { r: 183, g: 28, b: 28 };
    
    if (invertir) {
        // Para rank: menor valor = verde, mid = amarillo, mayor = rojo
        if (num <= min) {
            return `rgb(${verde.r}, ${verde.g}, ${verde.b})`;
        } else if (num >= max) {
            return `rgb(${rojo.r}, ${rojo.g}, ${rojo.b})`;
        } else if (num <= mid) {
            // Interpolación verde → amarillo
            normalized = (num - min) / (mid - min);
            r = Math.round(verde.r + (amarillo.r - verde.r) * normalized);
            g = Math.round(verde.g + (amarillo.g - verde.g) * normalized);
            b = Math.round(verde.b + (amarillo.b - verde.b) * normalized);
        } else {
            // Interpolación amarillo → rojo
            normalized = (num - mid) / (max - mid);
            r = Math.round(amarillo.r + (rojo.r - amarillo.r) * normalized);
            g = Math.round(amarillo.g + (rojo.g - amarillo.g) * normalized);
            b = Math.round(amarillo.b + (rojo.b - amarillo.b) * normalized);
        }
    } else {
        // Para calificación: mayor valor = verde, mid = amarillo, menor = rojo
        if (num >= max) {
            return `rgb(${verde.r}, ${verde.g}, ${verde.b})`;
        } else if (num <= min) {
            return `rgb(${rojo.r}, ${rojo.g}, ${rojo.b})`;
        } else if (num >= mid) {
            // Interpolación verde → amarillo
            normalized = (max - num) / (max - mid);
            r = Math.round(verde.r + (amarillo.r - verde.r) * normalized);
            g = Math.round(verde.g + (amarillo.g - verde.g) * normalized);
            b = Math.round(verde.b + (amarillo.b - verde.b) * normalized);
        } else {
            // Interpolación amarillo → rojo
            normalized = (mid - num) / (mid - min);
            r = Math.round(amarillo.r + (rojo.r - amarillo.r) * normalized);
            g = Math.round(amarillo.g + (rojo.g - amarillo.g) * normalized);
            b = Math.round(amarillo.b + (rojo.b - amarillo.b) * normalized);
        }
    }
    
    return `rgb(${r}, ${g}, ${b})`;
}

// Calcular rangos para las columnas numéricas
function calculateColorRanges() {
    const ranges = {};
    const valuesOf = field => games.map(g => parseFloat(g[field])).filter(v => !isNaN(v));
    
    // Rank (menor es mejor - invertir)
    const ranks = valuesOf('rank');
    ranges.rank = calculatePercentiles(ranks);
    ranges.rank.invertir = true;
    
    // Complejidad (1-5, menor = más fácil = verde)
    ranges.complejidad = { min: 1, mid: 2.5, max: 5, invertir: true };
    
    // Calificación (mayor es mejor)
    const calificaciones = valuesOf('calificacion');
    ranges.calificacion = calculatePercentiles(calificaciones);
    ranges.calificacion.invertir = false;
    
    // Recomm players (neutral, usar escala)
    ranges.recomm_players = { min: 1, mid: 4, max: 8, invertir: false };
    
    // Max players (más = verde para grupos grandes)
    ranges.maxplayers = { min: 1, mid: 5, max: 10, invertir: false };
    
    // Min playtime (menor = más rápido = verde)
    const minPlaytimes = valuesOf('minplaytime');
    ranges.minplaytime = calculatePercentiles(minPlaytimes);
    ranges.minplaytime.invertir = true;
    
    // Max playtime (menor = más rápido = verde)
    const maxPlaytimes = valuesOf('maxplaytime');
    ranges.maxplaytime = calculatePercentiles(maxPlaytimes);
    ranges.maxplaytime.invertir = true;
    
    // Min players (menor = más flexible = verde)
    ranges.minplayers = { min: 1, mid: 2, max: 4, invertir: true };
    
    return ranges;
}

let colorRanges = null;

// Color de fondo de una celda, según su columna
function getCellColor(game, column) {
    const range = colorRanges[column.field];
    if (range) return getGradientColor(game[column.field], range.min, range.max, range.invertir, range.mid);
    if (column.category) return getCategoryColor(game[column.field]);
    if (column.field === 'se_jugar') return getSeJugarColor(game.se_jugar);
    return '';
}

// Categoría como texto, o el GIF para GAMBLING
function formatCategory(category) {
    if (category === 'GAMBLING') {
        return '<img src="https://media.tenor.com/xy2XPgbXW7cAAAAM/bumbur95-gamba.gif" alt="GAMBLING" class="gambling-gif">';
    }
    return category || '';
}

function formatComplexity(value) {
    return isNaN(parseFloat(value)) ? value : parseFloat(value).toFixed(1);
}

// Marca los juegos cuyo número recomendado coincide con el elegido
function formatIdealBadge(game) {
    const players = getSelectedPlayers();
    if (players === null || parseFloat(game.recomm_players) !== players) return '';
    return `<span class="ideal-badge">★ Ideal para ${players}</span>`;
}

function formatCell(game, column, index) {
    if (column.category) return formatCategory(game[column.field]);
    switch (column.field) {
        case '__index': return `<strong style="font-size: 1.6em">${index + 1}</strong>`;
        case 'imagen': return `<img src="${game.imagen}" alt="${game.juego}" class="game-thumbnail">`;
        case 'juego': return `<strong style="font-size: 1.2em">${game.juego}</strong>${formatIdealBadge(game)}`;
        case 'complejidad': return formatComplexity(game.complejidad);
        default: return game[column.field];
    }
}

function formatRange(min, max) {
    return min === max ? `${min}` : `${min}–${max}`;
}

// Minúsculas y sin acentos, para comparar texto escrito a mano
function normalizeText(value) {
    return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function formatStatus(value) {
    const normalized = normalizeText(value);
    if (normalized === 'si') return 'Sé jugarlo';
    if (normalized === 'no') return 'No sé jugarlo';
    return value || '';
}

function formatCard(game) {
    const time = formatRange(game.minplaytime, game.maxplaytime);
    const complexity = getCellColor(game, { field: 'complejidad' });
    const categories = CATEGORY_FIELDS
        .map(field => game[field])
        .filter(Boolean)
        .map(category => `<button type="button" class="card-category" data-category="${category}" style="background-color: ${getCategoryColor(category)}">${formatCategory(category)}</button>`)
        .join('');
    
    return `
        <details class="card">
            <summary>
                <img src="${game.imagen}" alt="" class="card-image" loading="lazy">
                <div class="card-info">
                    <strong class="card-title">${game.juego}</strong>
                    ${formatIdealBadge(game)}
                    <span class="card-facts">
                        <span>👥 ${formatRange(game.minplayers, game.maxplayers)}</span>
                        <span>⏱️ ${time}${time === 'N/A' ? '' : ' min'}</span>
                    </span>
                    <span class="card-facts">
                        <span class="card-chip" style="border-color: ${complexity}">Complejidad ${formatComplexity(game.complejidad)}</span>
                        <span class="card-chip" style="border-color: ${getSeJugarColor(game.se_jugar)}; background-color: ${getSeJugarColor(game.se_jugar)}">${formatStatus(game.se_jugar)}</span>
                    </span>
                </div>
            </summary>
            <div class="card-details">
                <p>${game.trata}</p>
                <div class="card-categories">${categories}</div>
                <p>Rank en BoardGameGeek: ${game.rank}</p>
            </div>
        </details>
    `;
}

// Renderizar las tarjetas (vista de teléfono)
function renderCards() {
    document.getElementById('games-cards').innerHTML = filteredGames.map(formatCard).join('');
}

// Renderizar la tabla y las tarjetas
function renderTable() {
    const tbody = document.getElementById('games-tbody');
    const noResults = document.getElementById('no-results');
    
    tbody.innerHTML = '';
    renderCards();
    document.getElementById('btn-random').disabled = filteredGames.length === 0;
    
    if (filteredGames.length === 0) {
        noResults.style.display = 'block';
        return;
    } else {
        noResults.style.display = 'none';
    }
    
    filteredGames.forEach((game, index) => {
        const row = document.createElement('tr');
        
        row.innerHTML = COLUMNS.map((column, col) => {
            const color = getCellColor(game, column);
            const style = color ? ` style="background-color: ${color}"` : '';
            const category = column.category ? ` data-category="${game[column.field]}"` : '';
            return `<td data-col="${col}"${category}${style}>${formatCell(game, column, index)}</td>`;
        }).join('');
        tbody.appendChild(row);
    });
    
    // Aplicar columnas ocultas y congeladas después de renderizar
    applyColumnVisibility();
    applyFrozenColumns();
}

// Clic en un encabezado: elegir la columna o invertir la dirección
function sortTable(field) {
    if (currentSort.field === field) {
        currentSort.ascending = !currentSort.ascending;
    } else {
        currentSort.field = field;
        currentSort.ascending = true;
    }
    
    sortFilteredGames();
    updateSortIndicators(field);
    renderTable();
}

// Aplicar el orden actual sin cambiarlo
function sortFilteredGames() {
    const { field } = currentSort;
    if (!field) return;
    
    const isNumeric = NUMERIC_FIELDS.includes(field);
    
    filteredGames.sort((a, b) => {
        let valA = a[field];
        let valB = b[field];
        
        // N/A siempre al final
        const aIsNA = valA === 'N/A' || valA === '' || valA === null || valA === undefined;
        const bIsNA = valB === 'N/A' || valB === '' || valB === null || valB === undefined;
        
        if (aIsNA && bIsNA) return 0;
        if (aIsNA) return 1;  // A va al final
        if (bIsNA) return -1; // B va al final
        
        if (isNumeric) {
            valA = parseFloat(valA);
            valB = parseFloat(valB);
            // Si después de parsear es NaN, tratar como N/A
            if (isNaN(valA)) return 1;
            if (isNaN(valB)) return -1;
        } else {
            valA = (valA || '').toLowerCase();
            valB = (valB || '').toLowerCase();
        }
        
        if (valA < valB) return currentSort.ascending ? -1 : 1;
        if (valA > valB) return currentSort.ascending ? 1 : -1;
        return 0;
    });
}

// Actualizar indicadores de ordenamiento
function updateSortIndicators(activeField) {
    document.getElementById('sort-field').value = activeField;
    const direction = document.getElementById('sort-direction');
    direction.textContent = currentSort.ascending ? '↑' : '↓';
    direction.setAttribute('aria-label', currentSort.ascending ? 'Orden ascendente' : 'Orden descendente');
    
    document.querySelectorAll('.sortable').forEach(th => {
        const field = th.dataset.sort;
        const baseName = th.textContent.replace(/ [↕↑↓]$/, '');
        if (field === activeField) {
            th.textContent = baseName + (currentSort.ascending ? ' ↑' : ' ↓');
        } else {
            th.textContent = baseName + ' ↕';
        }
    });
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

// Número de jugadores elegido, o null si no se ha elegido
function getSelectedPlayers() {
    const players = parseFloat(document.getElementById('filter-players').value);
    return isNaN(players) ? null : players;
}

function fitsPlayers(game, players) {
    const min = parseFloat(game.minplayers);
    // "10+" significa sin límite superior
    const max = String(game.maxplayers).endsWith('+') ? Infinity : parseFloat(game.maxplayers);
    return (isNaN(min) || players >= min) && (isNaN(max) || players <= max);
}

// El botón "Más filtros" indica cuántos filtros ocultos están en uso
function updateExtraFiltersButton() {
    const button = document.getElementById('toggle-extra-filters');
    const expanded = button.getAttribute('aria-expanded') === 'true';
    const active = Array.from(document.querySelectorAll('.filter-extra .filter-input'))
        .filter(input => input.value !== '').length;
    const count = active ? ` (${active})` : '';
    button.textContent = `${expanded ? 'Menos' : 'Más'} filtros${count} ${expanded ? '▴' : '▾'}`;
}

// Aplicar filtros
function applyFilters() {
    const value = id => document.getElementById(id).value;
    const operator = id => document.getElementById(id).dataset.value;
    const players = getSelectedPlayers();
    const category = value('filter-categoria').toLowerCase();
    const search = normalizeText(value('filter-search'));
    const onlyKnown = document.getElementById('filter-known').checked;
    
    filteredGames = games.filter(game =>
        normalizeText(game.juego).includes(search) &&
        (!onlyKnown || normalizeText(game.se_jugar) === 'si') &&
        (players === null || fitsPlayers(game, players)) &&
        compareValues(game.maxplaytime, value('filter-time'), '<=') &&
        compareValues(game.complejidad, value('filter-complejidad'), operator('filter-complejidad-op')) &&
        compareValues(game.rank, value('filter-rank'), operator('filter-rank-op')) &&
        // La categoría puede estar en cualquiera de las tres columnas
        (category === '' || CATEGORY_FIELDS.some(field => (game[field] || '').toLowerCase() === category))
    );
    
    updateExtraFiltersButton();
    sortFilteredGames();
    renderTable();
}

// Limpiar filtros
function clearFilters() {
    document.querySelectorAll('.filter-input').forEach(input => {
        input.value = '';
    });
    document.getElementById('filter-known').checked = false;
    
    // Restaurar el operador por defecto de cada filtro
    document.querySelectorAll('.filter-operator').forEach(button => {
        setOperator(button, button.dataset.default);
    });
    
    // Regresar los sliders a su posición sin filtrar
    document.querySelectorAll('.filter-slider').forEach(resetSlider);
    
    updateExtraFiltersButton();
    filteredGames = [...games];
    currentSort = { field: 'juego', ascending: true };
    sortFilteredGames();
    updateSortIndicators('juego');
    renderTable();
}

const operatorStyles = {
    '>=': { symbol: '≥', className: 'op-gte' },
    '<=': { symbol: '≤', className: 'op-lte' },
    '=': { symbol: '=', className: 'op-eq' }
};

function setOperator(button, operator) {
    button.dataset.value = operator;
    button.textContent = operatorStyles[operator].symbol;
    button.classList.remove('op-gte', 'op-lte', 'op-eq');
    button.classList.add(operatorStyles[operator].className);
}

// Ciclar operador al hacer click
function cycleOperator(button) {
    const operators = Object.keys(operatorStyles);
    const nextIndex = (operators.indexOf(button.dataset.value) + 1) % operators.length;
    setOperator(button, operators[nextIndex]);
}

// Posición sin filtrar: el extremo derecho para ≤, el izquierdo para ≥ y =
function resetSlider(slider) {
    const inputId = slider.dataset.target;
    const button = document.getElementById(`${inputId}-op`);
    const operator = button ? button.dataset.value : slider.dataset.operator;
    slider.value = operator === '<=' ? slider.max : slider.min;
    // Los filtros sin botón de operador conservan el texto "Cualquiera"
    if (button) document.getElementById(inputId).placeholder = slider.value;
}

// Calcular rangos de sliders desde los datos
function calculateSliderRanges() {
    document.querySelectorAll('.filter-slider').forEach(slider => {
        const fields = (slider.dataset.fields || slider.dataset.target.replace('filter-', '')).split(' ');
        const step = Number(slider.getAttribute('step') || 1);
        
        // Obtener valores numéricos válidos
        const values = games
            .flatMap(g => fields.map(field => parseFloat(g[field])))
            .filter(v => !isNaN(v));
        
        if (values.length === 0) return;
        
        slider.min = slider.dataset.min ?? Math.min(...values);
        // Redondear hacia arriba al paso, para que el extremo incluya el valor más alto
        slider.max = Number((Math.ceil(Math.max(...values) / step) * step).toFixed(2));
        slider.step = step;
        resetSlider(slider);
    });
}

async function loadJsonResource(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
}

async function loadGames() {
    return loadJsonResource('data/games.json');
}

// Sincronizar slider con input
function syncSliderToInput(slider) {
    const targetId = slider.dataset.target;
    const input = document.getElementById(targetId);
    if (input) {
        input.value = slider.value;
        applyFilters();
    }
}

// Sincronizar input con slider
function syncInputToSlider(input) {
    const sliderId = 'slider-' + input.id.replace('filter-', '');
    const slider = document.getElementById(sliderId);
    if (!slider) return;
    if (input.value === '') {
        resetSlider(slider);
    } else {
        slider.value = input.value;
    }
}

// Categorías únicas de los juegos, en orden alfabético
function getAllCategories() {
    const categories = new Set();
    games.forEach(game => {
        CATEGORY_FIELDS.forEach(field => {
            if (game[field]) categories.add(game[field]);
        });
    });
    return Array.from(categories).sort((a, b) =>
        a.localeCompare(b, 'es', { sensitivity: 'base' })
    );
}

// Poblar dropdown de categorías con valores únicos
function populateCategoryDropdown() {
    const categorySelect = document.getElementById('filter-categoria');
    
    // Agregar opciones al select
    getAllCategories().forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.toLowerCase();
        option.textContent = cat;
        categorySelect.appendChild(option);
    });
}

// Crear encabezados y menús de columnas
function buildTableControls() {
    const headerRow = document.querySelector('#games-table thead tr');
    const columnsMenu = document.getElementById('columns-options');
    const freezeMenu = document.getElementById('freeze-options');
    
    COLUMNS.forEach((column, col) => {
        const th = document.createElement('th');
        th.dataset.col = col;
        th.textContent = column.sortable ? `${column.label} ↕` : column.label;
        if (column.sortable) {
            th.classList.add('sortable');
            th.dataset.sort = column.field;
        }
        if (column.wide) th.classList.add('col-wide');
        headerRow.appendChild(th);
        
        columnsMenu.insertAdjacentHTML('beforeend',
            `<label><input type="checkbox" data-col="${col}"${column.hidden ? '' : ' checked'}> ${column.label}</label>`);
        if (col < FREEZABLE_COLUMNS) {
            freezeMenu.insertAdjacentHTML('beforeend',
                `<label><input type="radio" name="freeze-col" value="${col}"> ${column.label}</label>`);
        }
    });
}

buildTableControls();

// Ordenamiento en la vista de tarjetas
const sortSelect = document.getElementById('sort-field');
CARD_SORT_FIELDS.forEach(field => {
    sortSelect.add(new Option(COLUMNS.find(column => column.field === field).label, field));
});
sortSelect.addEventListener('change', () => sortTable(sortSelect.value));
// Ordenar de nuevo por el mismo campo invierte la dirección
document.getElementById('sort-direction').addEventListener('click', () => sortTable(currentSort.field));

// Las columnas congeladas dependen del ancho de la tabla, que cambia al girar la pantalla
window.addEventListener('resize', applyFrozenColumns);

// Event listeners
document.querySelectorAll('.filter-input').forEach(input => {
    input.addEventListener('input', () => {
        syncInputToSlider(input);
        applyFilters();
    });
});

// Event listener específico para el dropdown de categoría
document.getElementById('filter-categoria').addEventListener('change', applyFilters);

document.getElementById('clear-filters').addEventListener('click', clearFilters);
document.getElementById('filter-known').addEventListener('change', applyFilters);

document.getElementById('toggle-extra-filters').addEventListener('click', (e) => {
    const button = e.currentTarget;
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', expanded);
    document.querySelector('.filters').classList.toggle('show-extra', expanded);
    updateExtraFiltersButton();
});

document.querySelectorAll('.filter-operator').forEach(button => {
    button.addEventListener('click', () => {
        cycleOperator(button);
        // Con el campo vacío, mover el slider a la posición sin filtrar del nuevo operador
        const inputId = button.id.replace(/-op$/, '');
        syncInputToSlider(document.getElementById(inputId));
        applyFilters();
    });
});

// Event listeners para sliders
document.querySelectorAll('.filter-slider').forEach(slider => {
    slider.addEventListener('input', () => syncSliderToInput(slider));
});

// Event listeners para ordenamiento
document.querySelectorAll('.sortable').forEach(th => {
    th.addEventListener('click', () => sortTable(th.dataset.sort));
});

// ============ COLUMNAS OCULTAS ============
const hiddenColumns = new Set(COLUMNS.flatMap((column, col) => column.hidden ? [col] : []));

function applyColumnVisibility() {
    const table = document.getElementById('games-table');
    const allCells = table.querySelectorAll('th, td');
    
    allCells.forEach(cell => {
        const col = cell.dataset.col;
        if (col !== undefined) {
            cell.style.display = hiddenColumns.has(parseInt(col)) ? 'none' : '';
        }
    });
}

function toggleColumnVisibility(colIndex, visible) {
    if (visible) {
        hiddenColumns.delete(colIndex);
    } else {
        hiddenColumns.add(colIndex);
    }
    applyColumnVisibility();
}

// Panel de columnas
document.getElementById('toggle-columns-panel').addEventListener('click', (e) => {
    e.stopPropagation();
    const panel = document.getElementById('columns-options');
    const freezePanel = document.getElementById('freeze-options');
    freezePanel.style.display = 'none';
    panel.style.display = panel.style.display === 'none' ? 'grid' : 'none';
});

// Panel de congelar
document.getElementById('toggle-freeze-panel').addEventListener('click', (e) => {
    e.stopPropagation();
    const panel = document.getElementById('freeze-options');
    const columnsPanel = document.getElementById('columns-options');
    columnsPanel.style.display = 'none';
    panel.style.display = panel.style.display === 'none' ? 'grid' : 'none';
});

// Cerrar paneles al hacer click fuera
document.addEventListener('click', (e) => {
    const columnsPanel = document.getElementById('columns-options');
    const freezePanel = document.getElementById('freeze-options');
    const columnsBtn = document.getElementById('toggle-columns-panel');
    const freezeBtn = document.getElementById('toggle-freeze-panel');
    
    if (!columnsPanel.contains(e.target) && e.target !== columnsBtn) {
        columnsPanel.style.display = 'none';
    }
    if (!freezePanel.contains(e.target) && e.target !== freezeBtn) {
        freezePanel.style.display = 'none';
    }
});

// Checkboxes de columnas - con stopPropagation para evitar activar encabezados
document.querySelectorAll('#columns-options input[type="checkbox"]').forEach(checkbox => {
    checkbox.addEventListener('click', (e) => {
        e.stopPropagation();
    });
    checkbox.addEventListener('change', (e) => {
        e.stopPropagation();
        const colIndex = parseInt(checkbox.dataset.col);
        toggleColumnVisibility(colIndex, checkbox.checked);
    });
});

// Prevenir que clicks en el panel de columnas se propaguen
document.getElementById('columns-options').addEventListener('click', (e) => {
    e.stopPropagation();
});

// Prevenir que clicks en el panel de congelar se propaguen
document.getElementById('freeze-options').addEventListener('click', (e) => {
    e.stopPropagation();
});

// ============ COLUMNAS CONGELADAS ============
let frozenUpTo = -1; // Índice de la última columna congelada (-1 = ninguna)

function applyFrozenColumns() {
    const table = document.getElementById('games-table');
    const rows = table.querySelectorAll('tr');
    
    // Primero calcular anchos de columnas visibles
    const colWidths = [];
    const headerRow = table.querySelector('thead tr');
    const headerCells = headerRow.querySelectorAll('th');
    
    headerCells.forEach((th, i) => {
        if (!hiddenColumns.has(i)) {
            colWidths[i] = th.offsetWidth;
        }
    });
    
    rows.forEach(row => {
        const cells = row.querySelectorAll('th, td');
        let leftPos = 0;
        
        cells.forEach((cell, i) => {
            const colIndex = parseInt(cell.dataset.col);
            if (colIndex === undefined || hiddenColumns.has(colIndex)) return;
            
            // Limpiar clases previas
            cell.classList.remove('frozen', 'frozen-border');
            cell.style.left = '';
            
            if (colIndex <= frozenUpTo) {
                cell.classList.add('frozen');
                cell.style.left = leftPos + 'px';
                
                if (colIndex === frozenUpTo) {
                    cell.classList.add('frozen-border');
                }
            }
            
            leftPos += colWidths[colIndex] || 0;
        });
    });
}

function freezeUpToColumn(colIndex) {
    frozenUpTo = colIndex;
    applyFrozenColumns();
}

// Event listeners para radio buttons de congelar
document.querySelectorAll('input[name="freeze-col"]').forEach(radio => {
    radio.addEventListener('change', () => {
        const colIndex = parseInt(radio.value);
        freezeUpToColumn(colIndex);
    });
});

// Poblar modal de descripciones
function populateCategoryDescriptions() {
    const container = document.getElementById('category-descriptions');
    
    container.innerHTML = getAllCategories().map(cat => {
        const info = categoryDescriptions[cat];
        if (!info) {
            return `
                <div class="category-item">
                    <div class="category-name">${cat}</div>
                    <div class="category-desc">Descripción no disponible.</div>
                </div>
            `;
        }
        return `
            <div class="category-item">
                <div class="category-name">${cat}</div>
                <div class="category-desc">${info.desc}</div>
                <div class="category-ejemplo"><strong>💡 Ejemplo:</strong> ${info.ejemplo}</div>
            </div>
        `;
    }).join('');
}

// Mostrar/ocultar modal
document.getElementById('btn-category-help').addEventListener('click', () => {
    document.getElementById('category-modal').style.display = 'flex';
});

document.getElementById('close-category-modal').addEventListener('click', () => {
    document.getElementById('category-modal').style.display = 'none';
});

document.getElementById('category-modal').addEventListener('click', (e) => {
    if (e.target.id === 'category-modal') {
        document.getElementById('category-modal').style.display = 'none';
    }
});

// Tooltip para categorías en la tabla
const tooltip = document.getElementById('category-tooltip');
let tooltipTimeout;

function showCategoryTooltip(e, category) {
    const info = categoryDescriptions[category];
    if (!category || !info) return;
    
    clearTimeout(tooltipTimeout);
    
    tooltip.innerHTML = `
        <div class="category-name">${category}</div>
        <div class="category-desc">${info.desc}</div>
        <div class="category-ejemplo"><strong>💡</strong> ${info.ejemplo}</div>
    `;
    
    // Posicionar tooltip
    const rect = e.target.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 8;
    
    // Ajustar si se sale de la pantalla
    if (left + 280 > window.innerWidth) {
        left = window.innerWidth - 290;
    }
    if (top + 150 > window.innerHeight) {
        top = rect.top - 8;
        tooltip.style.transform = 'translateY(-100%)';
    } else {
        tooltip.style.transform = 'none';
    }
    
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
    tooltip.style.display = 'block';
}

function hideCategoryTooltip() {
    tooltipTimeout = setTimeout(() => {
        tooltip.style.display = 'none';
    }, 200);
}

// ============ ELEGIR AL AZAR ============
const randomModal = document.getElementById('random-modal');
let lastPick = null;

function pickRandomGame() {
    // Evitar repetir el anterior cuando hay más de una opción
    const candidates = filteredGames.length > 1
        ? filteredGames.filter(game => game !== lastPick)
        : filteredGames;
    if (candidates.length === 0) return;
    
    lastPick = candidates[Math.floor(Math.random() * candidates.length)];
    const container = document.getElementById('random-game');
    container.innerHTML = formatCard(lastPick);
    container.querySelector('details').open = true;
    
    const again = document.getElementById('btn-random-again');
    again.disabled = filteredGames.length < 2;
    randomModal.style.display = 'flex';
    again.focus();
}

function closeRandomModal() {
    randomModal.style.display = 'none';
    tooltip.style.display = 'none';
}

document.getElementById('btn-random').addEventListener('click', pickRandomGame);
document.getElementById('btn-random-again').addEventListener('click', pickRandomGame);
document.getElementById('close-random-modal').addEventListener('click', closeRandomModal);
randomModal.addEventListener('click', (e) => {
    if (e.target === randomModal) closeRandomModal();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && randomModal.style.display !== 'none') closeRandomModal();
});

// Delegación de eventos para las categorías de la tabla y las tarjetas
['games-tbody', 'games-cards', 'random-game'].forEach(id => {
    document.getElementById(id).addEventListener('click', (e) => {
        const element = e.target.closest('[data-category]');
        if (element && element.dataset.category) {
            showCategoryTooltip(e, element.dataset.category);
        }
    });
});

// Cerrar tooltip al hacer click fuera
document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-category]') && !e.target.closest('.category-tooltip')) {
        tooltip.style.display = 'none';
    }
});

// ============ PANEL DE INSTRUCCIONES ============
function toggleInstructions(e) {
    e.preventDefault();
    e.stopPropagation();
    const panel = document.getElementById('instructions-panel');
    const isVisible = panel.style.display !== 'none';
    panel.style.display = isVisible ? 'none' : 'block';
}

function closeInstructions(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('instructions-panel').style.display = 'none';
}

const instructionsBtn = document.getElementById('btn-instructions');
instructionsBtn.addEventListener('click', toggleInstructions);
instructionsBtn.addEventListener('touchend', toggleInstructions);

const closeInstructionsBtn = document.getElementById('close-instructions');
closeInstructionsBtn.addEventListener('click', closeInstructions);
closeInstructionsBtn.addEventListener('touchend', closeInstructions);

async function loadCategoryDescriptions() {
    try {
        categoryDescriptions = await loadJsonResource('data/categories.json');
    } catch (error) {
        console.error('No se pudieron cargar las descripciones de categorías:', error);
        categoryDescriptions = {};
    }
}

// Inicializar sliders, dropdown de categorías y ordenar por Juego al cargar
(async function init() {
    try {
        games = await loadGames();
    } catch (error) {
        console.error('No se pudieron cargar los juegos:', error);
        games = [];
        document.getElementById('no-results').textContent = 'No se pudieron cargar los juegos. Recarga la página.';
    }

    filteredGames = [...games];
    colorRanges = calculateColorRanges();
    await loadCategoryDescriptions();
    calculateSliderRanges();
    populateCategoryDropdown();
    populateCategoryDescriptions();
    sortTable('juego');
})();
