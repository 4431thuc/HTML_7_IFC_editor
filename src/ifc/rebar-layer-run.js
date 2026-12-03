// --- TAB GÁN LỚP: nối src/ifc/rebar-layers.js (thuần tính toán) với mesh đã nạp ---
// Đỉnh lấy từ geometry đã nạp (không stream lại web-ifc), tính đặc trưng theo lát ~8 ms để giao diện không đơ.
import { computed } from 'vue';
import { createIfcRecorder, pushHistory } from '../core/history.js';
import { buildAllGroupingCollections } from './groups.js';
import { zoomToGroup, selectGroupMeshes } from '../selection/selection.js';
import { layerBusy, layerFileKinds, layerLogTab, layerOverwrite, layerProgress, layerResult, rt, selectedMeshes, sourceFiles } from '../state/state.js';
import { showPropertiesForMesh } from '../ui/properties.js';
import { showToast } from '../ui/panels.js';
import { t } from '../i18n/index.js';
import { analyzeBar, assignLayers, guessDrawingKinds, isDefaultName } from './rebar-layers.js';

const KINDS = { IFCREINFORCINGBAR: 'bar', IFCREINFORCINGMESH: 'mesh', IFCBUILDINGELEMENTPROXY: 'proxy' };
const kindOf = (ud) => KINDS[String(ud.schemaType || ud.type || '').toUpperCase()] || null;

// Đỉnh mesh theo hệ world, đổi trục scene (Y-up) sang IFC (Z-up): (x, -z, y). Thuật toán chỉ cần Z-up và tỉ lệ mét.
const meshPoints = (mesh) => {
    mesh.updateWorldMatrix(true, false);
    const pos = mesh.geometry.attributes.position, e = mesh.matrixWorld.elements, a = pos.array;
    const pts = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
        const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
        pts[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
        pts[i * 3 + 1] = -(e[2] * x + e[6] * y + e[10] * z + e[14]);
        pts[i * 3 + 2] = e[1] * x + e[5] * y + e[9] * z + e[13];
    }
    return pts;
};

// Name gốc trong IFC (userData.name đã thay tên trống bằng "Cấu kiện #id") và đường kính danh nghĩa của thanh (m)
const ifcLine = (ud) => {
    try {
        const line = rt.ifcAPI.GetLine(ud.sourceModelID, ud.expressID, false);
        return { name: line?.Name?.value ?? '', d: line?.NominalDiameter?.value };
    } catch { return { name: ud.name || '' }; }
};

const nextSlice = () => new Promise(resolve => setTimeout(resolve));

// Hộp bao world của mesh theo trục IFC (Z = trục y của scene), từ 8 góc boundingBox: đủ để đoán kiểu bản vẽ, không duyệt đỉnh
const ifcBox = (mesh) => {
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    mesh.updateWorldMatrix(true, false);
    const { min, max } = g.boundingBox, e = mesh.matrixWorld.elements, b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const w = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
        for (let i = 0; i < 3; i++) { b[2 * i] = Math.min(b[2 * i], w[i]); b[2 * i + 1] = Math.max(b[2 * i + 1], w[i]); }
    }
    return { dz: b[3] - b[2], h: Math.hypot(b[1] - b[0], b[5] - b[4]), zmid: (b[2] + b[3]) / 2, zmin: b[2] };
};

// Tự điền kiểu bản vẽ cho file chưa chọn (đoán theo hình học các thanh), không ghi đè lựa chọn của người dùng
export const autoDetectLayerKinds = () => {
    const ids = sourceFiles.value.map(f => f.id);
    if (!ids.some(id => layerFileKinds[id] === undefined)) return;
    const bars = new Map(ids.map(id => [id, []]));
    rt.modelGroup.children.forEach(mesh => {
        const ud = mesh.userData;
        if (mesh.isMesh && kindOf(ud) === 'bar' && bars.has(ud.sourceId)) bars.get(ud.sourceId).push({ ...ifcBox(mesh), name: ud.name });
    });
    const guess = guessDrawingKinds([...bars].map(([id, list]) => ({ id, bars: list })));
    ids.forEach(id => { if (layerFileKinds[id] === undefined && guess[id]) layerFileKinds[id] = guess[id]; });
};

export const layerKindOptions = [
    { value: 'unten', label: 'Lớp dưới' },
    { value: 'oben', label: 'Lớp trên' },
    { value: 'both', label: 'Cả trên và dưới' },
    { value: 'rand', label: 'Rand' },
    { value: 'anschluss', label: 'Thép chờ' }
];

