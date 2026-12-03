// --- GÁN LỚP THÉP TỰ ĐỘNG (dự án S21, file "32R...") ---
// Quy cách (nguyên lý lớp, Pos, Name): quycach-lage.md; logic suy luận của module: logic-gan-lop.md. Module thuần tính toán (không import three/state) để chạy thử bằng Node.
// Đầu vào: mỗi item là một hình đặt (một thanh) với tọa độ đỉnh, trục Z hướng lên, đơn vị mét.
//   { key, sourceId, expressID, kind: 'bar' | 'proxy' | 'mesh', name, pts: number[] (x,y,z nối tiếp), d?: NominalDiameter (m), pos?: Pos }
// files: { [sourceId]: 'unten' | 'oben' | 'both' | 'rand' | 'anschluss' }
// Kết quả theo thực thể (sourceId:expressID): { newName } hoặc { description: 'Lage unbekannt - ...' }.

const TOL = 0.004;            // dung sai gom lớp thép chính (m)
const LEG_TOL = 0.006;        // khe hở cho phép giữa đoạn bẻ và lớp nó móc
const LEG_BAND = 0.032;       // bề dày dải Z tính từ đầu thanh để tìm đoạn bẻ ngang
const MIN_LEG = 0.06;         // đoạn bẻ ngang ngắn nhất
const FLAT_DZ = 0.06;         // thanh có chênh Z nhỏ hơn mức này coi là nằm phẳng
const DIR_TOL = 20;           // độ lệch tối đa so với trục X/Y (độ)
const PROXY_REACH = 0.15;     // tâm proxy cách đầu thanh tối đa (m)
const STRAIGHT_R = 0.025;
const JOIN_TOL = 0.005;       // hai đoạn của một cây bẻ: đầu đường tim trùng nhau
const RAMP_GAP = 0.016;       // khe hở tối đa giữa hai thanh coi là tì nhau ở vùng bậc
const LONG_LEG = 1.5;         // đoạn ngang dài hơn mức này là thân thép chính của lớp, không phải đoạn móc

const HAND = ['Auskreuzungsbewehrung', 'Anschlussbewehrung', 'Konstruktionbewehrung', 'Konsolbewehrung', 'Übergreifungsstoß Bewehrung', 'Randbewehrung'];
const KEEP = ['oberste Lage'];
const ALIASES = { rundstahlbew: 'Rundstahlbew', randstahlbew: 'Randstahlbew', schub: 'Schub', schubb: 'Schub', montageeisen: 'Montageeisen', 'm': 'Montageeisen', abstandshalter: 'Abstandshalter', abstandhalter: 'Abstandshalter' };

export const isDefaultName = (name) => !String(name || '').trim() || /^TTS\d*$/i.test(name.trim()) || /^\d+\s*mm$/i.test(name.trim());

export const prefixOf = (name) => {
    const s = String(name || '').trim();
    if (!s || isDefaultName(s)) return '';
    if (/^(Rundstahlbew\.\s*)?oberste Lage/i.test(s)) return 'oberste Lage';
    if (/^Anschlussbew/i.test(s)) return 'Anschlussbewehrung';
    const hand = HAND.find(h => s.toLowerCase().startsWith(h.toLowerCase()));
    if (hand) return hand;
    // Tiền tố lạ ("No Layer", "UNKNOWN"...) không phải loại thép: coi như tên trống (thép chính)
    const h = s.split('.')[0].trim().toLowerCase();
    return ALIASES[h] || (h.startsWith('schub') ? 'Schub' : h.startsWith('rundstahl') ? 'Rundstahlbew' : h.startsWith('montage') ? 'Montageeisen' : h.startsWith('abstand') ? 'Abstandshalter' : '');
};

const unknown = (reason) => ({ reason });

// Quy tắc Pos thép chính (quycach-lage.md mục 10): hàng trăm 0 = dưới Y (1-99), 1 = dưới X, 2 = trên Y, 3 = trên X;
// hàng nghìn 1 = có đầu ren. Trả mẫu Pos đúng khi lệch, null khi khớp hoặc không áp dụng (không phải thép chính / Pos không phải số).
// shortcut: chưa kiểm hàng nghìn (đầu ren), vì cần biết chắc thanh có coupler; thêm khi ghép coupler đủ tin cậy.
const POS_CODE = { 'unten|Y': 0, 'unten|X': 1, 'oben|Y': 2, 'oben|X': 3 };
export const posIssue = (name, pos) => {
    const m = /^Rundstahlbew\.(oben|unten) \d+\.Lage - ([XY])-Richtung$/.exec(name || ''), p = String(pos ?? '').trim();
    if (!m || !/^\d+$/.test(p)) return null;
    const want = POS_CODE[`${m[1]}|${m[2]}`];
    return Math.floor(+p % 1000 / 100) === want ? null : `${want ? `${want}XX` : '1-99'} / 1${want}XX`;
};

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
    const z = (z0 + z1) / 2;
    return { len: t1 - t0, angle: ((th * 180 / Math.PI) % 180 + 180) % 180, z, r: (z1 - z0) / 2, cx, cy, p0: [cx + c * t0, cy + s * t0, z], p1: [cx + c * t1, cy + s * t1, z] };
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
    // Độ dốc thân: từ đầu đoạn bẻ ngang tới tâm đầu kia. Móc dựng đứng ~80°, thân xiên theo mặt dốc vùng bậc 10-28°
    const leg = bot || top, other = leg === bot ? tb : bb;
    let bodySlope = null;
    if (leg && other) {
        const h = (p) => Math.hypot(p[0] - other.cx, p[1] - other.cy);
        bodySlope = Math.atan2(Math.abs(other.z - leg.z), Math.min(h(leg.p0), h(leg.p1))) * 180 / Math.PI;
    }
    return { ...f, shape: bot && top ? 'C' : bot || top ? 'L' : 'bent', bot, top, bb, tb, bodySlope, r: (bot || top || {}).r ?? rMax };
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
// zOf: cao độ dùng để xếp (vùng bậc truyền vào khoảng cách dọc pháp tuyến mặt dốc); dirKey: thuộc tính phương
const buildLayers = (bars, side, zOf = b => b.f.center[2], dirKey = 'dir') => {
    const outward = side === 'unten' ? 1 : -1;
    const clusters = [];
    for (const dir of ['X', 'Y']) {
        const sorted = bars.filter(b => b[dirKey] === dir).sort((p, q) => outward * (zOf(p) - zOf(q)));
        let cur = null;
        for (const b of sorted) {
            const z = zOf(b);
            if (cur && Math.abs(z - cur.zs[cur.zs.length - 1]) <= TOL) { cur.zs.push(z); cur.items.push(b); }
            else clusters.push(cur = { dir, zs: [z], items: [b] });
        }
    }
    clusters.forEach(cl => {
        cl.z = cl.zs[cl.zs.length >> 1];
        const rs = cl.items.map(b => b.f.r).sort((p, q) => p - q);
        cl.r = rs[rs.length >> 1];
        const ds = cl.items.map(b => b.d).filter(Boolean).sort((p, q) => p - q);
        cl.d = ds.length ? ds[ds.length >> 1] : null; // đường kính danh nghĩa của lớp: tách đoạn bẻ của thép lớp với thép rand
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
        layers.push({ side, n, dir: cl.dir, z: cl.z, zs: [cl.z], r: cl.r, d: cl.d, count: cl.items.length });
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

// Điểm gần nhau nhất giữa hai đoạn thẳng p1q1, p2q2 (Ericson, Real-Time Collision Detection 5.1.9)
const segmentClosest = (p1, q1, p2, q2) => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
    const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    let s = den > 1e-12 ? clamp((b * f - c * e) / den) : 0;
    let t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    const pa = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], pb = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t];
    return { d: Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]), pa, pb };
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

