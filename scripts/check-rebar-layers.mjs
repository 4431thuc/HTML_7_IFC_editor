// Kiểm tra nhanh src/ifc/rebar-layers.js trên dữ liệu dựng tay: node scripts/check-rebar-layers.mjs
import assert from 'node:assert/strict';
import { assignLayers } from '../src/ifc/rebar-layers.js';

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

const { elements, layers } = assignLayers(items, { f: 'unten' });
const byId = Object.fromEntries(elements.map(e => [e.expressID, e]));
assert.deepEqual(layers.map(l => `${l.n}${l.dir}`), ['0Y', '1X', '2Y']);
assert.equal(byId[2].newName, 'Rundstahlbew.unten 1.Lage - X-Richtung');
assert.equal(byId[3].newName, 'Rundstahlbew.unten 2.Lage - Y-Richtung');
assert.equal(byId[10].newName, 'Schub.unten 1.Lage - X-Richtung');
assert.equal(byId[11].newName, 'Schub.unten 1.Lage - X-Richtung'); // proxy theo thanh chủ
assert.equal(byId[12].newName, 'N94');

// Cây C (proxy) Allplan đặt tên thép, kê giữa lớp 0 Y và lớp 2 Y: là thép kê, ghi hai lớp
items.length = 0;
for (let i = 0; i < 3; i++) {
    add('', 'bar', bar([[i * 0.125, 0, 0.006], [i * 0.125, 3, 0.006]], 0.006));
    add('', 'bar', bar([[0, i * 0.125 + 2, 0.020], [3, i * 0.125 + 2, 0.020]], 0.008));
    add('', 'bar', bar([[i * 0.125, 0, 0.100], [i * 0.125, 3, 0.100]], 0.014));
}
add('Rundstahlbew.unten 5.Lage - X-Richtung', 'proxy', bar([[0, 1.5, 0.049], [1, 1.5, 0.049]], 0.037));
const c = assignLayers(items, { f: 'unten' }).elements.find(e => e.expressID === id);
assert.equal(c.newName, 'zwischen Lagen 0.-2.L - X-Richtung');
console.log('rebar-layers: OK');
