// --- GÁN LỚP THÉP TỰ ĐỘNG (dự án S21, file "32R...") ---
// Quy cách: quycach-lage.md. Module thuần tính toán (không import three/state) để chạy thử bằng Node.
// Đầu vào: mỗi item là một hình đặt (một thanh) với tọa độ đỉnh, trục Z hướng lên, đơn vị mét.
//   { key, sourceId, expressID, kind: 'bar' | 'proxy' | 'mesh', name, pts: number[] (x,y,z nối tiếp) }
// files: { [sourceId]: 'unten' | 'oben' | 'both' | 'rand' | 'anschluss' }
// Kết quả theo thực thể (sourceId:expressID): { newName } hoặc { description: 'Lage unbekannt - ...' }.

const TOL = 0.004;            // dung sai gom lớp thép chính (m)
const LEG_TOL = 0.006;        // khe hở cho phép giữa đoạn bẻ và lớp nó móc
const LEG_BAND = 0.032;       // bề dày dải Z tính từ đầu thanh để tìm đoạn bẻ ngang
const MIN_LEG = 0.06;         // đoạn bẻ ngang ngắn nhất
const FLAT_DZ = 0.06;         // thanh có chênh Z nhỏ hơn mức này coi là nằm phẳng
const DIR_TOL = 20;           // độ lệch tối đa so với trục X/Y (độ)
const PROXY_REACH = 0.15;     // tâm proxy cách đầu thanh tối đa (m)
const STRAIGHT_R = 0.025;     // thanh thẳng: đỉnh xa trục nhất không quá Ø50/2

const HAND = ['Auskreuzungsbewehrung', 'Anschlussbewehrung', 'Konstruktionbewehrung', 'Konsolbewehrung', 'Übergreifungsstoß Bewehrung', 'Randbewehrung'];
const KEEP = ['oberste Lage'];
const ALIASES = { rundstahlbew: 'Rundstahlbew', schub: 'Schub', schubb: 'Schub', montageeisen: 'Montageeisen', 'm': 'Montageeisen', abstandshalter: 'Abstandshalter', abstandhalter: 'Abstandshalter' };

export const isDefaultName = (name) => !String(name || '').trim() || /^TTS\d*$/i.test(name.trim()) || /^\d+\s*mm$/i.test(name.trim());

export const prefixOf = (name) => {
    const s = String(name || '').trim();
    if (!s || isDefaultName(s)) return '';
    if (/^oberste Lage/i.test(s)) return 'oberste Lage';
    if (/^Anschlussbew/i.test(s)) return 'Anschlussbewehrung';
    const hand = HAND.find(h => s.toLowerCase().startsWith(h.toLowerCase()));
    if (hand) return hand;
    const head = s.split('.')[0].trim().toLowerCase();
    return ALIASES[head] || s.split('.')[0].trim();
};

const unknown = (reason) => ({ reason });

// --- Đặc trưng hình học của một thanh ---
const planExtent = (pts, zlo, zhi) => {
    let n = 0, cx = 0, cy = 0, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < pts.length; i += 3) {
        const z = pts[i + 2];
        if (z < zlo || z > zhi) continue;
        n++; cx += pts[i]; cy += pts[i + 1];
        if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (n < 4) return null;
    cx /= n; cy /= n;
    let sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < pts.length; i += 3) {
        const z = pts[i + 2];
        if (z < zlo || z > zhi) continue;
        const dx = pts[i] - cx, dy = pts[i + 1] - cy;
        sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
    }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), c = Math.cos(th), s = Math.sin(th);
    let t0 = Infinity, t1 = -Infinity;
    for (let i = 0; i < pts.length; i += 3) {
        const z = pts[i + 2];
        if (z < zlo || z > zhi) continue;
        const t = (pts[i] - cx) * c + (pts[i + 1] - cy) * s;
        if (t < t0) t0 = t; if (t > t1) t1 = t;
    }
    return { len: t1 - t0, angle: ((th * 180 / Math.PI) % 180 + 180) % 180, z: (z0 + z1) / 2, r: (z1 - z0) / 2, cx, cy };
};