// --- Bản rand (Querkraft + Höhensprung): loại thép theo hình học và đường kính, không theo tên Allplan ---
// Tên trong bản rand hay sai (C2 ghi "Rundstahlbew" cho cả đai, con kê, M.-E.), nên tiền tố được đặt lại hoàn toàn:
//   Ø ≥ 25 phẳng: M.-E. (kể cả khi trùng cao độ một lớp chính: hình học không tách được, Allplan đa số ghi M.-E.)
//   Ø ≥ 25 bẻ/đứng: con kê; Ø ≤ 16 xiên (dốc < 60°): Auskreuzung; thanh mảnh phẳng xếp chồng ≥ 3 cao độ tại
//   cùng chỗ (mép bản): Randbewehrung; thò xuống dưới đáy lớp 0 quá 3 cm (thép chờ vẽ chung, C3): Anschlussbewehrung;
//   còn lại (L/C/đứng, đai nằm, thanh mảnh phẳng lẻ): Schub
const classifyRand = (list, frame, bottomLim) => {
    const dia = (b) => b.d || 2 * b.f.r;
    const rad = frame * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const thinFlat = list.filter(b => b.f.shape === 'flat' && dia(b) < 0.025);
    const akey = (b) => Math.round(b.f.angle / 10) % 18; // cả thanh mép bản chạy chéo
    const STACK = 0.1, stacks = new Map();
    const cellOf = (b) => {
        const [x, y] = b.f.center;
        return [Math.floor((x * cs + y * sn) / STACK), Math.floor((-x * sn + y * cs) / STACK)];
    };
    thinFlat.forEach(b => {
        const k = `${akey(b)}|${cellOf(b).join(',')}`;
        if (!stacks.has(k)) stacks.set(k, []);
        stacks.get(k).push(b);
    });
    const stacked = (b) => {
        const [u, v] = cellOf(b), zs = new Set();
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of stacks.get(`${akey(b)}|${u + i},${v + j}`) || []) zs.add(Math.round(o.f.center[2] / 0.02));
        return zs.size >= 3;
    };
    for (const b of list) {
        const f = b.f, d = dia(b), slope = Math.asin(Math.min(1, Math.abs(f.axis[2]))) * 180 / Math.PI;
        if (bottomLim != null && f.zmin < bottomLim) b.prefix = 'Anschlussbewehrung';
        else if (f.shape === 'flat') {
            if (d >= 0.025) b.prefix = 'Montageeisen'; else b.prefix = stacked(b) ? 'Randbewehrung' : 'Schub';
        } else if (d >= 0.025) b.prefix = 'Abstandshalter';
        else if (d <= 0.0165 && (f.shape === 'incl' ? slope < 70 : slope < 60 && f.len > 1)) b.prefix = 'Auskreuzungsbewehrung';
        else b.prefix = 'Schub';
    }
};

// Đoán kiểu bản vẽ từng file từ hộp bao các thanh thép (logic-gan-lop.md mục 1).
// files: [{ id, bars: [{ dz, h (chiều ngang), zmid, zmin, name }] }] -> { [id]: 'unten' | 'oben' | 'rand' | 'anschluss' }
//   File chính (thanh đứng < 20%): ≥ 2 file thì so cao độ trung vị thanh phẳng (thấp = dưới); 1 file thì theo đa số chữ oben/unten.
//   File phụ: tên thép chờ ≥ 30% hoặc ≥ 50% thanh thò dưới đáy bản dưới quá 3 cm -> thép chờ, còn lại -> rand.
export const guessDrawingKinds = (files) => {
    const st = files.filter(f => f.bars.length).map(({ id, bars }) => {
        const n = bars.length, flatZ = bars.filter(b => b.dz < 0.06 && b.h > 1).map(b => b.zmid).sort((p, q) => p - q);
        return {
            id, bars, vert: bars.filter(b => b.dz > 0.4 && b.h < 0.6).length / n,
            zmed: flatZ.length ? flatZ[flatZ.length >> 1] : null, flatMin: flatZ.length ? flatZ[0] : Infinity,
            hand: bars.filter(b => /^(Anschluss|Konsol|Konstruktion|angeschwei|Übergreif)/i.test(String(b.name || '').trim())).length / n,
            oben: bars.filter(b => /obere?n?|oben/i.test(b.name || '')).length, unten: bars.filter(b => /unten/i.test(b.name || '')).length
        };
    });
    const out = {}, main = st.filter(s => s.vert < 0.2 && s.zmed != null), minor = st.filter(s => !main.includes(s));
    if (main.length >= 2) {
        const zs = main.map(s => s.zmed), mid = (Math.min(...zs) + Math.max(...zs)) / 2;
        main.forEach(s => { out[s.id] = s.zmed < mid ? 'unten' : 'oben'; });
    } else main.forEach(s => { if (s.oben !== s.unten) out[s.id] = s.oben > s.unten ? 'oben' : 'unten'; });
    const bottom = Math.min(...main.filter(s => out[s.id] === 'unten').map(s => s.flatMin));
    minor.forEach(s => {
        const below = Number.isFinite(bottom) ? s.bars.filter(b => b.zmin < bottom - 0.03).length / s.bars.length : 0;
        out[s.id] = s.hand >= 0.3 || below >= 0.5 ? 'anschluss' : 'rand';
    });
    return out;
};

