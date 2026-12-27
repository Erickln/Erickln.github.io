const test = require('node:test');
const assert = require('node:assert');
const { normalizeText, compareValues, fitsPlayers, matchesFilters, playableAlone, difficultyLabel, sortGames } = require('../src/js/filters.js');

const CATEGORY_FIELDS = ['categoria', 'categoria2', 'categoria3'];

const game = (overrides = {}) => ({
    juego: 'Dune: Imperium', rank: '5', complejidad: '3.5', minplayers: '2', maxplayers: '6',
    maxplaytime: '120', categoria: 'Estrategia', categoria2: 'Draft', categoria3: '', se_jugar: 'Sí',
    ...overrides
});
const matches = (filters, overrides) => matchesFilters(game(overrides), filters, CATEGORY_FIELDS);
const names = list => list.map(item => item.juego);

test('sin filtros pasan todos los juegos', () => {
    assert.ok(matches({}));
});

test('normalizeText ignora acentos, mayúsculas y espacios', () => {
    assert.strictEqual(normalizeText('  Imperíum SÍ '), 'imperium si');
    assert.strictEqual(normalizeText(undefined), '');
});

test('compareValues aplica cada operador y deja pasar los N/A', () => {
    assert.ok(compareValues('5', '5', '<='));
    assert.ok(!compareValues('6', '5', '<='));
    assert.ok(!compareValues('4', '5', '>='));
    assert.ok(!compareValues('4', '5', '='));
    assert.ok(compareValues('N/A', '5', '<='));
    assert.ok(compareValues('6', '', '<='));
});

test('fitsPlayers respeta mínimo, máximo y "10+"', () => {
    assert.ok(fitsPlayers(game(), 2));
    assert.ok(fitsPlayers(game(), 6));
    assert.ok(!fitsPlayers(game(), 1));
    assert.ok(!fitsPlayers(game(), 7));
    assert.ok(fitsPlayers(game({ maxplayers: '10+' }), 14));
});

test('búsqueda, "sé jugar", jugadores y tiempo', () => {
    assert.ok(matches({ search: 'impérium' }));
    assert.ok(!matches({ search: 'wingspan' }));
    assert.ok(!matches({ onlyKnown: true }, { se_jugar: 'No' }));
    assert.ok(!matches({ players: 1 }));
    assert.ok(matches({ time: '120' }));
    assert.ok(!matches({ time: '60' }));
    assert.ok(!matches({ players: 4, time: '60' }), 'deben cumplirse todos a la vez');
});

test('la categoría se busca en las tres columnas', () => {
    assert.ok(matches({ category: 'draft' }));
    assert.ok(!matches({ category: 'fiesta' }));
});

test('las expansiones no se pueden jugar solas', () => {
    const list = [game(), game({ juego: 'Extra', expansion_de: 'Dune: Imperium' })];
    assert.deepStrictEqual(names(playableAlone(list)), ['Dune: Imperium']);
});

test('difficultyLabel traduce la complejidad', () => {
    assert.deepStrictEqual(['1.9', '1.956', '2.9', '2.99', 'N/A'].map(difficultyLabel), ['Fácil', 'Media', 'Media', 'Difícil', 'Sin dato']);
});

test('sortGames ordena números como números', () => {
    const list = [{ juego: 'b', rank: '10' }, { juego: 'a', rank: '9' }];
    assert.deepStrictEqual(names(sortGames(list, 'rank', { numeric: true })), ['a', 'b']);
});

test('sortGames deja los N/A al final en ambas direcciones', () => {
    const list = () => [{ juego: 'x', rank: 'N/A' }, { juego: 'b', rank: '2' }, { juego: 'a', rank: '1' }];
    assert.deepStrictEqual(names(sortGames(list(), 'rank', { numeric: true })), ['a', 'b', 'x']);
    assert.deepStrictEqual(names(sortGames(list(), 'rank', { numeric: true, ascending: false })), ['b', 'a', 'x']);
});

test('sortGames ordena texto sin distinguir mayúsculas', () => {
    const list = [{ juego: 'coup' }, { juego: 'Brass' }];
    assert.deepStrictEqual(names(sortGames(list, 'juego')), ['Brass', 'coup']);
});