export const analyzeBar = (pts) => {
    const n = pts.length / 3;
    const c = [0, 0, 0];
    for (let i = 0; i < pts.length; i += 3) { c[0] += pts[i]; c[1] += pts[i + 1]; c[2] += pts[i + 2]; }
    c[0] /= n; c[1] /= n; c[2] /= n;
    const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    let zmin = Infinity, zmax = -Infinity;
    for (let i = 0; i < pts.length; i += 3) {
        const d0 = pts[i] - c[0], d1 = pts[i + 1] - c[1], d2 = pts[i + 2] - c[2];
        C[0] += d0 * d0; C[1] += d0 * d1; C[2] += d0 * d2; C[4] += d1 * d1; C[5] += d1 * d2; C[8] += d2 * d2;
        if (pts[i + 2] < zmin) zmin = pts[i + 2]; if (pts[i + 2] > zmax) zmax = pts[i + 2];
    }
    C[3] = C[1]; C[6] = C[2]; C[7] = C[5];
    let a = [0.6, 0.5, 0.4];
    for (let k = 0; k < 30; k++) {
        const w = [C[0] * a[0] + C[1] * a[1] + C[2] * a[2], C[3] * a[0] + C[4] * a[1] + C[5] * a[2], C[6] * a[0] + C[7] * a[1] + C[8] * a[2]];
        const l = Math.hypot(w[0], w[1], w[2]) || 1;
        a = [w[0] / l, w[1] / l, w[2] / l];
    }
    let t0 = Infinity, t1 = -Infinity, rMax = 0;
    for (let i = 0; i < pts.length; i += 3) {
        const d0 = pts[i] - c[0], d1 = pts[i + 1] - c[1], d2 = pts[i + 2] - c[2];
        const t = d0 * a[0] + d1 * a[1] + d2 * a[2];
        if (t < t0) t0 = t; if (t > t1) t1 = t;
        const p = Math.hypot(d0 - t * a[0], d1 - t * a[1], d2 - t * a[2]);
        if (p > rMax) rMax = p;
    }
    const dz = zmax - zmin;
    const ends = [[c[0] + a[0] * t0, c[1] + a[1] * t0, c[2] + a[2] * t0], [c[0] + a[0] * t1, c[1] + a[1] * t1, c[2] + a[2] * t1]];
    const f = { center: c, axis: a, len: t1 - t0, zmin, zmax, dz, ends, angle: ((Math.atan2(a[1], a[0]) * 180 / Math.PI) % 180 + 180) % 180 };
    if (dz <= FLAT_DZ) return { ...f, shape: 'flat', r: dz / 2 };
    // Thanh thẳng: web-ifc chỉ có đỉnh ở hai mặt đầu, mọi đỉnh cách trục khoảng Ø/2 -> phân theo độ dốc trục
    if (rMax <= STRAIGHT_R) {
        const slope = Math.asin(Math.min(1, Math.abs(a[2]))) * 180 / Math.PI;
        return { ...f, shape: slope > 70 ? 'straight' : 'incl', r: rMax };
    }
    // Thanh bẻ: đoạn bẻ ngang ở hai đầu quyết định số lớp
    const band = (lo, hi) => planExtent(pts, lo, hi);
    const bb = band(zmin, zmin + LEG_BAND), tb = band(zmax - LEG_BAND, zmax);
    const bot = bb && bb.len > MIN_LEG ? bb : null, top = tb && tb.len > MIN_LEG ? tb : null;
    if (bb) ends.push([bb.cx, bb.cy, zmin]);
    if (tb) ends.push([tb.cx, tb.cy, zmax]);
    return { ...f, shape: bot && top ? 'C' : bot || top ? 'L' : 'bent', bot, top, r: (bot || top || {}).r ?? rMax };
};