export const assignLayers = (items, files, opts = {}) => {
    const all = items.map(it => {
        let f = it.kind === 'mesh' ? null : it.f || analyzeBar(it.pts); // it.f: đặc trưng tính sẵn theo lát thời gian
        return { ...it, f, prefix: prefixOf(it.name), out: null };
    });
    const bars = all.filter(b => b.kind === 'bar');
    const frame = opts.frameAngleDeg ?? autoFrame(bars, files);
    bars.forEach(b => { b.dir = b.f.shape === 'flat' ? dirOf(b.f.angle, frame) : null; });
    // Đáy thép bản dưới: thép chờ vẽ chung trong bản rand (C3) thò xuống sâu hơn lớp 0 và lưới để nối muffen
    const untenFlat = bars.filter(b => ['unten', 'both'].includes(files[b.sourceId]) && b.f.shape === 'flat');
    const bottomLim = untenFlat.length ? Math.min(...untenFlat.map(b => b.f.center[2] - b.f.r)) - 0.03 : null;
    classifyRand(bars.filter(b => files[b.sourceId] === 'rand' && !KEEP.includes(b.prefix)), frame, bottomLim);

    // 0. Vùng bậc cao độ: thanh xiên dốc 10-28° (Auskreuzung dốc hơn); thanh phẳng gần chúng không dùng để lập bảng lớp
    const RAMP_CELL = 0.3, RAMP_REACH = 1, RAMP_DZ = 0.15, ramp = new Map();
    const rampIncl = bars.filter(b => {
        if (b.f.shape !== 'incl' || HAND.includes(b.prefix) || KEEP.includes(b.prefix)) return false;
        const slope = Math.asin(Math.min(1, Math.abs(b.f.axis[2]))) * 180 / Math.PI;
        return slope >= 10 && slope <= 28;
    });
    // Thép chính bẻ theo bậc (Platte B1: cây Y dài ~11 m nằm ngang rồi bẻ xiên xuống mặt dốc): đoạn ngang dài là thanh
    // của lớp, đoạn xiên tách thành một "đoạn dốc" ảo để vùng bậc nhận ra mặt dốc và đánh số thanh X nằm trên nó.
    const slopeSegs = [];
    bars.forEach(b => {
        if (!['L', 'C', 'bent'].includes(b.f.shape) || (b.prefix && b.prefix !== 'Rundstahlbew')) return;
        // Đoạn ngang dài (≥ 1,5 m, thân gần nằm ngang) là thanh của lớp; đoạn ngang ngắn mà thân xiên 10-28° (C3, C-West)
        // thì chỉ tách thân thành đoạn dốc, lớp vẫn theo đoạn móc
        const long = Math.abs(b.f.axis[2]) <= Math.sin(10 * Math.PI / 180) && [b.f.top, b.f.bot].filter(g => g && g.len >= LONG_LEG).sort((p, q) => q.len - p.len)[0];
        const leg = long || (b.f.bodySlope >= 10 && b.f.bodySlope <= 28 ? b.f.bot || b.f.top : null);
        if (!leg) return;
        if (long) b.mainLeg = leg;
        const other = leg === b.f.top ? b.f.bb : b.f.tb;
        if (!other) return;
        const hd = (p) => Math.hypot(p[0] - other.cx, p[1] - other.cy);
        // Bán kính thật (Ø/2) và cao độ tim đoạn ngang: bán kính dải điểm bị phình do cung uốn, đo khe tì sai vài mm
        const rb = b.d ? b.d / 2 : leg.r, zl = leg === b.f.top ? b.f.zmax - rb : b.f.zmin + rb;
        const e = hd(leg.p0) < hd(leg.p1) ? leg.p0 : leg.p1, p = [e[0], e[1], zl], q = [other.cx, other.cy, other.z];
        const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(...d);
        const slope = Math.asin(Math.min(1, Math.abs(d[2]) / (len || 1))) * 180 / Math.PI;
        if (slope < 10 || slope > 28) return;
        const angle = ((Math.atan2(d[1], d[0]) * 180 / Math.PI) % 180 + 180) % 180;
        b.hasSeg = true;
        slopeSegs.push({ ...b, seg: b, f: { shape: 'incl', ends: [p, q], center: p.map((v, i) => (v + q[i]) / 2), axis: d.map(v => v / len), len, r: rb, angle } });
    });
    rampIncl.push(...slopeSegs);
    rampIncl.forEach(b => {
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
    bars.forEach(b => { b.nearRamp = b.f.shape === 'flat' && ramp.size > 0 && onRamp(b); });
    rampIncl.forEach(b => { b.rdir = dirOf(b.f.angle, frame); });
    // Cây bẻ có thân xiên theo mặt dốc (thân xiên + đoạn bẻ ngang móc vào lớp, ví dụ Pos 1222 ở C-West): là đầu chuỗi
    const rampBent = bars.filter(b => {
        if (!['L', 'C'].includes(b.f.shape) || HAND.includes(b.prefix) || KEEP.includes(b.prefix)) return false;
        const slope = Math.asin(Math.min(1, Math.abs(b.f.axis[2]))) * 180 / Math.PI;
        // Móc L ngắn dựng đứng (A6 #273105) cũng có trục PCA nghiêng ~28°: chỉ nhận khi chính thân cây xiên
        return slope >= 10 && slope <= 28 && b.f.bodySlope != null && b.f.bodySlope <= 35;
    });
    rampBent.forEach(b => { b.rdir = dirOf(b.f.angle, frame); });
    bars.forEach(b => { if (b.f.shape === 'flat') b.rdir = b.dir; });

    // Lưới băm theo đoạn tim thanh quanh vùng bậc, để tìm thanh chạm nhau mà không so từng cặp
    const near3 = bars.filter(b => b.nearRamp || rampIncl.includes(b) || rampBent.includes(b)).concat(slopeSegs);
    const CC = 0.3, cgrid = new Map();
    const cells = (b) => {
        const [p, q] = b.f.ends, steps = Math.max(1, Math.ceil(b.f.len / 0.15)), out = new Set();
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            out.add(`${Math.floor((p[0] + (q[0] - p[0]) * t) / CC)},${Math.floor((p[1] + (q[1] - p[1]) * t) / CC)},${Math.floor((p[2] + (q[2] - p[2]) * t) / CC)}`);
        }
        return out;
    };
    near3.forEach(b => cells(b).forEach(k => { if (!cgrid.has(k)) cgrid.set(k, []); cgrid.get(k).push(b); }));
    const contacts = (b) => {
        if (b.contacts) return b.contacts;
        const seen = new Set([b]), out = [];
        cells(b).forEach(k => {
            const [x, y, z] = k.split(',').map(Number);
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let m = -1; m <= 1; m++) {
                for (const o of cgrid.get(`${x + i},${y + j},${z + m}`) || []) {
                    if (seen.has(o)) continue;
                    seen.add(o);
                    // Cây bẻ đã tách đoạn dốc: đo với đoạn dốc, không đo với trục PCA chéo của cả cây
                    if (!o.rdir || o.rdir === b.rdir) continue;
                    const c = segmentClosest(b.f.ends[0], b.f.ends[1], o.f.ends[0], o.f.ends[1]);
                    // Hai thanh vuông góc chạm nhau: khoảng cách hai đường tim bằng tổng bán kính. Cho hở tới RAMP_GAP
                    // vì 3D của Allplan đã trừ theo hệ số gân (như con kê), nhưng không cho lồng vào nhau quá LEG_TOL.
                    const gap = c.d - (b.f.r + o.f.r);
                    // Đoạn dốc ảo là đường thẳng từ cuối đoạn ngang, sát chỗ uốn nó lệch vài mm so với thanh thật: cho lồng tới 20 mm
                    if (gap >= ((o.seg || b.seg) ? -0.02 : -LEG_TOL) && gap <= RAMP_GAP) out.push({ o, gap, below: c.pa[2] < c.pb[2] });
                }
            }
        });
        return (b.contacts = out);
    };
    // Thanh phẳng nằm trên mặt dốc = chạm một thanh xiên của vùng bậc
    bars.forEach(b => { b.ramp = b.nearRamp && contacts(b).some(c => rampIncl.includes(c.o) || rampBent.includes(c.o)); });

    // 1. Mặt của thanh phẳng chính trong các file lớp trên/dưới
    const isMain = (b) => b.f.shape === 'flat' && !b.nearRamp &&(b.prefix === 'Rundstahlbew' || !b.prefix);
    const sideOf = {};
    const layerSrc = { unten: [], oben: [] };
    for (const [sid, kind] of Object.entries(files)) {
        const main = bars.filter(b => b.sourceId === sid && isMain(b));
        // Đoạn ngang dài của thép chính bẻ theo bậc cũng là thanh của lớp
        bars.filter(b => b.sourceId === sid && b.mainLeg).forEach(b => main.push({ key: `${b.key}#leg`, f: { center: [b.mainLeg.cx, b.mainLeg.cy, b.mainLeg.z], r: b.mainLeg.r, len: b.mainLeg.len }, dir: dirOf(b.mainLeg.angle, frame) }));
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

    // Tên cây bẻ (L/C) từ lớp của đoạn bẻ dưới (lb) và trên (lt)
    const bentOut = (b, lb, lt) => {
        const f = b.f, prefix = b.bentPrefix, hit = [lb, lt].filter(Boolean);
        b.legLay = { bot: lb, top: lt };
        if (!hit.length) { b.out = unknown('keine Lage in Toleranz'); return; }
        const dir = dirOf((lb ? f.bot : f.top).angle, frame);
        if (f.shape === 'C' && hit.length === 2) {
            const [lo, hi] = lb.z <= lt.z ? [lb, lt] : [lt, lb];
            b.out = { name: `${prefix}.${lo.side} ${lo.n}.Lage-${hi.side} ${hi.n}.Lage${fmtDir(dir)}` };
        } else {
            b.out = { name: `${prefix}.${hit[0].side} ${hit[0].n}.Lage${fmtDir(dir)}` };
            if (rampBent.includes(b) && dir === b.rdir) b.lay = { side: hit[0].side, n: hit[0].n, hook: true };
        }
    };

    // 2. Từng thanh
    for (const b of bars) {
        const kind = files[b.sourceId];
        if (KEEP.includes(b.prefix)) { b.out = { name: b.name }; continue; }
        if (b.prefix === 'Anschlussbewehrung' || (kind === 'anschluss' && !HAND.includes(b.prefix))) {
            // Thanh ngang / đoạn bẻ ngang của thép chờ nằm trong một lớp cùng phương: ghi lớp (A6 Pos 1601-1604, 1606
            // ở lớp oben 2/6/10/14 Y). Thanh đứng, thanh không trùng lớp nào giữ "Anschlussbewehrung".
            const f = b.f, g = f.shape === 'flat' && b.dir ? { z: f.center[2], r: f.r, dir: b.dir }
                : ['L', 'C'].includes(f.shape) && (f.bot || f.top) ? { z: (f.bot || f.top).z, r: (f.bot || f.top).r, dir: dirOf((f.bot || f.top).angle, frame) } : null;
            const l = g && g.dir && near(layers.filter(x => x.dir === g.dir), g.z, x => g.r + x.r + LEG_TOL);
            b.out = { name: l ? `Anschlussbewehrung.${l.side} ${l.n}.Lage${fmtDir(g.dir)}` : 'Anschlussbewehrung' };
            continue;
        }
        if (HAND.includes(b.prefix)) { b.out = { name: b.prefix }; continue; }
        const f = b.f;
        if (b.prefix === 'Abstandshalter') { b.out = unknown('keine Lage in Toleranz'); b.abs = true; continue; } // tính sau khi M.-E. có lớp
        if (f.shape === 'flat') {
            if (b.ramp) { b.out = unknown('Bereich mit Höhensprung'); b.pending = true; continue; }
            if (!b.dir) {
                // Thanh ngang chưa đặt tên, phương không theo X/Y, rải đứng theo Z ở mép bản mặt trên (A3 Pos 1219, 1233)
                const side = sideOf[b.key] || kind;
                const undefinedName = !b.prefix || b.prefix === 'Rundstahlbew'; // gồm cả tên thép chính sẵn có (A5 Pos 1315) và chạy lại
                b.out = undefinedName && side === 'oben' ? { name: 'Rundstahlbew.oberste' } : unknown('Richtung unklar');
                continue;
            }
            const pool = sideOf[b.key] ? layers.filter(l => l.side === sideOf[b.key]) : layers;
            let l = near(pool, f.center[2], x => x.dir === b.dir ? Math.max(TOL, x.r + f.r - 0.001) : TOL);
            if (!l) {
                // Nằm giữa hai lớp vuông góc n-1 và n+1 (lớp gần nhất phía trên và phía dưới khác phương) thì là lớp n
                const cross = pool.filter(x => x.dir !== b.dir);
                const up = cross.filter(x => x.z > f.center[2]).sort((p, q) => p.z - q.z)[0];
                const down = cross.filter(x => x.z < f.center[2]).sort((p, q) => q.z - p.z)[0];
                if (up && down && up.side === down.side && Math.abs(up.n - down.n) === 2) l = { side: up.side, n: (up.n + down.n) / 2, dir: b.dir };
                // Tì sát một lớp vuông góc n (mặt thanh chạm nhau): phía trong là lớp n+1, phía ngoài là lớp n-1.
                // Gặp ở vùng bậc: lớp 32 vùng dày nằm ngay dưới lớp 31, còn lớp 32 vùng mỏng nằm thấp hơn nhiều.
                if (!l) {
                    let best = null;
                    for (const x of cross) {
                        const d = Math.abs(Math.abs(x.z - f.center[2]) - (x.r + f.r));
                        if (d <= TOL && (!best || d < best.d)) best = { x, d };
                    }
                    if (best) {
                        const { x } = best, inner = x.side === 'oben' ? f.center[2] < x.z : f.center[2] > x.z;
                        const n = inner ? x.n + 1 : x.n - 1;
                        if (n >= 0) l = { side: x.side, n, dir: b.dir };
                    }
                }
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
            b.lay = l;
            continue;
        }
        if (f.shape === 'incl') { b.out = unknown('Bereich mit Höhensprung'); b.pending = rampIncl.includes(b); continue; }
        // Thẳng đứng không đoạn bẻ = nối coupler với thanh khác: chỉ ghi tiền tố loại.
        // Thép chính đứng thẳng ở file lớp trên/dưới là đoạn nối của cây rand: "Randstahlbew.<mặt>", mặt chốt ở bước 4b
        if (f.shape === 'straight') {
            if (['unten', 'oben', 'both'].includes(kind) && (!b.prefix || ['Rundstahlbew', 'Randstahlbew'].includes(b.prefix))) { b.randStraight = true; b.out = { name: `Randstahlbew.${kind === 'both' ? (f.center[2] > splitZ(layerSrc.unten.concat(layerSrc.oben)) ? 'oben' : 'unten') : kind}` }; continue; }
            b.out = b.prefix ? { name: b.prefix } : unknown('Typ unbekannt');
            continue;
        }
        // Thanh bẻ tên trống móc vào lớp: như thanh phẳng tên trống, coi là thép chính
        // Cây L/C thép chính thân đứng ở file lớp trên/dưới móc vào lớp là thép rand (A4 Pos 1006, 1230): "Randstahlbew"
        const randHook = ['unten', 'oben', 'both'].includes(kind) && (!b.prefix || ['Rundstahlbew', 'Randstahlbew'].includes(b.prefix))
            && ['L', 'C'].includes(f.shape) && !b.mainLeg && !rampBent.includes(b) && (f.bodySlope == null || f.bodySlope > 60);
        const prefix = randHook ? 'Randstahlbew' : b.prefix || 'Rundstahlbew';
        // Ưu tiên lớp cùng phương với đoạn bẻ (đoạn bẻ thường nằm dọc lớp nó móc), không có thì lấy lớp gần nhất
        const legLayer = (g) => {
            if (!g) return null;
            const reach = l => g.r + l.r + LEG_TOL;
            return near(layers.filter(l => l.dir === dirOf(g.angle, frame)), g.z, reach) || near(layers, g.z, reach);
        };
        if (b.mainLeg) {
            // Thép chính bẻ theo bậc: một lớp, theo đoạn ngang dài
            const l = legLayer(b.mainLeg);
            if (!l) { b.out = unknown('keine Lage in Toleranz'); continue; }
            b.out = { name: `${prefix}.${l.side} ${l.n}.Lage${fmtDir(dirOf(b.mainLeg.angle, frame))}` };
            b.lay = { side: l.side, n: l.n, hook: true };
            continue;
        }
        // Cây rand móc vào lớp có cùng đường kính với lớp đó là đoạn bẻ của chính thép lớp (A3 Pos 1219: Ø14 móc lớp 0 Ø14)
        const hook = legLayer(f.bot) || legLayer(f.top);
        b.bentPrefix = randHook && hook && hook.d && b.d && Math.abs(hook.d - b.d) < 0.001 ? 'Rundstahlbew' : prefix;
        // Đoạn bẻ nằm ở vùng bậc: Z toàn bản không đáng tin, tính lại theo thanh tì vào nó ở bước 2f
        b.legRamp = ramp.size > 0 && [f.bot, f.top].some(g => g && onRamp({ f: { center: [g.cx, g.cy, g.z] } }));
        bentOut(b, legLayer(f.bot), legLayer(f.top));
    }

    // Con kê: mỗi đầu lấy lớp kế tiếp vào phía trong của lớp nó tì (tính cả M.-E.): M.-E. dưới lớp 11, trên lớp 35
    // -> Abstandshalter.unten 12.Lage-oben 36.Lage. 3D đã trừ chiều dài theo hệ số gân nên đầu con kê không chạm hẳn.
    const rests = layers.concat(bars.filter(b => b.prefix === 'Montageeisen' && b.lay && b.lay.n != null).map(b => ({ ...b.lay, z: b.f.center[2] })));
    bars.filter(b => b.abs).forEach(b => {
        const up = rests.filter(l => l.z > b.f.zmax).sort((p, q) => p.z - q.z)[0], down = rests.filter(l => l.z < b.f.zmin).sort((p, q) => q.z - p.z)[0];
        if (!up || !down) return;
        // Phía trong lớp mặt dưới là phía trên nó, phía trong lớp mặt trên là phía dưới nó
        const a = down.n + (down.side === 'unten' ? 1 : -1), c = up.n + (up.side === 'oben' ? 1 : -1);
        b.out = { name: `Abstandshalter.${down.side} ${a}.Lage-${up.side} ${c}.Lage` };
    });

    // Đoạn dốc ảo mang lớp của cây gốc, làm mốc cho vùng bậc
    slopeSegs.forEach(s => { s.lay = s.seg.lay; });

    // 2b. Vùng bậc: lan số lớp qua điểm tiếp xúc. Hai thanh vuông góc chạm nhau lệch đúng 1 lớp, thanh nằm phía trong
    // (dưới với mặt trên, trên với mặt dưới) mang số lớn hơn. Lớp đếm theo pháp tuyến mặt dốc nên Z một mình không đủ.
    const pending = bars.filter(b => b.pending && b.rdir);
    for (let pass = 0, changed = true; changed && pass < 60; pass++) {
        changed = false;
        for (const b of pending) {
            if (b.lay) continue;
            const votes = new Map();
            for (const { o, below, gap } of contacts(b)) {
                if (!o.lay) continue;
                const inner = o.lay.side === 'oben' ? below : !below;
                const n = o.lay.n + (inner ? 1 : -1);
                if (n < 0 || (n % 2 === 0) !== (b.rdir === 'Y')) continue;
                const k = `${o.lay.side}|${n}`;
                // Thanh phẳng lớp thường (không nằm trên mặt dốc) tì trực tiếp là bằng chứng mạnh hơn trục PCA của cây bẻ (C3)
                votes.set(k, (votes.get(k) || 0) + (o.f.shape === 'flat' && !o.ramp ? 3 : 1) * (gap <= LEG_TOL ? 1 : 0.5));
            }
            const top = [...votes.entries()].sort((p, q) => q[1] - p[1])[0];
            if (!top) continue;
            const [side, n] = top[0].split('|');
            b.lay = { side, n: +n };
            const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
            b.out = { name: `${prefix}.${side} ${n}.Lage${fmtDir(b.rdir)}` };
            changed = true;
        }
    }

    // 2c. Mỗi mặt dốc: thanh xếp thành một chồng đều theo pháp tuyến mặt dốc. Đánh số liên tiếp dọc pháp tuyến
    // (chẵn Y, lẻ X) rồi dời cả chồng theo đa số phiếu tiếp xúc ở 2b, để cả chồng nhất quán thay vì từng thanh lẻ.
    const groups = new Map();
    rampIncl.forEach(b => {
        const a = b.f.axis, hl = Math.hypot(a[0], a[1]) || 1, h = [-a[1] / hl, a[0] / hl, 0];
        let nv = [a[1] * h[2] - a[2] * h[1], a[2] * h[0] - a[0] * h[2], a[0] * h[1] - a[1] * h[0]];
        const nl = Math.hypot(...nv) * (nv[2] < 0 ? -1 : 1);
        nv = nv.map(v => v / nl);
        const k = `${Math.round(Math.atan2(nv[1], nv[0]) * 36 / Math.PI)}|${Math.round(Math.acos(nv[2]) * 90 / Math.PI)}`;
        if (!groups.has(k)) groups.set(k, { n: nv, members: new Set() });
        b.rampGroup = groups.get(k);
        b.rampGroup.members.add(b);
    });
    bars.filter(b => b.ramp).forEach(b => {
        const c = contacts(b).find(x => x.gap <= LEG_TOL && x.o.rampGroup);
        if (c) { b.rampGroup = c.o.rampGroup; b.rampGroup.members.add(b); }
    });
    for (const g of groups.values()) {
        const list = [...g.members].filter(b => b.rdir);
        const voted = list.filter(b => b.lay);
        if (!voted.length) continue;
        const side = voted.filter(b => b.lay.side === 'oben').length * 2 >= voted.length ? 'oben' : 'unten';
        const sOf = b => g.n[0] * b.f.center[0] + g.n[1] * b.f.center[1] + g.n[2] * b.f.center[2];
        const stack = buildLayers(list, side, sOf, 'rdir');
        const relOf = (b) => {
            const z = sOf(b);
            let best = null;
            for (const l of stack) {
                if (l.dir !== b.rdir) continue;
                const d = Math.min(...l.zs.map(v => Math.abs(v - z)));
                if (d <= Math.max(TOL, l.r + b.f.r) && (!best || d < best.d)) best = { l, d };
            }
            return best ? best.l.n : null;
        };
        const offsets = new Map();
        voted.forEach(b => { const r = relOf(b); if (r !== null && b.lay.side === side) offsets.set(b.lay.n - r, (offsets.get(b.lay.n - r) || 0) + 1); });
        const top = [...offsets.entries()].sort((p, q) => q[1] - p[1])[0];
        if (!top || top[0] % 2) continue;
        list.forEach(b => {
            const r = relOf(b);
            if (r === null || !b.pending) return;
            const n = r + top[0];
            if (n < 0) return;
            b.lay = { side, n };
            const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
            b.out = { name: `${prefix}.${side} ${n}.Lage${fmtDir(b.rdir)}` };
        });
    }

    // 2d. Cây thép nối nhau (cùng phương, đầu chạm đầu ở chỗ bẻ, hoặc nối chồng) là một cây nên cùng một lớp.
    // Đoạn xiên nằm trong chuỗi có đoạn phẳng đã biết lớp thì lấy lớp đó (ưu tiên hơn số theo chồng pháp tuyến ở 2c).
    const parent = new Map();
    const root = (b) => { while (parent.get(b) !== b) { parent.set(b, parent.get(parent.get(b))); b = parent.get(b); } return b; };
    const chain = near3.filter(b => b.rdir);
    chain.forEach(b => parent.set(b, b));
    // Nối tiếp = hai đoạn của cùng một đường tim bẻ gãy: đầu đường tim trùng nhau (không dùng nối chồng, vì ở mặt dốc
    // các lớp cùng phương xếp chồng sát nhau và dễ bị gộp nhầm)
    const linked = (a, o) => {
        for (const e of a.f.ends.slice(0, 2)) for (const g of o.f.ends.slice(0, 2)) {
            if (Math.hypot(e[0] - g[0], e[1] - g[1], e[2] - g[2]) <= JOIN_TOL) return true;
        }
        return false;
    };
    chain.forEach(b => {
        const seen = new Set([b]);
        cells(b).forEach(k => {
            const [x, y, z] = k.split(',').map(Number);
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let m = -1; m <= 1; m++) {
                for (const o of cgrid.get(`${x + i},${y + j},${z + m}`) || []) {
                    if (seen.has(o)) continue;
                    seen.add(o);
                    if (o.rdir === b.rdir && parent.has(o) && root(o) !== root(b) && linked(b, o)) parent.set(root(b), root(o));
                }
            }
        });
    });
    // Các thanh cùng một thực thể (một bộ rải) chung một lớp. Không gộp theo Pos: cùng Pos có thể ở hai chuỗi khác lớp
    // (C-West: Pos 1221 bộ trên nối 1222 lớp 18, bộ dưới nối 1226 lớp 22)
    const firstOfElem = new Map();
    chain.forEach(b => {
        const k = `${b.sourceId}:${b.expressID}`;
        if (!firstOfElem.has(k)) firstOfElem.set(k, b);
        else if (root(b) !== root(firstOfElem.get(k))) parent.set(root(b), root(firstOfElem.get(k)));
    });
    const comps = new Map();
    chain.forEach(b => { const r = root(b); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(b); });
    comps.forEach(members => {
        const votes = new Map();
        // Đầu chuỗi móc vào lớp (cây bẻ) quyết định trước, đoạn phẳng nối tiếp chỉ là phiếu phụ
        members.filter(b => b.lay && !b.pending).forEach(b => { const k = `${b.lay.side}|${b.lay.n}`; votes.set(k, (votes.get(k) || 0) + (b.lay.hook ? 1000 : 1)); });
        const top = [...votes.entries()].sort((p, q) => q[1] - p[1])[0];
        if (!top) return;
        const [side, n] = top[0].split('|');
        members.filter(b => b.pending && (+n % 2 === 0) === (b.rdir === 'Y')).forEach(b => {
            b.lay = { side, n: +n };
            const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
            b.out = { name: `${prefix}.${side} ${n}.Lage${fmtDir(b.rdir)}` };
        });
    });

    // 2e. Thanh phương X trên mặt dốc: đặt lại theo các lớp Y đã chốt ở 2d. Thanh X tì lên thanh Y lớp n từ phía trong
    // là lớp n+1, từ phía ngoài là lớp n-1; nằm giữa Y n-1 và Y n+1 thì cả hai phía cùng cho ra n.
    for (const b of pending) {
        if (b.rdir !== 'X') continue;
        const votes = new Map();
        for (const { o, below, gap } of contacts(b)) {
            if (o.rdir !== 'Y' || !o.lay) continue;
            const inner = o.lay.side === 'oben' ? below : !below;
            const n = o.lay.n + (inner ? 1 : -1);
            if (n < 0 || n % 2 !== 1) continue;
            const k = `${o.lay.side}|${n}`;
            votes.set(k, (votes.get(k) || 0) + (o.f.shape === 'flat' && !o.ramp ? 3 : 1) * (gap <= LEG_TOL ? 2 : 1));
        }
        const top = [...votes.entries()].sort((p, q) => q[1] - p[1])[0];
        if (!top) continue;
        const [side, n] = top[0].split('|');
        b.lay = { side, n: +n };
        const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
        b.out = { name: `${prefix}.${side} ${n}.Lage${fmtDir('X')}` };
    }

    // 2f. Đoạn bẻ của cây L/C ở vùng bậc (hoặc không khớp lớp nào theo Z): lớp lấy theo thanh vuông góc tì vào đoạn bẻ,
    // như thanh X trên mặt dốc (tì lớp n từ phía trong = n+1, từ phía ngoài = n-1)
    // Xét theo thực thể: một thanh cần tính lại thì cả bộ rải tính lại, để các thanh cùng thực thể ra cùng tên
    const fixElem = new Set(bars.filter(b => b.bentPrefix && !b.mainLeg && (b.legRamp || b.out.reason)).map(b => `${b.sourceId}:${b.expressID}`));
    const legFix = bars.filter(b => b.bentPrefix && !b.mainLeg && fixElem.has(`${b.sourceId}:${b.expressID}`));
    if (legFix.length) {
        const LC = 0.5, lgrid = new Map();
        bars.concat(slopeSegs).forEach(o => {
            if (!o.lay || o.lay.n == null || !['flat', 'incl'].includes(o.f.shape)) return;
            const [p, q] = o.f.ends, steps = Math.max(1, Math.ceil(o.f.len / LC)), ks = new Set();
            for (let i = 0; i <= steps; i++) ks.add(`${Math.floor((p[0] + (q[0] - p[0]) * i / steps) / LC)},${Math.floor((p[1] + (q[1] - p[1]) * i / steps) / LC)}`);
            ks.forEach(k => { if (!lgrid.has(k)) lgrid.set(k, []); lgrid.get(k).push(o); });
        });
        const legByContact = (b, g, top) => {
            if (!g) return null;
            const rb = b.d ? b.d / 2 : g.r, z = top ? b.f.zmax - rb : b.f.zmin + rb;
            const p = [g.p0[0], g.p0[1], z], q = [g.p1[0], g.p1[1], z], dir = dirOf(g.angle, frame);
            if (!dir) return null;
            const votes = new Map(), seen = new Set();
            for (const e of [p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]]) {
                const cx = Math.floor(e[0] / LC), cy = Math.floor(e[1] / LC);
                for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of lgrid.get(`${cx + i},${cy + j}`) || []) {
                    if (seen.has(o) || (o.rdir || o.dir) === dir) continue;
                    seen.add(o);
                    const c = segmentClosest(p, q, o.f.ends[0], o.f.ends[1]), gap = c.d - rb - (o.d ? o.d / 2 : o.f.r);
                    if (gap < -LEG_TOL || gap > RAMP_GAP) continue;
                    const below = c.pa[2] < c.pb[2], inner = o.lay.side === 'oben' ? below : !below;
                    const n = o.lay.n + (inner ? 1 : -1);
                    if (n < 0 || (n % 2 === 0) !== (dir === 'Y')) continue;
                    const k = `${o.lay.side}|${n}`;
                    votes.set(k, (votes.get(k) || 0) + (gap <= LEG_TOL ? 2 : 1));
                }
            }
            const best = [...votes.entries()].sort((x, y) => y[1] - x[1])[0];
            if (!best) return null;
            const [side, n] = best[0].split('|');
            return { side, n: +n, z };
        };
        legFix.forEach(b => {
            const cb = legByContact(b, b.f.bot, false), ct = legByContact(b, b.f.top, true);
            if (!cb && !ct) return;
            const byZ = (g) => g && (near(layers.filter(l => l.dir === dirOf(g.angle, frame)), g.z, l => g.r + l.r + LEG_TOL) || near(layers, g.z, l => g.r + l.r + LEG_TOL));
            bentOut(b, cb || byZ(b.f.bot), ct || byZ(b.f.top));
        });
    }

    // 2g. Vùng bậc: thanh phẳng không tì thanh vuông góc nào nhưng nằm dọc, sát đoạn móc cùng phương của cây bẻ
    // (C2 Pos 1304: thanh Ø12 trong góc móc cây Schub) thì cùng lớp với đoạn móc đó
    const hooks = [], HC = 0.5, hgrid = new Map();
    bars.forEach(b => {
        if (!b.legLay) return;
        const rb = b.d ? b.d / 2 : b.f.r;
        [[b.f.bot, false, b.legLay.bot], [b.f.top, true, b.legLay.top]].forEach(([g, top, l]) => {
            if (!g || !l || l.n == null) return;
            const z = top ? b.f.zmax - rb : b.f.zmin + rb, h = { p: [g.p0[0], g.p0[1], z], q: [g.p1[0], g.p1[1], z], dir: dirOf(g.angle, frame), l, r: rb };
            [h.p, h.q].forEach(e => { const k = `${Math.floor(e[0] / HC)},${Math.floor(e[1] / HC)}`; if (!hgrid.has(k)) hgrid.set(k, new Set()); hgrid.get(k).add(h); });
        });
    });
    bars.filter(b => b.f.shape === 'flat' && b.nearRamp && !b.ramp && b.dir && !HAND.includes(b.prefix) && !KEEP.includes(b.prefix)).forEach(b => {
        const votes = new Map(), seen = new Set();
        for (const e of b.f.ends) {
            const cx = Math.floor(e[0] / HC), cy = Math.floor(e[1] / HC);
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of hgrid.get(`${cx + i},${cy + j}`) || []) {
                if (seen.has(h) || h.dir !== b.dir) continue;
                seen.add(h);
                const c = segmentClosest(b.f.ends[0], b.f.ends[1], h.p, h.q);
                if (c.d > b.f.r + h.r + 0.03 || Math.abs(c.pa[2] - c.pb[2]) > 0.02) continue;
                const k = `${h.l.side}|${h.l.n}`;
                votes.set(k, (votes.get(k) || 0) + 1);
            }
        }
        const top = [...votes.entries()].sort((x, y) => y[1] - x[1])[0];
        if (!top) return;
        const [side, n] = top[0].split('|');
        if ((+n % 2 === 0) !== (b.dir === 'Y')) return;
        b.lay = { side, n: +n };
        const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
        b.out = { name: `${prefix}.${side} ${n}.Lage${fmtDir(b.dir)}` };
    });

    // 2h. Vùng bậc: thanh phẳng thẳng hàng (cùng đường tim, nối đuôi trong 1 m) với thanh mặt dốc đã có lớp theo tiếp xúc
    // thì cùng lớp. C2: chỗ giáp vùng xiên và vùng thẳng, thanh X ngắn không tì đoạn dốc nào vẫn nằm trên đường của lớp 11/13.
    const rad = frame * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const lineOf = (b) => { // [vị trí vuông góc trục, dọc trục từ, dọc trục tới] trong hệ bản
        const along = (p) => b.dir === 'X' ? p[0] * cs + p[1] * sn : -p[0] * sn + p[1] * cs;
        const perp = (p) => b.dir === 'X' ? -p[0] * sn + p[1] * cs : p[0] * cs + p[1] * sn;
        const a = along(b.f.ends[0]), c = along(b.f.ends[1]);
        return [perp(b.f.center), Math.min(a, c), Math.max(a, c)];
    };
    const LCELL = 0.02, lineGrid = new Map();
    const addLine = (b) => {
        b.line = lineOf(b);
        const k = `${b.dir}|${Math.round(b.line[0] / LCELL)}|${Math.round(b.f.center[2] / LCELL)}`;
        if (!lineGrid.has(k)) lineGrid.set(k, []);
        lineGrid.get(k).push(b);
    };
    bars.filter(b => b.f.shape === 'flat' && b.ramp && b.lay && b.lay.n != null && b.dir).forEach(addLine);
    // Lan nhiều lượt: thanh vừa nhận lớp làm mốc cho thanh thẳng hàng kế tiếp
    let todo = bars.filter(b => b.f.shape === 'flat' && b.nearRamp && !b.ramp && b.dir && !HAND.includes(b.prefix) && !KEEP.includes(b.prefix));
    for (let pass = 0; pass < 20 && todo.length; pass++) {
        const done = [];
        todo.forEach(b => {
            const [pv, a0, a1] = lineOf(b), kv = Math.round(pv / LCELL), kz = Math.round(b.f.center[2] / LCELL);
            let best = null;
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of lineGrid.get(`${b.dir}|${kv + i}|${kz + j}`) || []) {
                if (Math.abs(o.line[0] - pv) > 0.01 || Math.abs(o.f.center[2] - b.f.center[2]) > 0.01) continue;
                const gap = Math.max(0, o.line[1] - a1, a0 - o.line[2]);
                if (gap <= 1 && (!best || gap < best.gap)) best = { gap, o };
            }
            if (!best) return;
            const { side, n } = best.o.lay;
            b.lay = { side, n };
            const prefix = ['Montageeisen', 'Schub'].includes(b.prefix) ? b.prefix : 'Rundstahlbew';
            b.out = { name: `${prefix}.${side} ${n}.Lage${fmtDir(b.dir)}` };
            done.push(b);
        });
        if (!done.length) break;
        done.forEach(addLine);
        const doneSet = new Set(done);
        todo = todo.filter(b => !doneSet.has(b));
    }

    // 3. Đồng bộ tên gán tay: học chữ ký hình học từ đối tượng đã mang tên riêng
    const sig = (b) => `${b.f.shape}|${Math.round(b.f.r * 2000)}|${Math.round(b.f.len / 0.05)}|${Math.round(b.f.dz / 0.05)}`;
    const learned = new Map();
    bars.filter(b => HAND.includes(b.prefix)).forEach(b => {
        const k = sig(b);
        // Học theo tên chuẩn (tiền tố), không theo tên gốc: thanh nhận loại bằng hình học có thể mang tên gốc trống
        learned.set(k, learned.has(k) && learned.get(k) !== b.prefix ? null : b.prefix);
    });
    bars.forEach(b => {
        if (!b.out.reason && !isDefaultName(b.name)) return;
        // Thanh đã nhận lớp theo hình học thì giữ: chữ ký trùng thép chờ có tên không có nghĩa là cùng loại
        if (/\d+\.Lage/.test(b.out.name || '')) return;
        const name = learned.get(sig(b));
        if (name) b.out = { name };
    });

    // 4. Proxy nhận Name của thanh chủ (đầu mút gần nhất); lưới băm theo đầu mút
    const CELL = 0.25, grid = new Map();
    const cellKey = (p) => `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)},${Math.floor(p[2] / CELL)}`;
    // Đầu mút gồm cả hai mút đoạn bẻ ngang: coupler (MBT, TTS) nối vào mút đoạn móc của cây L/C
    bars.forEach(b => {
        const pts = [...b.f.ends];
        [b.f.bot, b.f.top].forEach(g => { if (g) pts.push([g.p0[0], g.p0[1], g.z], [g.p1[0], g.p1[1], g.z]); });
        pts.forEach(p => { const k = cellKey(p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ p, b }); });
    });
    // Thép hình U/C (cây kê giữa hai lớp) nhận theo tên Allplan: "U Profile", dạng cũ "C60", "C65", "C100" (số là chiều cao mm),
    // hoặc theo hình học khi Allplan đặt tên thép (C-West BW03 #308447 "Rundstahlbew..."): proxy dài nằm ngang, cao 30-120 mm
    const isU = (x) => x.kind === 'proxy' && (/^(U[\s-]?Profil|C\d{2,3}\*?$)/i.test(String(x.name).trim())
        || (x.f && x.f.len > 0.3 && Math.abs(x.f.axis[2]) < 0.2 && x.f.dz >= 0.03 && x.f.dz <= 0.12));
    const uParts = new Map();
    all.filter(isU).forEach(x => { const k = `${x.sourceId}:${x.expressID}`; if (!uParts.has(k)) uParts.set(k, []); uParts.get(k).push(x); });
    // Lưới mặt bằng của thanh đã có lớp, để tìm thanh tì lên mặt trên / mặt dưới của thép U
    const LG = 0.5, layGrid = new Map();
    bars.concat(slopeSegs).forEach(b => {
        // oberste Lage giữ tên riêng, không có số lớp, nhưng vẫn là lớp ngoài cùng U có thể kê vào
        if (b.prefix === 'oberste Lage' && !b.lay) b.lay = { oberste: true };
        if (!b.lay) return;
        // Chỉ dùng đoạn thẳng thật: trục PCA của cây bẻ (L/C) là đường xấp xỉ chéo qua cả đoạn ngang lẫn thân.
        // Cây bẻ có lớp: tách đoạn ngang dài nhất và thân (từ cuối đoạn ngang tới tâm đầu kia), mỗi đoạn là một thanh.
        let parts = [b];
        if (!['flat', 'incl'].includes(b.f.shape)) {
            const leg = [b.f.top, b.f.bot].filter(Boolean).sort((x, y) => y.len - x.len)[0];
            if (!leg) return;
            const r = b.d ? b.d / 2 : leg.r, z = leg === b.f.top ? b.f.zmax - r : b.f.zmin + r, a = leg.angle * Math.PI / 180;
            const p0 = [leg.p0[0], leg.p0[1], z], p1 = [leg.p1[0], leg.p1[1], z];
            parts = [{ ...b, f: { ...b.f, shape: 'flat', ends: [p0, p1], len: leg.len, axis: [Math.cos(a), Math.sin(a), 0], r } }];
            const other = leg === b.f.top ? b.f.bb : b.f.tb;
            if (other) {
                const h = (p) => Math.hypot(p[0] - other.cx, p[1] - other.cy), e = h(p0) < h(p1) ? p0 : p1, q = [other.cx, other.cy, other.z];
                const dv = q.map((v, i) => v - e[i]), len = Math.hypot(...dv);
                if (len > 0.05) parts.push({ ...b, f: { ...b.f, shape: 'incl', ends: [e, q], len, axis: dv.map(v => v / len), r } });
            }
        }
        parts.forEach(b => {
            const [p, q] = b.f.ends, steps = Math.max(1, Math.ceil(b.f.len / LG)), ks = new Set();
            for (let i = 0; i <= steps; i++) ks.add(`${Math.floor((p[0] + (q[0] - p[0]) * i / steps) / LG)},${Math.floor((p[1] + (q[1] - p[1]) * i / steps) / LG)}`);
            ks.forEach(k => { if (!layGrid.has(k)) layGrid.set(k, []); layGrid.get(k).push(b); });
        });
    });
    // Thanh vuông góc tì vào mặt (trên: side = 1, dưới: -1) của thép U, cách đường tim U một khoảng half theo phương đứng
    const restOn = (main, half, side) => {
        const [p, q] = main.f.ends, seen = new Set();
        let best = null;
        for (let i = 0; i <= 4; i++) {
            const cx = Math.floor((p[0] + (q[0] - p[0]) * i / 4) / LG), cy = Math.floor((p[1] + (q[1] - p[1]) * i / 4) / LG);
            for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const o of layGrid.get(`${cx + a},${cy + c}`) || []) {
                if (seen.has(o)) continue;
                seen.add(o);
                const a = main.f.axis, b = o.f.axis;
                if (Math.abs(a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]) || 1) > 0.5) continue; // chỉ thanh vuông góc U
                const r = segmentClosest(p, q, o.f.ends[0], o.f.ends[1]), dz = (r.pb[2] - r.pa[2]) * side;
                if (dz <= 0 || dz < 0.7 * r.d) continue;
                const miss = Math.abs(dz - half - o.f.r);
                if (miss <= 0.03 && (!best || miss < best.miss)) best = { miss, l: o.lay }; // U* có thép lá +5 mm
            }
        }
        return best && best.l;
    };
    const uName = new Map();
    uParts.forEach((parts, k) => {
        // U kê giữa hai lớp: đỉnh U chạm lớp trên kế, đáy chạm lớp dưới kế (U* có thép lá +5 mm là một phần của thực thể).
        // Ưu tiên thanh thật sự tì vào U (đúng cả ở mặt dốc), không có mới lấy lớp kế theo cao độ Z.
        const zmin = Math.min(...parts.map(p => p.f.zmin)), zmax = Math.max(...parts.map(p => p.f.zmax));
        const main = parts.reduce((p, q) => q.f.len > p.f.len ? q : p);
        let up = restOn(main, zmax - main.f.center[2], 1), down = restOn(main, main.f.center[2] - zmin, -1);
        // Kê dưới oberste Lage: lớp trên là lớp cùng phương kế tiếp phía ngoài của lớp dưới
        if (up && up.oberste) up = down && down.side === 'oben' && down.n >= 2 ? { side: 'oben', n: down.n - 2 } : null;
        if (down && down.oberste) down = null;
        // Đầu nào không có thanh tì thì lấy lớp kế theo Z, chỉ xét lớp vuông góc với U (U phương X kê giữa hai lớp Y)
        const udir = dirOf(main.f.angle, frame), perp = layers.filter(l => !udir || l.dir !== udir);
        const zUp = () => perp.filter(l => l.z > zmax).sort((p, q) => p.z - q.z)[0], zDown = () => perp.filter(l => l.z < zmin).sort((p, q) => q.z - p.z)[0];
        // Ở vùng bậc Z không có nghĩa: một đầu có thanh tì thì đầu kia là lớp vuông góc liền kề (phía ngoài số nhỏ hơn)
        if (ramp.size && onRamp(main) && !up !== !down) {
            if (up && !up.oberste) down = { side: up.side, n: up.n + (up.side === 'oben' ? 2 : -2) };
            else if (down) up = { side: down.side, n: down.n + (down.side === 'oben' ? -2 : 2) };
        }
        if (!up) up = zUp();
        if (!down) down = zDown();
        if (up && down && up.side === down.side && Math.abs(up.n - down.n) < 2) { up = zUp(); down = zDown(); }
        // Mặt trên không còn lớp đánh số phía trên: U kê dưới lớp ngoài cùng (oberste Lage, lớp 0)
        if (!up && down && down.side === 'oben' && down.n >= 2) up = { side: 'oben', n: down.n - 2 };
        const dir = dirOf(main.f.angle, frame);
        // Ghi mặt (oben/unten) để phân biệt thép U của bản trên và bản dưới: "zwischen Lagen 12.-14.oben Lage - X-Richtung"
        const [lo, hi] = up && down ? (up.n <= down.n ? [up, down] : [down, up]) : [];
        const lage = lo && (lo.side === hi.side ? `${lo.n}.-${hi.n}.${lo.side} Lage` : `${lo.n}.${lo.side}-${hi.n}.${hi.side} Lage`);
        uName.set(k, lo ? { name: `zwischen Lagen ${lage}${fmtDir(dir)}` } : unknown('keine Lage in Toleranz'));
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

    // 4b. Đoạn đứng thẳng của cây rand lấy mặt (oben/unten) của cây rand có móc mà nó nối đầu (qua coupler, ≤ 0,25 m)
    bars.filter(b => b.randStraight).forEach(b => {
        let best = null;
        for (const e of b.f.ends.slice(0, 2)) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
            for (const g of grid.get(`${Math.floor(e[0] / CELL) + i},${Math.floor(e[1] / CELL) + j},${Math.floor(e[2] / CELL) + k}`) || []) {
                const m = /^(Rand|Rund)stahlbew\.(oben|unten) \d/.exec(g.b.out.name || '');
                if (!m || g.b.sourceId !== b.sourceId) continue;
                const d = Math.hypot(g.p[0] - e[0], g.p[1] - e[1], g.p[2] - e[2]);
                if (d <= 0.25 && (!best || d < best.d)) best = { d, rand: m[1] === 'Rand', side: m[2] };
            }
        }
        // Nối vào cây rand: "Randstahlbew.<mặt>"; nối vào đoạn bẻ của thép lớp: chỉ tiền tố "Rundstahlbew" như thanh đứng nối coupler
        if (best) b.out = { name: best.rand ? `Randstahlbew.${best.side}` : 'Rundstahlbew' };
    });
    // 4c. Thép chờ đứng thẳng không có đầu nối (coupler/muffen) là thanh hàn vào thép hiện hữu. Xét theo thực thể:
    // mọi thanh đứng thẳng và không thanh nào có đầu nối (C3: một bộ thép chờ có thanh có muffen, thanh không)
    const coupled = new Set(all.filter(x => x.host).map(x => x.host));
    const anschElem = new Map();
    bars.filter(b => b.out.name === 'Anschlussbewehrung').forEach(b => {
        const k = `${b.sourceId}:${b.expressID}`;
        if (!anschElem.has(k)) anschElem.set(k, []);
        anschElem.get(k).push(b);
    });
    anschElem.forEach(list => {
        if (list.every(b => b.f.shape === 'straight' && !coupled.has(b))) list.forEach(b => { b.out = { name: 'angeschweißt' }; });
    });

    // 5. Gộp theo thực thể: mọi thanh của thực thể phải cùng kết quả
    const elements = new Map();
    const elemOf = (it) => {
        const k = `${it.sourceId}:${it.expressID}`;
        if (!elements.has(k)) elements.set(k, { key: k, sourceId: it.sourceId, expressID: it.expressID, kind: it.kind, oldName: it.name, pos: it.pos, outs: [] });
        return elements.get(k);
    };
    all.forEach(it => elemOf(it));
    const finalOf = new Map();
    const settle = (e) => {
        const names = new Set(e.outs.map(o => o.name));
        if (e.outs.some(o => o.reason)) return { reason: e.outs.find(o => o.reason).reason };
        // Thực thể chứa thanh của nhiều lớp (C2 #129927: X xếp bậc thang dưới Y 12 và Y 14) phải tách trong Allplan: ghi rõ các lớp
        if (names.size > 1) {
            const ns = [...new Set([...names].map(n => (/(\d+)\.Lage/.exec(n) || [])[1]).filter(Boolean))].sort((p, q) => p - q);
            return { reason: `mehrere Lagen in einem Objekt${ns.length > 1 ? ` (${ns.join('./')}.Lage)` : ''}` };
        }
        return { name: [...names][0] };
    };
    bars.forEach(b => elemOf(b).outs.push(b.out));
    all.filter(i => i.kind === 'mesh').forEach(m => elemOf(m).outs.push({ name: 'N94' }));
    elements.forEach(e => { if (e.kind !== 'proxy') finalOf.set(e.key, settle(e)); });
    all.filter(isU).forEach(x => elemOf(x).outs.push(uName.get(`${x.sourceId}:${x.expressID}`)));
    all.filter(i => i.kind === 'proxy' && !isU(i)).forEach(x => {
        // Đầu nối luôn mang tên thanh chủ; thanh chủ chưa xác định lớp (giữ tên cũ) thì lấy tên cũ đó, không để TTS/N mm
        const hk = x.host && `${x.host.sourceId}:${x.host.expressID}`, host = hk && finalOf.get(hk);
        const name = host && host.name || (hk && !isDefaultName(elements.get(hk).oldName) ? elements.get(hk).oldName : null);
        elemOf(x).outs.push(name ? { name } : isDefaultName(x.name) ? unknown('kein Stab zugeordnet') : { name: x.name });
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
            newName: r.name ?? null, description: r.reason ? `Lage unbekannt - ${r.reason}` : null,
            pos: e.pos ?? null, posExpect: posIssue(r.name, e.pos) };
    });
    return { elements: result, layers, frame };
};
