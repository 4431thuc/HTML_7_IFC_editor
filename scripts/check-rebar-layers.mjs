// Kiểm tra nhanh src/ifc/rebar-layers.js trên dữ liệu dựng tay: node scripts/check-rebar-layers.mjs
import assert from 'node:assert/strict';
import { assignLayers, guessDrawingKinds, posIssue } from '../src/ifc/rebar-layers.js';

// Thanh thép như web-ifc xuất: vòng 12 đỉnh tại mỗi điểm gãy của đường tim
const bar = (path, r) => {
    const pts = [];
    path.forEach((p, i) => {
        const q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
        const d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d);
        const t = d.map(v => v / l), u = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
        const a = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
        const al = Math.hypot(...a), n1 = a.map(v => v / al);
        const n2 = [t[1] * n1[2] - t[2] * n1[1], t[2] * n1[0] - t[0] * n1[2], t[0] * n1[1] - t[1] * n1[0]];
        for (let k = 0; k < 12; k++) {
            const c = Math.cos(k * Math.PI / 6) * r, s = Math.sin(k * Math.PI / 6) * r;
            pts.push(p[0] + n1[0] * c + n2[0] * s, p[1] + n1[1] * c + n2[1] * s, p[2] + n1[2] * c + n2[2] * s);
        }
    });
    return pts;
};

let id = 0;
const items = [];
const add = (name, kind, pts) => items.push({ key: `f:${++id}`, sourceId: 'f', expressID: id, kind, name, pts });
// Lớp dưới: 0 = Y (Ø12), 1 = X (Ø16), 2 = Y (Ø28), mỗi lớp 3 thanh dài 3 m
for (let i = 0; i < 3; i++) {
    add('Rundstahlbew.unten 0.Lage - Y-Richtung', 'bar', bar([[i * 0.125, 0, 0.006], [i * 0.125, 3, 0.006]], 0.006));
    add('Rundstahlbew.unten 7.Lage - Richtung X', 'bar', bar([[0, i * 0.125, 0.020], [3, i * 0.125, 0.020]], 0.008)); // tên sai -> 1
    add('', 'bar', bar([[i * 0.125 + 0.06, 0, 0.042], [i * 0.125 + 0.06, 3, 0.042]], 0.014));
}
// Thanh chữ L: đoạn bẻ ngang theo X tì lên lớp 1, thân đứng lên 1 m
add('Schubb.unten 9.Lage-Richtung X', 'bar', bar([[1.3, 1, 0.038], [1.0, 1, 0.038], [1.0, 1, 1.0]], 0.010));
add('TTS20', 'proxy', bar([[1.0, 1, 1.0], [1.0, 1, 1.06]], 0.015));
add('N94', 'mesh', []);
// Cây rand: L thân đứng móc lớp 1 -> Randstahlbew.unten 1.Lage; đoạn đứng thẳng nối đầu (qua coupler) -> Randstahlbew.unten
const randHook = (add('Rundstahlbew.unten 7.Lage', 'bar', bar([[2.3, 0.5, 0.038], [2.0, 0.5, 0.038], [2.0, 0.5, 1.0]], 0.010)), id);
const randStraight = (add('No Layer', 'bar', bar([[2.0, 0.5, 1.1], [2.0, 0.5, 1.8]], 0.008)), id);
// Thép chờ đứng thẳng: có muffen -> Anschlussbewehrung, không có đầu nối -> angeschweißt
const addA = (name, kind, pts) => { add(name, kind, pts); Object.assign(items[items.length - 1], { sourceId: 'a', key: `a:${id}` }); return id; };
const anschCoupled = addA('', 'bar', bar([[1, 2, -0.3], [1, 2, 0.6]], 0.014));
addA('TTS28', 'proxy', bar([[1, 2, -0.4], [1, 2, -0.3]], 0.021));
const anschWelded = addA('angeschweißte Bewehrung', 'bar', bar([[1.5, 2, -0.3], [1.5, 2, 0.6]], 0.014));
// Thanh thép chờ cùng chữ ký với thanh lớp 2 tên trống ở file chính: bước học tên không được đổi thanh đã có lớp.
// Thép chờ nằm ngang trong lớp 2 Y và thép chờ L có đoạn bẻ ngang theo Y ở lớp 2: ghi lớp (A6 Pos 1606, 1601)
const anschFlat = addA('Anschlussbew. o.2.L- Richtung Y', 'bar', bar([[2.6, 0, 0.042], [2.6, 3, 0.042]], 0.014));
const anschL = addA('', 'bar', bar([[2.75, 1.2, 0.042], [2.75, 1.6, 0.042], [2.75, 1.6, -0.6]], 0.014));

