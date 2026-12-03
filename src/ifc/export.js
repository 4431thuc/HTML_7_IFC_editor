import { markHistorySaved } from '../core/history.js';
import { getMeshKey, visibleExportItems } from '../core/helpers.js';
import { applyIfcTransportToModel, getSourceTransportMatrix } from './transport.js';
import { applyHeaderOverrides } from './project-info.js';
import { pruneIfcText } from './ifc-prune.js';
import { finishLoadSteps, queueTimeline, startLoadStep, takePendingNode, yieldToUi } from './loader.js';
import { deletedItems, fileName, isLoading, isSampleModel, loadTimeline, loadingText, pendingDeletedExpressIDs, rt, sourceFiles } from '../state/state.js';
import { showToast } from '../ui/panels.js';
import { t } from '../i18n/index.js';

export const exportModifiedIFC = async () => {
    if (isSampleModel.value || rt.currentModelID === null) {
        showToast(t('Chưa có IFC để lưu'), t('Mở ít nhất một file IFC thật trước khi lưu file mới.'), 'error');
        return;
    }

    const sources = sourceFiles.value.slice();
    try {
        isLoading.value = true;
        queueTimeline(t('Đang lưu IFC'), sources.map(source => source.name), t('Chờ lưu'));
        // Mỗi file đang mở lưu thành một file riêng với chỉnh sửa của nó; muốn gộp thì dùng nút gộp ở tab File.
        // Tạo hết dữ liệu trước rồi mới tải, để một file lỗi thì không file nào bị tải dở.
        const files = [];
        for (const source of sources) {
            const key = `save-${source.id}`;
            takePendingNode(source.name);
            startLoadStep(key, source.name, t('Xuất IFC đã sửa (dịch chuyển, bỏ cấu kiện đã xóa)'));
            await yieldToUi(30);
            try {
                const data = createFilteredSourceData(source, 'edited');
                files.push({ source, data });
                const deleted = deletedItems.value.filter(item => item.sourceId === source.id).length;
                finishLoadSteps(key, source.name, 'done', t('{0} MB · {1} cấu kiện đã xóa', [formatMb(data.length), deleted]));
            } catch (error) {
                finishLoadSteps(key, source.name, 'error', error.message);
                throw error;
            }
        }
        const downloadLabel = t('Tải xuống {0} file', [files.length]);
        const downloadStep = startLoadStep('save-download', downloadLabel, downloadLabel);
        for (const [index, { source, data }] of files.entries()) {
            // Trình duyệt chặn nhiều lượt tải dồn cùng lúc: giãn nhẹ giữa các file
            if (index) await yieldToUi(400);
            downloadIfcData(data, '_edited', source);
            downloadStep.progress = (index + 1) / files.length;
            downloadStep.detail = source.name;
        }
        markHistorySaved();
        showToast(t('Xuất tệp thành công!'), files.length > 1
            ? t('Đã lưu {0} file IFC riêng, {1} cấu kiện đã xóa.', [files.length, pendingDeletedExpressIDs.size])
            : t('Đã lưu IFC với {0} cấu kiện đã xóa.', [pendingDeletedExpressIDs.size]), 'success');

    } catch (err) {
        console.error('Lỗi lưu file IFC:', err);
        showToast(t('Lỗi xuất tệp'), err.message || t('Không thể lưu file IFC.'));
    } finally {
        isLoading.value = false;
        loadTimeline.value = [];
    }
};

const formatMb = (bytes) => (bytes / 1048576).toFixed(1);

export const exportVisibleIFC = () => {
    if (isSampleModel.value || rt.currentModelID === null) {
        showToast(t('Thông báo'), t('Hãy mở một file IFC thật trước khi xuất.'));
        return;
    }
    try {
        isLoading.value = true;
        loadingText.value = t('Đang tạo IFC chỉ gồm các cấu kiện đang hiển thị...');
        const data = createFilteredIfcData('visible');
        downloadIfcData(data, sourceFiles.value.length > 1 ? '_combined_visible' : '_visible');
        showToast(t('Xuất thành công'), t('Đã lưu IFC với {0} cấu kiện đang hiển thị.', [visibleExportItems.value.length]), 'success');
    } catch (err) {
        console.error('Lỗi xuất IFC đang hiển thị:', err);
        showToast(t('Lỗi xuất IFC'), err.message || t('Không thể xuất các cấu kiện đang hiển thị.'));
    } finally {
        isLoading.value = false;
    }
};