export const runLayerAnalysis = async () => {
    if (layerBusy.value) return;
    const files = {};
    sourceFiles.value.forEach(f => { if (layerFileKinds[f.id]) files[f.id] = layerFileKinds[f.id]; });
    if (!Object.keys(files).length) {
        showToast(t('Chưa chọn kiểu bản vẽ'), t('Chọn kiểu bản vẽ cho ít nhất một file IFC.'));
        return;
    }
    const meshes = rt.modelGroup.children.filter(m => m.isMesh && files[m.userData.sourceId] && kindOf(m.userData));
    layerBusy.value = true;
    layerProgress.value = 0;
    try {
        const names = new Map(), items = [], meshesOf = new Map();
        let sliceStart = performance.now();
        for (let i = 0; i < meshes.length; i++) {
            const mesh = meshes[i], ud = mesh.userData, kind = kindOf(ud);
            const key = `${ud.sourceId}:${ud.expressID}`;
            if (!names.has(key)) { names.set(key, ifcLine(ud)); meshesOf.set(key, []); }
            meshesOf.get(key).push(mesh);
            items.push({ key: mesh.uuid, sourceId: ud.sourceId, expressID: ud.expressID, kind, name: names.get(key).name, d: names.get(key).d, pos: ud.tag,
                f: kind === 'mesh' ? null : analyzeBar(meshPoints(mesh)) });
            if (performance.now() - sliceStart > 8) {
                layerProgress.value = Math.round(i * 90 / meshes.length);
                await nextSlice();
                sliceStart = performance.now();
            }
        }
        layerProgress.value = 95;
        await nextSlice();
        const { elements, frame } = assignLayers(items, files);
        const fileNameOf = Object.fromEntries(sourceFiles.value.map(f => [f.id, f.name]));
        const rows = elements.map(e => {
            const status = !e.newName ? 'unknown' : e.newName === e.oldName ? 'same' : isDefaultName(e.oldName) ? 'set' : 'over';
            return { ...e, status, file: fileNameOf[e.sourceId] || '', meshes: meshesOf.get(e.key) || [] };
        });
        layerResult.value = { rows, counts: countRows(rows), frame };
        layerProgress.value = 100;
    } catch (error) {
        console.error('Gán lớp thất bại:', error);
        showToast(t('Lỗi gán lớp'), String(error?.message || error));
    } finally {
        layerBusy.value = false;
    }
};

// Danh sách kết quả ngay trong tab; chỉ vẽ 300 dòng đầu để panel không nặng
export const layerLogLimit = 300;
const willWrite = (r) => r.status === 'set' || r.status === 'over' && layerOverwrite.value;
export const layerLogList = computed(() => {
    const rows = layerResult.value?.rows || [];
    const tab = layerLogTab.value;
    return rows.filter(tab === 'set' ? willWrite : tab === 'pos' ? r => r.posExpect : r => r.status === tab);
});
export const layerSummary = computed(() => {
    const rows = layerResult.value?.rows || [], c = layerResult.value?.counts || {};
    return [
        { tab: 'set', label: 'Sẽ gán', icon: 'ph-pencil-simple', count: rows.filter(willWrite).length },
        { tab: 'over', label: 'Ghi đè sai', icon: 'ph-warning', count: c.over || 0 },
        { tab: 'unknown', label: 'Không xác định', icon: 'ph-question', count: c.unknown || 0 },
        { tab: 'same', label: 'Giữ nguyên', icon: 'ph-check', count: c.same || 0 },
        { tab: 'pos', label: 'Lệch Pos', icon: 'ph-hash', count: rows.filter(r => r.posExpect).length }
    ];
});


// Click dòng log: chọn và zoom tới thực thể, Ctrl+click thêm vào vùng chọn
export const selectLayerRow = (row, event) => {
    if (event?.ctrlKey || event?.metaKey) selectGroupMeshes(row);
    else zoomToGroup(row);
};

const countRows = (rows) => {
    const counts = { same: 0, set: 0, over: 0, unknown: 0 };
    rows.forEach(r => { counts[r.status]++; });
    return counts;
};

// Số thực thể sẽ ghi khi bấm Gán: tên mới + Description cho dòng không xác định
export const layerWriteCount = computed(() => layerSummary.value[0].count + (layerResult.value?.counts.unknown || 0));

// Ghi Name (dòng sẽ gán) và Description "Lage unbekannt - ..." (dòng không xác định) vào IFC, một mục history
export const applyLayerAssignment = () => {
    const result = layerResult.value;
    if (!result || layerBusy.value) return;
    const rec = createIfcRecorder();
    const changed = [];
    for (const row of result.rows) {
        const field = willWrite(row) ? 'name' : row.status === 'unknown' ? 'description' : null;
        const ud = row.meshes[0]?.userData;
        if (!field || !ud || ud.sourceModelID === null || ud.sourceModelID === undefined) continue;
        const value = field === 'name' ? row.newName : row.description;
        if (ud[field] === value) continue;
        try {
            const line = rt.ifcAPI.GetLine(ud.sourceModelID, row.expressID, false);
            if (!line) continue;
            if (field === 'name') line.Name = { type: 1, value };
            else line.Description = { type: 1, value };
            rec.write(ud.sourceModelID, line);
            changed.push({ row, field, before: ud[field], after: value });
        } catch (error) {
            console.warn(`Không ghi được #${row.expressID}:`, error);
        }
    }
    if (!changed.length) {
        showToast(t('Không có gì để gán'), t('Các đối tượng đã đúng tên.'), 'success');
        return;
    }
    const ifcChange = rec.finish();
    const setValues = (which) => {
        changed.forEach(c => c.row.meshes.forEach(mesh => { mesh.userData[c.field] = c[which]; }));
        buildAllGroupingCollections();
        if (selectedMeshes.value.length) showPropertiesForMesh(selectedMeshes.value[selectedMeshes.value.length - 1]);
    };
    setValues('after');
    pushHistory({
        label: t('Gán lớp thép ({0} đối tượng)', [changed.length]),
        undo: () => { ifcChange.undo(); setValues('before'); },
        redo: () => { ifcChange.redo(); setValues('after'); }
    });
    // Dòng đã ghi tên chuyển sang Giữ nguyên; dòng không xác định giữ lại để lọc và gán tay
    const written = new Set(changed.filter(c => c.field === 'name').map(c => c.row.key));
    const rows = result.rows.map(r => written.has(r.key) ? { ...r, oldName: r.newName, status: 'same' } : r);
    layerResult.value = { ...result, rows, counts: countRows(rows) };
    showToast(t('Đã gán lớp'), t('Đã ghi {0} đối tượng vào IFC. Ctrl+Z để hoàn tác.', [changed.length]), 'success');
};