const { elements, layers } = assignLayers(items, { f: 'unten', a: 'anschluss' });
const byId = Object.fromEntries(elements.map(e => [e.expressID, e]));
assert.deepEqual(layers.map(l => `${l.n}${l.dir}`), ['0Y', '1X', '2Y']);
assert.equal(byId[2].newName, 'Rundstahlbew.unten 1.Lage - X-Richtung');
assert.equal(byId[3].newName, 'Rundstahlbew.unten 2.Lage - Y-Richtung');
assert.equal(byId[10].newName, 'Schub.unten 1.Lage - X-Richtung');
assert.equal(byId[11].newName, 'Schub.unten 1.Lage - X-Richtung'); // proxy theo thanh chủ
assert.equal(byId[12].newName, 'N94');
assert.equal(byId[randHook].newName, 'Randstahlbew.unten 1.Lage - X-Richtung');
assert.equal(byId[randStraight].newName, 'Randstahlbew.unten');
assert.equal(elements.find(e => e.sourceId === 'a' && e.expressID === anschCoupled).newName, 'Anschlussbewehrung');
assert.equal(elements.find(e => e.sourceId === 'a' && e.expressID === anschWelded).newName, 'angeschweißt');
assert.equal(elements.find(e => e.sourceId === 'a' && e.expressID === anschFlat).newName, 'Anschlussbewehrung.unten 2.Lage - Y-Richtung');
assert.equal(elements.find(e => e.sourceId === 'a' && e.expressID === anschL).newName, 'Anschlussbewehrung.unten 2.Lage - Y-Richtung');

// Cây C (proxy) Allplan đặt tên thép, kê giữa lớp 0 Y và lớp 2 Y: là thép kê, ghi hai lớp
items.length = 0;
for (let i = 0; i < 3; i++) {
    add('', 'bar', bar([[i * 0.125, 0, 0.006], [i * 0.125, 3, 0.006]], 0.006));
    add('', 'bar', bar([[0, i * 0.125 + 2, 0.020], [3, i * 0.125 + 2, 0.020]], 0.008));
    add('', 'bar', bar([[i * 0.125, 0, 0.100], [i * 0.125, 3, 0.100]], 0.014));
}
add('Rundstahlbew.unten 5.Lage - X-Richtung', 'proxy', bar([[0, 1.5, 0.049], [1, 1.5, 0.049]], 0.037));
const c = assignLayers(items, { f: 'unten' }).elements.find(e => e.expressID === id);
assert.equal(c.newName, 'zwischen Lagen 0.-2.unten Lage - X-Richtung');