export const exportCombineIFC = async () => {
    if (sourceFiles.value.length === 0) {
        showToast(t('Chưa có file IFC'), t('Mở hoặc thêm ít nhất một file IFC trước khi xuất.'));
        return;
    }
    try {
        isLoading.value = true;
        const sources = sourceFiles.value.slice();
        const outputName = `${fileName.value.replace(/\.[^/.]+$/, '')}_combined.ifc`;
        queueTimeline(t('Đang gộp IFC'), [...sources.map(source => source.name), outputName], t('Chờ gộp'));
        const buffers = [];
        for (const source of sources) {
            const key = `combine-${source.id}`;
            takePendingNode(source.name);
            startLoadStep(key, source.name, t('Xuất dữ liệu IFC (đã dịch chuyển)'));
            await yieldToUi(30);
            try {
                buffers.push(createTransportedSourceData(source));
                finishLoadSteps(key, source.name, 'done', t('{0} MB', [formatMb(buffers[buffers.length - 1].length)]));
            } catch (error) {
                finishLoadSteps(key, source.name, 'error', error.message);
                throw error;
            }
        }
        takePendingNode(outputName);
        startLoadStep('combine-out', outputName, t('Gộp {0} file (đánh lại số #id, GlobalId trùng)', [buffers.length]));
        await yieldToUi(30);
        const combinedData = mergeIfcData(buffers);
        startLoadStep('combine-out', outputName, t('Tải xuống')).detail = t('{0} MB', [formatMb(combinedData.length)]);
        await yieldToUi(30);
        downloadIfcData(combinedData, '_combined');
        showToast(t('Xuất gộp thành công'), t('Đã gộp {0} file IFC vào một file duy nhất.', [sourceFiles.value.length]));
    } catch (error) {
        console.error('Lỗi export IFC kết hợp:', error);
        showToast(t('Lỗi xuất gộp'), error.message || t('Không thể kết hợp các file IFC.'));
    } finally {
        isLoading.value = false;
        loadTimeline.value = [];
    }
};

export const createTransportedSourceData = (source) => {
    const sourceData = rt.ifcAPI.SaveModel(source.modelID);
    if (!sourceData || sourceData.length === 0) throw new Error(t('Dữ liệu IFC "{0}" rỗng.', [source.name]));
    const tempModelID = rt.ifcAPI.OpenModel(new Uint8Array(sourceData));
    if (tempModelID < 0) throw new Error(t('Không thể mở bản IFC tạm của "{0}".', [source.name]));
    try {
        applyIfcTransportToModel(tempModelID, source.unitMeters || 1, getSourceTransportMatrix(source.id));
        const result = rt.ifcAPI.SaveModel(tempModelID);
        if (!result || result.length === 0) throw new Error(t('Dữ liệu IFC đã dịch chuyển từ "{0}" rỗng.', [source.name]));
        return result;
    } finally {
        rt.ifcAPI.CloseModel(tempModelID);
    }
};

export const createFilteredIfcData = (mode) => {
    if (sourceFiles.value.length === 0) throw new Error(t('Chưa có file IFC để xuất.'));
    return mergeIfcData(sourceFiles.value.map(source => createFilteredSourceData(source, mode)));
};

// IFC của một file đang mở: đã dịch chuyển, bỏ cấu kiện đã xóa (mode 'edited') hoặc đang ẩn (mode 'visible')
export const createFilteredSourceData = (source, mode) => {
    const sourceData = rt.ifcAPI.SaveModel(source.modelID);
    if (!sourceData || sourceData.length === 0) throw new Error(t('Dữ liệu IFC "{0}" rỗng.', [source.name]));

    const tempModelID = rt.ifcAPI.OpenModel(new Uint8Array(sourceData));
    if (tempModelID < 0) throw new Error(t('Không thể mở bản IFC tạm của "{0}".', [source.name]));
    try {
        applyIfcTransportToModel(tempModelID, source.unitMeters || 1, getSourceTransportMatrix(source.id));
        const allMeshIds = new Set();
        const visibleMeshIds = new Set();
        // Liên kết thép bị xuất trùng: bản sao không nạp vào scene (loader.js), đi theo bản giữ lại khi xóa / lọc
        const duplicateIdsById = new Map();
        const sourceMeshes = rt.modelGroup.children.filter(mesh => mesh.isMesh && mesh.userData.sourceId === source.id);
        sourceMeshes.forEach(mesh => {
            const id = mesh.userData.expressID;
            allMeshIds.add(id);
            if (mesh.userData.duplicateExpressIDs?.length) duplicateIdsById.set(id, mesh.userData.duplicateExpressIDs);
            if (mesh.visible && !pendingDeletedExpressIDs.has(getMeshKey(mesh))) visibleMeshIds.add(id);
        });

        const idsToDelete = new Set();
        const deleteWithDuplicates = (id) => {
            idsToDelete.add(id);
            (duplicateIdsById.get(id) || []).forEach(duplicateId => idsToDelete.add(duplicateId));
        };
        if (mode === 'edited' || mode === 'visible') {
            deletedItems.value.filter(item => item.sourceId === source.id).forEach(item => deleteWithDuplicates(item.expressID));
        }
        if (mode === 'visible') {
            allMeshIds.forEach(id => {
                if (!visibleMeshIds.has(id)) deleteWithDuplicates(id);
            });
        }

        const result = rt.ifcAPI.SaveModel(tempModelID);
        if (!result || result.length === 0) throw new Error(t('Dữ liệu IFC xuất ra từ "{0}" rỗng.', [source.name]));
        if (idsToDelete.size === 0) return result;
        // Xóa cấu kiện kèm hình học, placement, Pset... chỉ thuộc về chúng (trước đây chỉ xóa dòng cấu kiện,
        // phần còn lại thành rác mồ côi nên file chia tách gần như không nhỏ đi)
        const pruned = pruneIfcText(new TextDecoder('utf-8').decode(result), idsToDelete);
        return new TextEncoder().encode(pruned.text);
    } finally {
        rt.ifcAPI.CloseModel(tempModelID);
    }
};