// Phương X/Y theo hệ trục bản (frameAngle = góc của trục X, độ)
const dirOf = (angle, frameAngle) => {
    const d = (a, b) => { const x = Math.abs(((a - b) % 180 + 180) % 180); return Math.min(x, 180 - x); };
    if (d(angle, frameAngle) <= DIR_TOL) return 'X';
    if (d(angle, frameAngle + 90) <= DIR_TOL) return 'Y';
    return null;
};

// --- Bảng lớp: gom thanh chính nằm phẳng theo Z, đánh số từ ngoài vào trong, chẵn = Y, lẻ = X ---
// Gom riêng từng phương rồi mới xếp chung: thanh X và Y cách nhau dưới 4 mm vẫn là hai lớp khác nhau.
const buildLayers = (bars, side) => {
    const outward = side === 'unten' ? 1 : -1;
    const clusters = [];
    for (const dir of ['X', 'Y']) {
        const sorted = bars.filter(b => b.dir === dir).sort((p, q) => outward * (p.f.center[2] - q.f.center[2]));
        let cur = null;
        for (const b of sorted) {
            const z = b.f.center[2];
            if (cur && Math.abs(z - cur.zs[cur.zs.length - 1]) <= TOL) { cur.zs.push(z); cur.items.push(b); }
            else clusters.push(cur = { dir, zs: [z], items: [b] });
        }
    }
    clusters.forEach(cl => {
        cl.z = cl.zs[cl.zs.length >> 1];
        const rs = cl.items.map(b => b.f.r).sort((p, q) => p - q);
        cl.r = rs[rs.length >> 1];
    });
    clusters.sort((p, q) => outward * (p.z - q.z));
    const layers = [];
    let prev = -1;
    for (const cl of clusters) {
        const totalLen = cl.items.reduce((s, b) => s + b.f.len, 0);
        // shortcut: bỏ cụm lẻ (thanh rải trên mặt dốc vùng bậc, mỗi thanh một cao độ); nâng cấp khi làm vùng bậc theo pháp tuyến
        if (cl.items.length < 2 && totalLen < 1) continue;
        // Cùng phương và dải Z chồng nhau (thanh khác Ø trong cùng một lớp) thì không thể là hai lớp
        const same = layers.filter(l => l.dir === cl.dir).pop();
        if (same && Math.abs(same.z - cl.z) < same.r + cl.r) { same.count += cl.items.length; same.zs.push(cl.z); continue; }
        const want = cl.dir === 'Y' ? 0 : 1;
        const n = prev < 0 ? want : (prev + 1) % 2 === want ? prev + 1 : prev + 2;
        prev = n;
        layers.push({ side, n, dir: cl.dir, z: cl.z, zs: [cl.z], r: cl.r, count: cl.items.length });
    }
    return layers;
};

// Tách mặt cho file "Cả trên và dưới": khoảng hở Z lớn nhất giữa các thanh phẳng
const splitZ = (bars) => {
    const zs = bars.map(b => b.f.center[2]).sort((p, q) => p - q);
    let best = 0, at = zs.length ? zs[0] : 0;
    for (let i = 1; i < zs.length; i++) if (zs[i] - zs[i - 1] > best) { best = zs[i] - zs[i - 1]; at = (zs[i] + zs[i - 1]) / 2; }
    return at;
};

const near = (layers, z, reach) => {
    let best = null;
    for (const l of layers) {
        const d = Math.min(...l.zs.map(v => Math.abs(v - z)));
        if (d <= reach(l) && (!best || d < best.d)) best = { l, d };
    }
    return best && best.l;
};

const fmtDir = (dir) => dir ? ` - ${dir}-Richtung` : '';

