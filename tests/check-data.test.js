const test = require('node:test');
const assert = require('node:assert');
const { checkData } = require('../scripts/check-data.js');

const categories = { Estrategia: { desc: 'Planear.', ejemplo: 'Guardar una carta.' } };

const game = (overrides = {}) => ({
    juego: 'Dune: Imperium – Uprising', imagen: 'dune.jpg', trata: 'Arrakis.', rank: '5',
    complejidad: '3.5', calificacion: '8.7', recomm_players: '4', minplayers: '1', maxplayers: '6',
    minplaytime: '60', maxplaytime: '160', categoria: 'Estrategia', categoria2: '', categoria3: '',
    se_jugar: 'No', bgg_id: '397598', ...overrides
});
const other = (overrides = {}) => game({ juego: 'Wingspan', imagen: 'wingspan.jpg', bgg_id: '266192', ...overrides });

function assertProblem(games, pattern) {
    const problems = checkData(games, categories);
    assert.ok(problems.some(problem => pattern.test(problem)), `esperaba ${pattern}, hubo: ${problems}`);
}

test('datos correctos no reportan nada', () => {
    assert.deepStrictEqual(checkData([game(), other()], categories), []);
});

test('acepta "N/A" en rank y tiempos, y "10+" en máximo de jugadores', () => {
    const games = [game({ rank: 'N/A', minplaytime: 'N/A', maxplaytime: 'N/A', maxplayers: '10+' })];
    assert.deepStrictEqual(checkData(games, categories), []);
});

test('detecta nombres repetidos, casi iguales e imágenes repetidas', () => {
    assertProblem([game(), game({ imagen: 'x.jpg', juego: 'dune imperium uprising' })], /repetido/);
    assertProblem([game(), game({ imagen: 'x.jpg', juego: 'Dune: Imperium – Uprisin' })], /casi iguales/);
    assertProblem([game(), other({ imagen: 'dune.jpg' })], /Misma imagen/);
});

test('las secuelas numeradas no cuentan como repetidas', () => {
    const games = [other({ juego: 'Pandemic Legacy 1' }), other({ juego: 'Pandemic Legacy 2', imagen: 'x.jpg', bgg_id: '1' })];
    assert.deepStrictEqual(checkData(games, categories), []);
});

test('detecta rangos imposibles', () => {
    assertProblem([game({ minplayers: '7' })], /mínimo de jugadores/);
    assertProblem([game({ recomm_players: '8' })], /recomendados/);
    assertProblem([game({ minplaytime: '200' })], /tiempo mínimo/);
    assertProblem([game({ complejidad: '35' })], /entre 1 y 5/);
});

test('detecta valores mal escritos o faltantes', () => {
    assertProblem([game({ maxplaytime: '160 min' })], /no es un número/);
    assertProblem([game({ se_jugar: 'Nop' })], /se_jugar/);
    assertProblem([game({ trata: ' ' })], /falta "trata"/);
});

test('una expansión debe apuntar a un juego base de la lista', () => {
    const expansion = other({ expansion_de: 'Dune: Imperium – Uprising' });
    assert.deepStrictEqual(checkData([game(), expansion], categories), []);
    assertProblem([game(), other({ expansion_de: 'Dune' })], /expansion_de/);
});

test('detecta una categoría repetida en el mismo juego', () => {
    assertProblem([game({ categoria2: 'Estrategia' })], /repetida/);
});

test('detecta categorías sin descripción', () => {
    assertProblem([game({ categoria2: 'Draft' })], /Draft/);
});

test('exige un "bgg_id" válido y sin repetir', () => {
    assertProblem([game({ bgg_id: undefined })], /bgg_id/);
    assertProblem([game({ bgg_id: 'boardgame/397598' })], /bgg_id/);
    assertProblem([game(), other({ bgg_id: '397598' })], /Mismo "bgg_id"/);
    const unlisted = [game({ bgg_id: 'N/A' }), other({ bgg_id: 'N/A' })];
    assert.deepStrictEqual(checkData(unlisted, categories), []);
});
