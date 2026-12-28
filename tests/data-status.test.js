const test = require('node:test');
const assert = require('node:assert');
const { dataState } = require('../src/js/data-status.js');

const now = Date.parse('2027-03-01T12:00:00Z');
const daysAgo = days => new Date(now - days * 86400000).toISOString();
const run = (overrides = {}) => ({
    status: 'completed', conclusion: 'success', created_at: daysAgo(40), updated_at: daysAgo(40), ...overrides
});

test('los datos caducan a los 30 días', () => {
    assert.strictEqual(dataState(daysAgo(29), run(), now), 'current');
    assert.strictEqual(dataState(daysAgo(31), run(), now), 'stale');
    assert.strictEqual(dataState(daysAgo(31), null, now), 'stale');
});

test('una ejecución sin terminar se muestra como en curso', () => {
    for (const status of ['queued', 'in_progress']) {
        assert.strictEqual(dataState(daysAgo(1), run({ status, conclusion: null }), now), 'running');
    }
});

test('terminada pero sin publicar: se espera, solo por un rato', () => {
    const justNow = run({ created_at: daysAgo(0.001), updated_at: daysAgo(0.0005) });
    assert.strictEqual(dataState(daysAgo(31), justNow, now), 'publishing');
    const longAgo = run({ created_at: daysAgo(2), updated_at: daysAgo(2) });
    assert.strictEqual(dataState(daysAgo(31), longAgo, now), 'stale');
});

test('una ejecución fallida no cambia el estado', () => {
    const failed = run({ conclusion: 'failure', created_at: daysAgo(0.001), updated_at: daysAgo(0.0005) });
    assert.strictEqual(dataState(daysAgo(31), failed, now), 'stale');
});
