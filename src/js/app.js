let games = [];
let filteredGames = [];
let currentSort = { field: null, ascending: true };
let categoryDescriptions = {};

// Columnas de la tabla, en orden. De aquí salen los encabezados y los menús.
const COLUMNS = [
    { field: '__index', label: '#' },
    { field: 'imagen', label: 'Imagen' },
    { field: 'juego', label: 'Juego', sortable: true },
    { field: 'rank', label: 'Ranking', sortable: true, numeric: true },
    { field: 'complejidad', label: 'Complejidad', sortable: true, numeric: true },
    { field: 'trata', label: '¿De qué trata?', sortable: true, wide: true },
    { field: 'calificacion', label: 'Calificación', sortable: true, numeric: true, hidden: true },
    { field: 'recomm_players', label: 'Jugadores ideal', sortable: true, numeric: true },
    { field: 'maxplayers', label: 'Máx. jugadores', sortable: true, numeric: true },
    { field: 'minplaytime', label: 'Tiempo mín.', sortable: true, numeric: true },
    { field: 'maxplaytime', label: 'Tiempo máx.', sortable: true, numeric: true },
    { field: 'minplayers', label: 'Mín. jugadores', sortable: true, numeric: true },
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
    return '#bf360c'; // Naranja oscuro - Otro valor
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
    const amarillo = { r: 150, g: 108, b: 8 };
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
        return '<img src="https://media.tenor.com/xy2XPgbXW7cAAAAS/bumbur95-gamba.gif" alt="GAMBLING" class="gambling-gif" width="120" height="90" loading="lazy">';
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

function formatExpansionBadge(game) {
    return game.expansion_de ? `<span class="expansion-badge">Expansión de ${game.expansion_de}</span>` : '';
}

function formatCell(game, column, index) {
    if (column.category) {
        const category = game[column.field];
        return category ? `<button type="button" class="cell-button">${formatCategory(category)}</button>` : '';
    }
    switch (column.field) {
        case '__index': return `<strong style="font-size: 1.6em">${index + 1}</strong>`;
        case 'imagen': return `<img src="${game.imagen}" alt="${game.juego}" class="game-thumbnail" loading="lazy">`;
        case 'juego': return `<a href="${bggUrl(game)}" class="bgg-link" title="Ver en BoardGameGeek" target="_blank" rel="noopener"><strong style="font-size: 1.2em">${game.juego}</strong></a>${formatExpansionBadge(game)}${formatIdealBadge(game)}`;
        case 'complejidad': return formatComplexity(game.complejidad);
        default: return game[column.field];
    }
}

function formatRange(min, max) {
    return min === max ? `${min}` : `${min}–${max}`;
}

function formatStatus(value) {
    const normalized = normalizeText(value);
    if (normalized === 'si') return 'Sé jugarlo';
    if (normalized === 'no') return 'No sé jugarlo';
    return value || '';
}

// Página del juego en BoardGameGeek; sin "bgg_id", una búsqueda por nombre
function bggUrl(game) {
    return Number(game.bgg_id) > 0
        ? `https://boardgamegeek.com/boardgame/${game.bgg_id}`
        : `https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=${encodeURIComponent(game.juego)}`;
}

function formatLinks(game) {
    const video = `https://www.youtube.com/results?search_query=${encodeURIComponent(`como jugar ${game.juego}`)}`;
    return `
        <div class="card-links">
            <a href="${video}" target="_blank" rel="noopener">▶ Cómo se juega</a>
            <a href="${bggUrl(game)}" target="_blank" rel="noopener">Ver en BoardGameGeek</a>
        </div>
    `;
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
                    ${formatExpansionBadge(game)}
                    ${formatIdealBadge(game)}
                    <span class="card-facts">
                        <span>👥 ${formatRange(game.minplayers, game.maxplayers)}</span>
                        <span>⏱️ ${time}${time === 'N/A' ? '' : ' min'}</span>
                    </span>
                    <span class="card-facts">
                        <span class="card-chip" style="border-color: ${complexity}">${difficultyLabel(game.complejidad)} · ${formatComplexity(game.complejidad)}</span>
                        <span class="card-chip" style="border-color: ${getSeJugarColor(game.se_jugar)}; background-color: ${getSeJugarColor(game.se_jugar)}">${formatStatus(game.se_jugar)}</span>
                    </span>
                </div>
            </summary>
            <div class="card-details">
                <p>${game.trata}</p>
                <div class="card-categories">${categories}</div>
                <p>Ranking en BoardGameGeek: ${game.rank}</p>
                ${formatLinks(game)}
            </div>
        </details>
    `;
}

// Renderizar las tarjetas (vista de teléfono)
function renderCards() {
    document.getElementById('games-cards').innerHTML = filteredGames.map(formatCard).join('');
}

// Sin filtros resume la colección; con filtros dice cuántos coinciden
function updateResultsCount() {
    const element = document.getElementById('results-count');
    if (filteredGames.length !== games.length) {
        element.textContent = `Mostrando ${filteredGames.length} de ${games.length}`;
        return;
    }
    const baseGames = playableAlone(games).length;
    const expansions = games.length - baseGames;
    const toLearn = games.filter(game => normalizeText(game.se_jugar) === 'no').length;
    element.textContent = `${baseGames} juegos y ${expansions} expansiones · ${toLearn} por aprender`;
}

// Renderizar la tabla y las tarjetas
function renderTable() {
    const tbody = document.getElementById('games-tbody');
    const noResults = document.getElementById('no-results');
    
    tbody.innerHTML = '';
    renderCards();
    updateResultsCount();
    document.getElementById('btn-random').disabled = playableAlone(filteredGames).length === 0;
    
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
            const style = color ? ` style="background-color: ${color}; color: #fff"` : '';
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
    const { field, ascending } = currentSort;
    if (!field) return;
    sortGames(filteredGames, field, { ascending, numeric: NUMERIC_FIELDS.includes(field) });
}

// Actualizar indicadores de ordenamiento
function updateSortIndicators(activeField) {
    document.getElementById('sort-field').value = activeField;
    const direction = document.getElementById('sort-direction');
    direction.textContent = currentSort.ascending ? '↑' : '↓';
    direction.setAttribute('aria-label', currentSort.ascending ? 'Orden ascendente' : 'Orden descendente');
    
    document.querySelectorAll('.sortable').forEach(th => {
        const button = th.querySelector('button');
        const baseName = button.textContent.replace(/ [↕↑↓]$/, '');
        if (th.dataset.sort === activeField) {
            button.textContent = baseName + (currentSort.ascending ? ' ↑' : ' ↓');
            th.setAttribute('aria-sort', currentSort.ascending ? 'ascending' : 'descending');
        } else {
            button.textContent = baseName + ' ↕';
            th.removeAttribute('aria-sort');
        }
    });
}

// Número de jugadores elegido, o null si no se ha elegido
function getSelectedPlayers() {
    const players = parseFloat(document.getElementById('filter-players').value);
    return isNaN(players) ? null : players;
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
    const filters = {
        search: value('filter-search'),
        onlyKnown: document.getElementById('filter-known').checked,
        players: getSelectedPlayers(),
        time: value('filter-time'),
        complejidad: value('filter-complejidad'),
        complejidadOp: operator('filter-complejidad-op'),
        rank: value('filter-rank'),
        rankOp: operator('filter-rank-op'),
        category: value('filter-categoria')
    };
    
    filteredGames = games.filter(game => matchesFilters(game, filters, CATEGORY_FIELDS));
    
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
    '>=': { symbol: '≥', className: 'op-gte', name: 'mayor o igual' },
    '<=': { symbol: '≤', className: 'op-lte', name: 'menor o igual' },
    '=': { symbol: '=', className: 'op-eq', name: 'igual' }
};

function setOperator(button, operator) {
    button.dataset.value = operator;
    button.textContent = operatorStyles[operator].symbol;
    button.setAttribute('aria-label', `${button.dataset.name}: ${operatorStyles[operator].name}`);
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
    const operator = document.getElementById(`${inputId}-op`).dataset.value;
    slider.value = operator === '<=' ? slider.max : slider.min;
    document.getElementById(inputId).placeholder = slider.value;
}

// Calcular rangos de sliders desde los datos
function calculateSliderRanges() {
    document.querySelectorAll('.filter-slider').forEach(slider => {
        const field = slider.dataset.target.replace('filter-', '');
        const step = Number(slider.getAttribute('step') || 1);
        
        // Obtener valores numéricos válidos
        const values = games
            .map(g => parseFloat(g[field]))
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
    // Preguntar al servidor si cambió, para que "Recargar" muestre los datos nuevos
    const response = await fetch(url, { cache: 'no-cache' });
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
        if (column.sortable) {
            th.classList.add('sortable');
            th.dataset.sort = column.field;
            // El clic del botón llega al encabezado; el botón permite usar el teclado
            th.innerHTML = `<button type="button" class="sort-button">${column.label} ↕</button>`;
        } else {
            th.textContent = column.label;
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
    setOperator(button, button.dataset.value);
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

// Mostrar u ocultar una ventana, bloqueando el desplazamiento de la página
function setModalOpen(modal, open) {
    modal.style.display = open ? 'flex' : 'none';
    document.body.classList.toggle('modal-open', open);
}

// Mostrar/ocultar modal
function closeCategoryModal() {
    setModalOpen(document.getElementById('category-modal'), false);
    document.getElementById('btn-category-help').focus({ preventScroll: true });
}

document.getElementById('btn-category-help').addEventListener('click', () => {
    setModalOpen(document.getElementById('category-modal'), true);
    document.getElementById('close-category-modal').focus();
});

document.getElementById('close-category-modal').addEventListener('click', closeCategoryModal);

document.getElementById('category-modal').addEventListener('click', (e) => {
    if (e.target.id === 'category-modal') closeCategoryModal();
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
    const playable = playableAlone(filteredGames);
    // Evitar repetir el anterior cuando hay más de una opción
    const candidates = playable.length > 1
        ? playable.filter(game => game !== lastPick)
        : playable;
    if (candidates.length === 0) return;
    
    lastPick = candidates[Math.floor(Math.random() * candidates.length)];
    const container = document.getElementById('random-game');
    container.innerHTML = formatCard(lastPick);
    container.querySelector('details').open = true;
    
    const again = document.getElementById('btn-random-again');
    again.disabled = playable.length < 2;
    setModalOpen(randomModal, true);
    again.focus();
}

function closeRandomModal() {
    setModalOpen(randomModal, false);
    tooltip.style.display = 'none';
    document.getElementById('btn-random').focus({ preventScroll: true });
}

document.getElementById('btn-random').addEventListener('click', pickRandomGame);
document.getElementById('btn-random-again').addEventListener('click', pickRandomGame);
document.getElementById('close-random-modal').addEventListener('click', closeRandomModal);
randomModal.addEventListener('click', (e) => {
    if (e.target === randomModal) closeRandomModal();
});
// Escape cierra la ventana o el aviso que esté abierto
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (randomModal.style.display !== 'none') closeRandomModal();
    if (document.getElementById('category-modal').style.display !== 'none') closeCategoryModal();
    tooltip.style.display = 'none';
});

// ============ VOLVER ARRIBA ============
const backToTop = document.getElementById('back-to-top');
window.addEventListener('scroll', () => {
    backToTop.hidden = window.scrollY < 600;
}, { passive: true });
backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// El aviso de categoría es fijo: al desplazarse dejaría de señalar su categoría
document.addEventListener('scroll', () => {
    tooltip.style.display = 'none';
}, { capture: true, passive: true });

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

const closeInstructionsBtn = document.getElementById('close-instructions');
closeInstructionsBtn.addEventListener('click', closeInstructions);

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
