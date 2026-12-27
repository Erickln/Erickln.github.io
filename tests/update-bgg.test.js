const test = require('node:test');
const assert = require('node:assert');
const { parseThings, changesFor, applyChanges, fetchBatch } = require('../scripts/update-bgg.js');

// Recortado al formato de /xmlapi2/thing?stats=1
const item = (id, name, { average = '7.5', weight = '2.5', ranks = '' } = {}) => `
    <item type="boardgame" id="${id}">
        <name type="primary" sortindex="1" value="${name}" />
        <name type="alternate" sortindex="1" value="Otro nombre" />
        <statistics page="1">
            <ratings >
                <average value="${average}" />
                <bayesaverage value="1.11111" />
                <ranks>${ranks}</ranks>
                <averageweight value="${weight}" />
            </ratings>
        </statistics>
    </item>`;
const rank = (name, value) => `<rank type="subtype" id="1" name="${name}" value="${value}" bayesaverage="1" />`;
const xml = (...items) => `<?xml version="1.0"?><items termsofuse="x">${items.join('')}</items>`;

const thing = (options) => parseThings(xml(item('1', 'Juego', options))).get('1');
const game = { juego: 'Juego', bgg_id: '1', rank: '21', complejidad: '2.080', calificacion: '7.95000' };

test('lee nombre, ranking, complejidad y calificación', () => {
    const things = parseThings(xml(
        item('1', 'Don&#039;t &amp; Go', {
            average: '8.08186', weight: '2.2268',
            ranks: rank('strategygames', '9') + rank('boardgame', '21')
        }),
        item('2', 'Expansión')
    ));
    assert.deepStrictEqual(things.get('1'), {
        name: "Don't & Go", hasRanks: true, rank: '21', weight: '2.2268', average: '8.08186'
    });
    assert.strictEqual(things.get('2').rank, undefined);
});

test('rechaza una respuesta que no es la lista de juegos', () => {
    assert.throws(() => parseThings('<html>Mantenimiento</html>'));
});

test('el mismo número escrito distinto no es un cambio', () => {
    const same = thing({ average: '7.95', weight: '2.08', ranks: rank('boardgame', '21') });
    assert.deepStrictEqual(changesFor(game, same), {});
});

test('redondea y reporta solo lo que cambió', () => {
    const changed = thing({ average: '7.951234', weight: '2.0849', ranks: rank('boardgame', '19') });
    assert.deepStrictEqual(changesFor(game, changed),
        { rank: '19', complejidad: '2.085', calificacion: '7.95123' });
});

test('sin ranking queda "N/A"; sin votos se conserva lo anterior', () => {
    const unranked = thing({ average: '0', weight: '0', ranks: rank('boardgame', 'Not Ranked') });
    assert.deepStrictEqual(changesFor(game, unranked), { rank: 'N/A' });
});

test('llena los campos vacíos de un juego nuevo', () => {
    const empty = { ...game, rank: '', complejidad: '', calificacion: '' };
    assert.deepStrictEqual(Object.keys(changesFor(empty, thing())), ['rank', 'complejidad', 'calificacion']);
});

test('cambia solo los valores indicados y respeta el formato del archivo', () => {
    const text = `[
    { "juego": "A {1}", "bgg_id": "1", "rank": "5", "trata": "\\"rank\\": {" },
    {
        "juego": "B",
        "rank": "5",
        "bgg_id": "2"
    }
]
`;
    assert.strictEqual(applyChanges(text, new Map([['2', { rank: '7' }]])),
        text.replace('"rank": "5",\n        "bgg_id": "2"', '"rank": "7",\n        "bgg_id": "2"'));
    assert.strictEqual(applyChanges(text, new Map([['1', { rank: '7' }]])),
        text.replace('"rank": "5", "trata"', '"rank": "7", "trata"'));
});

// Simula las respuestas de BGG, una por intento
const replies = (...statuses) => {
    const calls = [];
    const request = async (url, options) => {
        calls.push({ url, options });
        const status = statuses[calls.length - 1];
        if (status instanceof Error) throw status;
        return { status, text: async () => 'respuesta' };
    };
    return { calls, options: { token: 'secreto', request, wait: async () => {} } };
};

test('manda el token y reintenta mientras BGG no está listo', async () => {
    const { calls, options } = replies(202, 429, new Error('red'), 200);
    assert.strictEqual(await fetchBatch(['1', '2'], options), 'respuesta');
    assert.strictEqual(calls.length, 4);
    assert.strictEqual(calls[0].url, 'https://boardgamegeek.com/xmlapi2/thing?id=1,2&stats=1');
    assert.strictEqual(calls[0].options.headers.Authorization, 'Bearer secreto');
});

test('con un token rechazado no insiste, y al final se rinde', async () => {
    const rejected = replies(401);
    await assert.rejects(fetchBatch(['1'], rejected.options), /token/);
    assert.strictEqual(rejected.calls.length, 1);
    const busy = replies(503, 503, 503, 503, 503);
    await assert.rejects(fetchBatch(['1'], busy.options), /HTTP 503/);
    assert.strictEqual(busy.calls.length, 5);
});