// --- Gán ---
// Góc trục X của bản (độ) khi không truyền vào: hai phương thanh phẳng vuông góc nhau, lớp ngoài cùng (lớp 0) là Y.
// IFC chưa xoay cho ra 0°; file đã xoay về góc công trình vẫn nhận đúng.
const autoFrame = (bars, files) => {
    const flat = bars.filter(b => b.f.shape === 'flat' && b.f.len > 0.3);
    if (!flat.length) return 0;
    let s = 0, c = 0;
    flat.forEach(b => { const a = b.f.angle * 4 * Math.PI / 180; s += b.f.len * Math.sin(a); c += b.f.len * Math.cos(a); });
    const base = Math.atan2(s, c) * 45 / Math.PI; // phương chính, mod 90
    const outer = (side) => {
        const list = flat.filter(b => files[b.sourceId] === side);
        if (!list.length) return null;
        const zs = list.map(b => b.f.center[2]), z0 = side === 'unten' ? Math.min(...zs) : Math.max(...zs);
        return list.filter(b => Math.abs(b.f.center[2] - z0) <= TOL);
    };
    const layer0 = outer('unten') || outer('oben');
    if (!layer0) return ((base % 180) + 180) % 180;
    const d = (a, b) => { const x = Math.abs(((a - b) % 180 + 180) % 180); return Math.min(x, 180 - x); };
    const nearBase = layer0.filter(b => d(b.f.angle, base) < 45).length;
    // Lớp 0 chạy theo base thì base là trục Y, trục X vuông góc
    return (((nearBase * 2 >= layer0.length ? base + 90 : base) % 180) + 180) % 180;
};