// Bản rand: loại thép theo hình học + đường kính, tên Allplan (cố tình sai) không ảnh hưởng
items.length = 0;
for (let i = 0; i < 3; i++) {
    add('', 'bar', bar([[i * 0.125, 0, 0.006], [i * 0.125, 3, 0.006]], 0.006));
    add('', 'bar', bar([[0, i * 0.125 + 2, 0.020], [3, i * 0.125 + 2, 0.020]], 0.008));
    add('', 'bar', bar([[i * 0.125 + 0.06, 0, 0.042], [i * 0.125 + 0.06, 3, 0.042]], 0.014));
}
const addR = (name, pts, d) => { add(name, 'bar', pts); Object.assign(items[items.length - 1], { sourceId: 'r', key: `r:${id}`, d }); return id; };
const rand = [0.3, 0.42, 0.54].map(z => addR('Rundstahlbew.unten 3.Lage', bar([[0, 1, z], [1, 1, z]], 0.008), 0.016));
const ausk = addR('Rundstahlbew', bar([[0, 1.5, 0.05], [1, 1.5, 0.4]], 0.008), 0.016);
const me = addR('', bar([[0, 1.2, 0.07], [1, 1.2, 0.07]], 0.014), 0.028);
const schub = addR('Rundstahlbew.unten 5.Lage', bar([[1.3, 1, 0.038], [1.0, 1, 0.038], [1.0, 1, 1.0]], 0.010), 0.020);
// Mặt trên: lớp 0 Y, lớp 1 X; M.-E. trên (Y) tì dưới lớp 1 -> lớp 2. Con kê giữa M.-E. dưới (3) và M.-E. trên (2): lớp kế tiếp
const addO = (pts) => { add('', 'bar', pts); Object.assign(items[items.length - 1], { sourceId: 'o', key: `o:${id}` }); };
for (let i = 0; i < 3; i++) {
    addO(bar([[i * 0.125, 0, 1.0], [i * 0.125, 3, 1.0]], 0.006));
    addO(bar([[0, i * 0.125 + 2, 0.986], [3, i * 0.125 + 2, 0.986]], 0.008));
}
// Thanh ngang chưa đặt tên, phương chéo (không X/Y) ở mặt trên: Rundstahlbew.oberste; chạy lại với tên đó vẫn giữ
addO(bar([[0, 0, 0.94], [0.7, 0.7, 0.94]], 0.007)); const oberste = id;
addO(bar([[0, 0.3, 0.94], [0.7, 1.0, 0.94]], 0.007)); items[items.length - 1].name = 'Rundstahlbew.oberste'; const oberste2 = id;
const meTop = addR('', bar([[0.5, 0, 0.964], [0.5, 3, 0.964]], 0.014), 0.028);
const abs = addR('Rundstahlbew', bar([[1.5, 0.3, 0.09], [1.5, 0.5, 0.09], [1.5, 0.5, 0.94], [1.5, 0.3, 0.94]], 0.014), 0.028);
// Thép chờ vẽ chung trong bản rand (C3): thò xuống dưới đáy lớp 0, muffen ở đầu dưới mang cùng tên
const starter = addR(' ', bar([[2, 2, -0.3], [2, 2, 0.5]], 0.014), 0.028);
add('TTS28', 'proxy', bar([[2, 2, -0.4], [2, 2, -0.3]], 0.021)); Object.assign(items[items.length - 1], { sourceId: 'r', key: `r:${id}` });
const muffe = id;
const res3 = assignLayers(items, { f: 'unten', r: 'rand', o: 'oben' });
assert.equal(res3.elements.find(e => e.sourceId === 'o' && e.expressID === oberste).newName, 'Rundstahlbew.oberste');
assert.equal(res3.elements.find(e => e.sourceId === 'o' && e.expressID === oberste2).newName, 'Rundstahlbew.oberste');
const r = Object.fromEntries(res3.elements.filter(e => e.sourceId === 'r').map(e => [e.expressID, e.newName]));
rand.forEach(i => assert.equal(r[i], 'Randbewehrung'));
assert.equal(r[ausk], 'Auskreuzungsbewehrung');
assert.equal(r[me], 'Montageeisen.unten 3.Lage - X-Richtung');
assert.equal(r[schub], 'Schub.unten 1.Lage - X-Richtung');
assert.equal(r[meTop], 'Montageeisen.oben 2.Lage - Y-Richtung');
assert.equal(r[abs], 'Abstandshalter.unten 4.Lage-oben 3.Lage');
assert.equal(r[starter], 'Anschlussbewehrung');
assert.equal(r[muffe], 'Anschlussbewehrung');
// Quy tắc Pos (mục 4): hàng trăm 0 dưới Y, 1 dưới X, 2 trên Y, 3 trên X; hàng nghìn là đầu ren
assert.equal(posIssue('Rundstahlbew.oben 3.Lage - X-Richtung', '1301'), null);
assert.equal(posIssue('Rundstahlbew.oben 2.Lage - Y-Richtung', '100'), '2XX / 12XX');
assert.equal(posIssue('Rundstahlbew.unten 0.Lage - Y-Richtung', '5'), null);
assert.equal(posIssue('Rundstahlbew.unten 1.Lage - X-Richtung', '7'), '1XX / 11XX');
assert.equal(posIssue('Rundstahlbew.unten 2.Lage - Y-Richtung', '1106'), '1-99 / 10XX');
assert.equal(posIssue('Schub.oben 1.Lage - X-Richtung', '500'), null);
// Đoán kiểu bản vẽ: hai file chính so cao độ, file phụ có tên thép chờ -> thép chờ, còn lại -> rand
const flat = (z, n) => Array.from({ length: n }, () => ({ dz: 0.03, h: 3, zmid: z, zmin: z - 0.015, name: '' }));
const vert = (zmin, n, name = '') => Array.from({ length: n }, () => ({ dz: 1.2, h: 0.2, zmid: zmin + 0.6, zmin, name }));
assert.deepEqual(guessDrawingKinds([
    { id: 'u', bars: flat(29.1, 50) }, { id: 'o', bars: flat(30.3, 50) },
    { id: 'r', bars: vert(29.12, 40) }, { id: 'a', bars: vert(28.8, 20, 'Anschlussbewehrung') }
]), { u: 'unten', o: 'oben', r: 'rand', a: 'anschluss' });
assert.deepEqual(guessDrawingKinds([{ id: 'x', bars: flat(30.3, 5).map(b => ({ ...b, name: 'Rundstahlbew.oben 1.Lage' })) }]), { x: 'oben' });
console.log('rebar-layers: OK');