export const mergeIfcData = (buffers) => {
    if (buffers.length === 0) throw new Error(t('Không có dữ liệu IFC để kết hợp.'));
    if (buffers.length === 1) return buffers[0];

    const decoder = new TextDecoder('utf-8');
    const encoder = new TextEncoder();
    let outputHeader = '';
    let expectedSchema = '';
    let idOffset = 0;
    const globalIds = new Set();
    const guidAlphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
    const combinedDataSections = [];

    buffers.forEach((buffer, index) => {
        const text = decoder.decode(buffer);
        const dataMarker = /(?:^|\n)\s*DATA\s*;/i.exec(text);
        const ending = /\bENDSEC\s*;\s*END-ISO-10303-21\s*;\s*$/i.exec(text.trimEnd());
        if (!dataMarker || !ending || ending.index <= dataMarker.index) {
            throw new Error(t('Không đọc được cấu trúc IFC-SPF của file thứ {0}.', [index + 1]));
        }

        const schemaMatch = /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i.exec(text);
        const schema = schemaMatch ? schemaMatch[1].toUpperCase() : '';
        if (!schema) throw new Error(t('Không xác định được IFC schema của file thứ {0}.', [index + 1]));
        if (expectedSchema && schema !== expectedSchema) {
            throw new Error(t('Không thể gộp khác IFC schema ({0} và {1}).', [expectedSchema, schema]));
        }
        expectedSchema = schema;

        if (index === 0) outputHeader = text.slice(0, dataMarker.index).trimEnd();
        const bodyStart = dataMarker.index + dataMarker[0].length;
        const bodyEnd = ending.index;
        const body = text.slice(bodyStart, bodyEnd);
        const idPattern = /#(\d+)\s*=/g;
        let match;
        let maxId = 0;
        while ((match = idPattern.exec(body)) !== null) maxId = Math.max(maxId, Number(match[1]));
        if (maxId === 0) throw new Error(t('Không tìm thấy thực thể nào trong file thứ {0}.', [index + 1]));

        const remappedReferences = body.replace(/'(?:''|[^'])*'|\/\*[\s\S]*?\*\/|#(\d+)/g, (token, referenceId) => {
            return referenceId ? `#${Number(referenceId) + idOffset}` : token;
        });
        const uniqueGlobalIds = remappedReferences.replace(/(#\d+\s*=\s*IFC[A-Z0-9_]+\s*\(\s*)'([0-3][0-9A-Za-z_$]{21})'/g, (match, prefix, globalId) => {
            if (!globalIds.has(globalId)) {
                globalIds.add(globalId);
                return match;
            }
            const originalHigh = guidAlphabet.indexOf(globalId[20]);
            const originalLow = guidAlphabet.indexOf(globalId[21]);
            let replacement = '';
            for (let offset = 1; offset <= 4096; offset++) {
                const lowValue = originalLow + offset;
                const highValue = originalHigh + Math.floor(lowValue / guidAlphabet.length);
                const candidate = `${globalId.slice(0, 20)}${guidAlphabet[highValue % guidAlphabet.length]}${guidAlphabet[lowValue % guidAlphabet.length]}`;
                if (!globalIds.has(candidate)) {
                    replacement = candidate;
                    break;
                }
            }
            if (!replacement) throw new Error(t('Không tạo được GlobalId duy nhất khi gộp IFC.'));
            globalIds.add(replacement);
            return `${prefix}'${replacement}'`;
        });
        combinedDataSections.push(uniqueGlobalIds);
        idOffset += maxId;
    });

    const combinedText = `${outputHeader}\nDATA;\n${combinedDataSections.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
    return encoder.encode(combinedText);
};

// source: lưu riêng một file (tên và header theo file đó); bỏ trống khi là file gộp
export const downloadIfcData = (data, suffix, source = null) => {
    const blob = new Blob([applyHeaderOverrides(data, source?.id)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const originalBase = (source?.name || fileName.value).replace(/\.[^/.]+$/, '');
    link.download = `${originalBase}${suffix}.ifc`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