export const assignLayers = (items, files, opts = {}) => {
    const all = items.map(it => {
        const f = it.kind === 'mesh' ? null : it.f || analyzeBar(it.pts); // it.f: đặc trưng tính sẵn theo lát thời gian
        return { ...it, f, prefix: prefixOf(it.name), out: null };
    });
    const bars = all.filter(b => b.kind === 'bar');
    const frame = opts.frameAngleDeg ?? autoFrame(bars, files);
    bars.forEach(b => { b.dir = b.f.shape === 'flat' ? dirOf(b.f.angle, frame) : null; });

    // 0. Vùng bậc cao độ: thanh xiên dốc 10-28° (Auskreuzung dốc hơn); thanh phẳng nằm sát chúng là thanh rải trên mặt dốc
    const RAMP_CELL = 0.3, RAMP_REACH = 1, RAMP_DZ = 0.15, ramp = new Map();
    bars.filter(b => b.f.shape === 'incl' && !HAND.includes(b.prefix)).forEach(b => {
        const slope = Math.asin(Math.min(1, Math.abs(b.f.axis[2]))) * 180 / Math.PI;
        if (slope < 10 || slope > 28) return;
        const [p, q] = b.f.ends, steps = Math.ceil(b.f.len / 0.1);
        for (let i = 0; i <= steps; i++) {
            const t = i / steps, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, z = p[2] + (q[2] - p[2]) * t;
            const k = `${Math.floor(x / RAMP_CELL)},${Math.floor(y / RAMP_CELL)}`;
            if (!ramp.has(k)) ramp.set(k, []);
            ramp.get(k).push(z);
        }
    });
    const onRamp = (b) => {
        const [x, y, z] = b.f.center, cx = Math.floor(x / RAMP_CELL), cy = Math.floor(y / RAMP_CELL);
        for (let i = -RAMP_REACH; i <= RAMP_REACH; i++) for (let j = -RAMP_REACH; j <= RAMP_REACH; j++) {
            const zs = ramp.get(`${cx + i},${cy + j}`);
            if (zs && zs.some(v => Math.abs(v - z) < RAMP_DZ)) return true;
        }
        return false;
    };
    bars.forEach(b => { b.ramp = b.f.shape === 'flat' && ramp.size > 0 && onRamp(b); });

    // 1. Mặt của thanh phẳng chính trong các file lớp trên/dưới
    const isMain = (b) => b.f.shape === 'flat' && !b.ramp && (b.prefix === 'Rundstahlbew' || !b.prefix);
    const sideOf = {};
    const layerSrc = { unten: [], oben: [] };
    for (const [sid, kind] of Object.entries(files)) {
        const main = bars.filter(b => b.sourceId === sid && isMain(b));
        if (kind === 'unten' || kind === 'oben') { main.forEach(b => { sideOf[b.key] = kind; layerSrc[kind].push(b); }); }
        if (kind === 'both') {
            const cut = splitZ(main);
            main.forEach(b => { const s = b.f.center[2] > cut ? 'oben' : 'unten'; sideOf[b.key] = s; layerSrc[s].push(b); });
        }
    }
    // File rand / thép chờ mở một mình: dùng thanh phẳng của chính nó
    if (!layerSrc.unten.length && !layerSrc.oben.length) {
        const main = bars.filter(isMain), cut = splitZ(main);
        main.forEach(b => layerSrc[b.f.center[2] > cut ? 'oben' : 'unten'].push(b));
    }
    const layers = [...buildLayers(layerSrc.unten, 'unten'), ...buildLayers(layerSrc.oben, 'oben')];
    // Lớp kế tiếp phía trên / phía dưới một cao độ (con kê, thép U: đầu không chạm đúng tâm lớp)
    const above = (z) => layers.filter(l => l.z > z).sort((p, q) => p.z - q.z)[0];
    const below = (z) => layers.filter(l => l.z < z).sort((p, q) => q.z - p.z)[0];

    // 2. Từng thanh
    for (const b of bars) {
        const kind = files[b.sourceId];
        if (KEEP.includes(b.prefix)) { b.out = { name: b.name }; continue; }
        if (kind === 'anschluss' && !(HAND.includes(b.prefix))) { b.out = { name: 'Anschlussbewehrung' }; continue; }
        if (HAND.includes(b.prefix)) { b.out = { name: b.prefix }; continue; }
        const f = b.f;
        if (b.prefix === 'Abstandshalter') {
            // 3D đã trừ chiều dài theo hệ số gân: đầu trên lấy lớp trên kế, đầu dưới lấy lớp dưới kế
            const up = above(f.zmax), down = below(f.zmin);
            b.out = up && down ? { name: `Abstandshalter.${down.side} ${down.n}.Lage-${up.side} ${up.n}.Lage` } : unknown('keine Lage in Toleranz');
            continue;
        }
        if (f.shape === 'flat') {
            if (b.ramp) { b.out = unknown('Bereich mit Höhensprung'); continue; }
            if (!b.dir) { b.out = unknown('Richtung unklar'); continue; }
            const pool = sideOf[b.key] ? layers.filter(l => l.side === sideOf[b.key]) : layers;
            let l = near(pool, f.center[2], x => x.dir === b.dir ? Math.max(TOL, x.r + f.r - 0.001) : TOL);
            if (!l) {
                // Nằm giữa hai lớp vuông góc n-1 và n+1 (lớp gần nhất phía trên và phía dưới khác phương) thì là lớp n
                const cross = pool.filter(x => x.dir !== b.dir);
                const up = cross.filter(x => x.z > f.center[2]).sort((p, q) => p.z - q.z)[0];
                const down = cross.filter(x => x.z < f.center[2]).sort((p, q) => q.z - p.z)[0];
                if (up && down && up.side === down.side && Math.abs(up.n - down.n) === 2) l = { side: up.side, n: (up.n + down.n) / 2, dir: b.dir };
            }
            // Thanh phẳng thuộc thép chịu cắt / lắp dựng giữ tiền tố loại, còn lại là thép chính
            const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
            if (!l && prefix === 'Montageeisen') {
                // M.-E.: lớp kế tiếp sau lớp trong cùng của mặt gần nhất
                const inner = ['oben', 'unten'].map(s => layers.filter(x => x.side === s).pop()).filter(Boolean)
                    .sort((p, q) => Math.abs(p.z - f.center[2]) - Math.abs(q.z - f.center[2]))[0];
                if (inner && Math.abs(inner.z - f.center[2]) < 0.06) {
                    const want = b.dir === 'Y' ? 0 : 1;
                    l = { side: inner.side, n: (inner.n + 1) % 2 === want ? inner.n + 1 : inner.n + 2, dir: b.dir };
                }
            }
            if (!l) { b.out = unknown('keine Lage in Toleranz'); continue; }
            if (l.dir !== b.dir) { b.out = unknown('Richtung passt nicht zur Lage'); continue; }
            b.out = { name: `${prefix}.${l.side} ${l.n}.Lage${fmtDir(b.dir)}` };
            continue;
        }
        if (f.shape === 'incl') { b.out = unknown('Bereich mit Höhensprung'); continue; }
        // Thẳng đứng không đoạn bẻ = nối coupler với thanh khác: chỉ ghi tiền tố loại
        if (f.shape === 'straight') { b.out = b.prefix ? { name: b.prefix } : unknown('Typ unbekannt'); continue; }
        if (!b.prefix) { b.out = unknown('Typ unbekannt'); continue; }
        // Ưu tiên lớp cùng phương với đoạn bẻ (đoạn bẻ thường nằm dọc lớp nó móc), không có thì lấy lớp gần nhất
        const legLayer = (g) => {
            if (!g) return null;
            const reach = l => g.r + l.r + LEG_TOL;
            return near(layers.filter(l => l.dir === dirOf(g.angle, frame)), g.z, reach) || near(layers, g.z, reach);
        };
        const lb = legLayer(f.bot), lt = legLayer(f.top);
        const hit = [lb, lt].filter(Boolean);
        if (!hit.length) { b.out = unknown('keine Lage in Toleranz'); continue; }
        const leg = lb ? f.bot : f.top;
        const dir = dirOf(leg.angle, frame);
        if (f.shape === 'C' && hit.length === 2) {
            const [lo, hi] = lb.z <= lt.z ? [lb, lt] : [lt, lb];
            b.out = { name: `${b.prefix}.${lo.side} ${lo.n}.Lage-${hi.side} ${hi.n}.Lage${fmtDir(dir)}` };
        } else {
            b.out = { name: `${b.prefix}.${hit[0].side} ${hit[0].n}.Lage${fmtDir(dir)}` };
        }
    }

    // 3. Đồng bộ tên gán tay: học chữ ký hình học từ đối tượng đã mang tên riêng
    const sig = (b) => `${b.f.shape}|${Math.round(b.f.r * 2000)}|${Math.round(b.f.len / 0.05)}|${Math.round(b.f.dz / 0.05)}`;
    const learned = new Map();
    bars.filter(b => HAND.includes(b.prefix)).forEach(b => {
        const k = sig(b);
        learned.set(k, learned.has(k) && learned.get(k) !== b.name ? null : b.name);
    });
    bars.forEach(b => {
        if (!b.out.reason && !isDefaultName(b.name)) return;
        const name = learned.get(sig(b));
        if (name) b.out = { name };
    });

    // 4. Proxy nhận Name của thanh chủ (đầu mút gần nhất); lưới băm theo đầu mút
    const CELL = 0.25, grid = new Map();
    const cellKey = (p) => `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)},${Math.floor(p[2] / CELL)}`;
    bars.forEach(b => b.f.ends.forEach(p => { const k = cellKey(p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ p, b }); }));
    // shortcut: thép hình U nhận theo tên mặc định Allplan "U Profile"; nâng cấp nếu gặp U đặt tên khác
    const isU = (x) => x.kind === 'proxy' && /^U[\s-]?Profil/i.test(String(x.name).trim());
    const uParts = new Map();
    all.filter(isU).forEach(x => { const k = `${x.sourceId}:${x.expressID}`; if (!uParts.has(k)) uParts.set(k, []); uParts.get(k).push(x); });
    const uName = new Map();
    uParts.forEach((parts, k) => {
        // U kê giữa hai lớp: đỉnh U chạm lớp trên kế, đáy chạm lớp dưới kế (U* có thép lá +5 mm là một phần của thực thể)
        const zmin = Math.min(...parts.map(p => p.f.zmin)), zmax = Math.max(...parts.map(p => p.f.zmax));
        const up = above(zmax), down = below(zmin);
        const main = parts.reduce((p, q) => q.f.len > p.f.len ? q : p);
        const dir = dirOf(main.f.angle, frame);
        uName.set(k, up && down ? { name: `zwischen Lagen ${Math.min(up.n, down.n)}.-${Math.max(up.n, down.n)}.L${fmtDir(dir)}` } : unknown('keine Lage in Toleranz'));
    });
    for (const x of all.filter(i => i.kind === 'proxy' && !isU(i))) {
        const c = x.f.center;
        let best = null;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
            const list = grid.get(`${Math.floor(c[0] / CELL) + i},${Math.floor(c[1] / CELL) + j},${Math.floor(c[2] / CELL) + k}`);
            if (list) for (const e of list) {
                if (e.b.sourceId !== x.sourceId) continue;
                // Coupler nối thanh chính với thanh tên riêng: ưu tiên thanh có số lớp (lọc view theo lớp)
                const d = Math.hypot(e.p[0] - c[0], e.p[1] - c[1], e.p[2] - c[2]);
                const score = d + (/Lage/.test(e.b.out.name || '') ? 0 : 1);
                if (d <= PROXY_REACH && (!best || score < best.score)) best = { score, b: e.b };
            }
        }
        x.host = best && best.b;
    }

    // 5. Gộp theo thực thể: mọi thanh của thực thể phải cùng kết quả
    const elements = new Map();
    const elemOf = (it) => {
        const k = `${it.sourceId}:${it.expressID}`;
        if (!elements.has(k)) elements.set(k, { key: k, sourceId: it.sourceId, expressID: it.expressID, kind: it.kind, oldName: it.name, outs: [] });
        return elements.get(k);
    };
    all.forEach(it => elemOf(it));
    const finalOf = new Map();
    const settle = (e) => {
        const names = new Set(e.outs.map(o => o.name));
        if (e.outs.some(o => o.reason)) return { reason: e.outs.find(o => o.reason).reason };
        if (names.size > 1) return { reason: 'mehrere Lagen in einem Objekt' };
        return { name: [...names][0] };
    };
    bars.forEach(b => elemOf(b).outs.push(b.out));
    all.filter(i => i.kind === 'mesh').forEach(m => elemOf(m).outs.push({ name: 'N94' }));
    elements.forEach(e => { if (e.kind !== 'proxy') finalOf.set(e.key, settle(e)); });
    all.filter(isU).forEach(x => elemOf(x).outs.push(uName.get(`${x.sourceId}:${x.expressID}`)));
    all.filter(i => i.kind === 'proxy' && !isU(i)).forEach(x => {
        const host = x.host && finalOf.get(`${x.host.sourceId}:${x.host.expressID}`);
        elemOf(x).outs.push(host && host.name ? { name: host.name } : isDefaultName(x.name) ? unknown('kein Stab zugeordnet') : { name: x.name });
    });
    // Proxy: Allplan gom nhiều đầu nối vào một thực thể, lấy tên của đa số thanh chủ
    const majority = (e) => {
        const count = new Map();
        e.outs.forEach(o => { if (o.name) count.set(o.name, (count.get(o.name) || 0) + 1); });
        const top = [...count.entries()].sort((p, q) => q[1] - p[1])[0];
        return top ? { name: top[0] } : settle(e);
    };
    elements.forEach(e => { if (e.kind === 'proxy') finalOf.set(e.key, majority(e)); });

    const result = [...elements.values()].map(e => {
        const r = finalOf.get(e.key);
        return { key: e.key, sourceId: e.sourceId, expressID: e.expressID, kind: e.kind, oldName: e.oldName,
            newName: r.name ?? null, description: r.reason ? `Lage unbekannt - ${r.reason}` : null };
    });
    return { elements: result, layers, frame };
};
