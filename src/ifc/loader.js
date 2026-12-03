import * as THREE from 'three';
import * as WebIFC from 'web-ifc';
import { clearClashResults } from '../clash/clash.js';
import { clearAllDimensions, syncDimensionsToModelFrame } from '../dimension/dimension.js';
import { countLogicalObjects, createMeshKey, getMeshKey, getPsetCacheKey } from '../core/helpers.js';
import { resetHistory } from '../core/history.js';
import { buildAllGroupingCollections, indexAllPropertySets, shouldMeshBeVisible, updateAllMeshesVisibility, updateEdgesVisibility } from './groups.js';
import { forgetSourceTransport, getIfcLengthUnitInMeters, resetTransportState, updateTransportScene } from './transport.js';
import { resetCropBoxToModel } from '../scene/cropbox.js';
import { rebuildBatches } from '../scene/rendering.js';
import { getRebarColorByDiameter } from '../scene/sample-model.js';
import { fitCameraToModel } from '../scene/scene.js';
import { clearSelection, updateSelectionDimmingEffect } from '../selection/selection.js';
import { ENTITY_DEFAULT_COLORS, REBAR_ENTITY_TYPES, parseDiameterMm } from '../state/constants.js';
import { duplicateFilePrompt, groupColorScheme, clashResultsReady, allGroups, batchGroup, clippingPlanes, deletedItems, edgesGroup, exportListVersion, faultyCount, fileName, hasLoadedIfc, hoveredType, isCropBoxActive, isEditingAttributes, isIfcDragOver, isLoading, isSampleModel, isWireframe, loadTimeline, loadTimelineMeta, manuallyHiddenExpressIDs, materialCache, overlayGroup, pendingDeletedExpressIDs, psetCache, rt, selectedMeshes, selectedObject, showEdges, sourceFiles, stats, toastMessage } from '../state/state.js';
import { applyModelOpacityToMaterial, showToast } from '../ui/panels.js';
import { showPropertiesForMesh } from '../ui/properties.js';
import { removeProjectInfo, showProjectInfoForSource } from './project-info.js';
import { findDuplicateConnectors, tagConnectorShapes } from './rebar-connections.js';
import { t } from '../i18n/index.js';

// --- 4. TẢI IFC VÀO SCENE DÙNG CHUNG ---
// Mở: file đầu thay mô hình hiện tại, các file chọn thêm được mở chung (như thêm file ở tab Gộp)
export const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    await loadIfcFiles(files, index => index === 0);
};

export const handleAddIfcFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    await loadIfcFiles(files, () => false);
};

export const handleIfcDragEnter = (event) => {
    if (event.dataTransfer?.types?.includes('Files')) isIfcDragOver.value = true;
};

export const handleIfcDragOver = (event) => {
    if (event.dataTransfer?.types?.includes('Files')) isIfcDragOver.value = true;
};

export const handleIfcDragLeave = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) isIfcDragOver.value = false;
};

export const handleIfcDrop = async (event) => {
    isIfcDragOver.value = false;
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length === 0) return;
    const ifcFiles = files.filter(file => file.name.toLowerCase().endsWith('.ifc'));
    if (ifcFiles.length !== files.length) showToast(t('Bỏ qua tệp không hợp lệ'), t('Chỉ nhận tệp có định dạng .ifc.'));
    const replaceSample = isSampleModel.value;
    await loadIfcFiles(ifcFiles, index => index === 0 && replaceSample);
};

// Timeline (overlay giữa view) dùng cho nạp / lưu / gộp: mỗi node là một công đoạn của một file, file xong thu
// lại thành một node tóm tắt, các file còn trong hàng đợi là node chờ. Chỉ sống trong một lượt thao tác.
export const queueTimeline = (title, names, waitingText, cancellable = false) => {
    loadTimelineMeta.value = { title, cancellable };
    loadTimeline.value = names.map(name => ({ key: '', file: name, label: name, state: 'pending', detail: waitingText, progress: null }));
};

const loadIfcFiles = async (files, replaceAt) => {
    rt.loadCancel = false;
    queueTimeline(t('Đang nạp IFC'), files.map(file => file.name), t('Chờ nạp'), true);
    try {
        for (let index = 0; index < files.length && !rt.loadCancel; index++) await loadIfcFile(files[index], replaceAt(index));
    } finally {
        loadTimeline.value = [];
    }
};

export const cancelIfcLoading = () => { rt.loadCancel = true; };

export const takePendingNode = (name) => {
    const index = loadTimeline.value.findIndex(node => node.state === 'pending' && node.file === name);
    if (index >= 0) loadTimeline.value.splice(index, 1);
};

// Node mới chen trước các file đang chờ; trả về proxy để cập nhật detail/progress
export const startLoadStep = (key, name, label) => {
    const timeline = loadTimeline.value;
    timeline.forEach(node => { if (node.key === key && node.state === 'active') node.state = 'done'; });
    let index = timeline.findIndex(node => node.state === 'pending');
    if (index < 0) index = timeline.length;
    timeline.splice(index, 0, { key, file: name, label, state: 'active', detail: '', progress: null });
    return timeline[index];
};

export const finishLoadSteps = (key, name, state, detail) => {
    const timeline = loadTimeline.value;
    const index = timeline.findIndex(node => node.key === key);
    if (index < 0) return;
    const count = timeline.filter(node => node.key === key).length;
    timeline.splice(index, count, { key, file: name, label: name, state, detail, progress: null });
};

export const yieldToUi = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

// Hỏi người dùng có mở tiếp không khi file thêm vào trùng tên với file đang mở / đang trong danh sách gộp
const confirmDuplicateFile = (name) => new Promise(resolve => {
    duplicateFilePrompt.value = { name, resolve };
});
export const answerDuplicateFilePrompt = (openAnyway) => {
    const prompt = duplicateFilePrompt.value;
    duplicateFilePrompt.value = null;
    prompt?.resolve(openAnyway);
};

export const loadIfcFile = async (file, replaceCurrent) => {
    if (!file.name.toLowerCase().endsWith('.ifc')) {
        showToast(t('Định dạng sai'), t('Vui lòng chọn tệp .ifc chuẩn: {0}', [file.name]));
        return false;
    }
    if (!replaceCurrent) {
        const lowerName = file.name.toLowerCase();
        if (sourceFiles.value.some(source => source.name.toLowerCase() === lowerName)) {
            if (!await confirmDuplicateFile(file.name)) {
                takePendingNode(file.name);
                return false;
            }
        }
    }

    takePendingNode(file.name);
    let openedModelID = null;
    let sourceId = `ifc-${++rt.sourceFileSequence}`;
    const step = (label) => startLoadStep(sourceId, file.name, label);
    const checkCancel = () => {
        if (!rt.loadCancel) return;
        const error = new Error(t('Đã hủy nạp "{0}".', [file.name]));
        error.cancelled = true;
        throw error;
    };

    toastMessage.value = '';
    isLoading.value = true;
    step(t('Đọc file'));
    await yieldToUi(60);

    try {
        checkCancel();
        if (replaceCurrent || !fileName.value) fileName.value = file.name;
        if (replaceCurrent) {
            const modelIDs = new Set(sourceFiles.value.map(source => source.modelID));
            if (rt.currentModelID !== null) modelIDs.add(rt.currentModelID);
            modelIDs.forEach(modelID => {
                try { rt.ifcAPI.CloseModel(modelID); }
                catch (error) { console.warn('Không thể đóng model IFC cũ:', error); }
            });
            rt.currentModelID = null;
            sourceFiles.value = [];
            clearCurrentModel();
            psetCache.clear();
        }

        const uint8Array = new Uint8Array(await file.arrayBuffer());
        const schemaHeader = new TextDecoder('utf-8').decode(uint8Array.subarray(0, Math.min(uint8Array.length, 8192)));
        const schemaMatch = /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i.exec(schemaHeader);
        const schemaName = schemaMatch ? schemaMatch[1] : t('Không xác định');
        step(t('Mở model IFC')).detail = `${schemaName} · ${(file.size / 1048576).toFixed(1)} MB`;
        await yieldToUi(40);
        checkCancel();

        const modelSettings = {
            COORDINATE_TO_ORIGIN: false,
            USE_FAST_BOOLS: false,
            OPTIMIZE_PROFILES: false,
            CIRCLE_SEGMENTS: 12
        };

        openedModelID = rt.ifcAPI.OpenModel(uint8Array, modelSettings);
        if (openedModelID < 0) throw new Error(t('Không thể mở model IFC "{0}".', [file.name]));
        if (rt.currentModelID === null) rt.currentModelID = openedModelID;
        const unitMeters = getIfcLengthUnitInMeters(openedModelID);

        step(t('Lập chỉ mục Psets'));
        await yieldToUi(30);
        checkCancel();
        indexAllPropertySets(openedModelID, sourceId);

        // Hình học nạp theo lô cấu kiện (StreamMeshes) thay cho StreamAllMeshes để nhả UI: có % và nút Hủy.
        // Danh sách = mọi IfcProduct trừ lỗ mở/không gian, đúng tập StreamAllMeshes duyệt (đã so trên file A5).
        const geometryStep = step(t('Dựng hình học'));
        await yieldToUi(30);
        checkCancel();
        const skipTypes = new Set([WebIFC.IFCOPENINGELEMENT, WebIFC.IFCSPACE, WebIFC.IFCOPENINGSTANDARDCASE]);
        const productIDs = rt.ifcAPI.GetLineIDsWithType(openedModelID, WebIFC.IFCPRODUCT, true);
        const elementIDs = [];
        for (let i = 0; i < productIDs.size(); i++) {
            const id = productIDs.get(i);
            if (!skipTypes.has(rt.ifcAPI.GetLineType(openedModelID, id))) elementIDs.push(id);
        }

        let meshCount = 0;
        const loadedObjectKeys = new Set();
        let rebarCount = 0;
        let faultyCountAcc = 0;
        const schemaCounts = new Map();
        const sourceMeshes = [];

        const handleFlatMesh = (flatMesh) => {
            const expressID = flatMesh.expressID;
            const placedGeometries = flatMesh.geometries;
            let typeName = 'IFCELEMENT';
            let entityName = '';
            let entityTag = '';
            let entityObjType = '';
            let entityDesc = '';
            let nominalDiameter = 0;

            try {
                const typeCode = rt.ifcAPI.GetLineType(openedModelID, expressID);
                typeName = rt.ifcAPI.GetNameFromTypeCode(typeCode) || 'IFCELEMENT';
                const line = rt.ifcAPI.GetLine(openedModelID, expressID, false);
                if (line) {
                    entityName = line.Name?.value || '';
                    entityTag = line.Tag?.value || '';
                    entityObjType = line.ObjectType?.value || '';
                    entityDesc = line.Description?.value || '';
                    nominalDiameter = parseDiameterMm(line.NominalDiameter?.value);
                }
            } catch (error) {
                console.warn(`Không đọc được thuộc tính cấu kiện #${expressID}:`, error);
            }

            const schemaType = typeName;
            schemaCounts.set(schemaType, (schemaCounts.get(schemaType) || 0) + 1);
            const combined = `${entityName} ${entityObjType} ${typeName}`.toUpperCase();
            if (combined.includes('BAR') || combined.includes('REBAR') || combined.includes('THÉP') || combined.includes('REINFORC')) typeName = 'IFCREINFORCINGBAR';
            else if (combined.includes('COLUMN') || combined.includes('CỘT')) typeName = 'IFCCOLUMN';
            else if (combined.includes('BEAM') || combined.includes('DẦM') || combined.includes('GIRDER')) typeName = 'IFCBEAM';
            else if (combined.includes('SLAB') || combined.includes('SÀN') || combined.includes('FLOOR')) typeName = 'IFCSLAB';
            else if (combined.includes('WALL') || combined.includes('TƯỜNG') || combined.includes('VÁCH')) typeName = 'IFCWALL';
            else if (combined.includes('FOOTING') || combined.includes('MÓNG') || combined.includes('PAD')) typeName = 'IFCFOOTING';
            else if (combined.includes('COUPLER') || combined.includes('FASTENER')) typeName = 'IFCMECHANICALFASTENER';
            else if (combined.includes('STAIR') || combined.includes('THANG')) typeName = 'IFCSTAIR';

            const isRebar = REBAR_ENTITY_TYPES.has(typeName);
            const psets = psetCache.get(getPsetCacheKey(sourceId, expressID)) || [];
            for (const pset of psets) {
                for (const property of pset.properties) {
                    const propertyName = property.name.toLowerCase();
                    if (!entityTag && (propertyName.includes('mark') || propertyName.includes('tag') || propertyName.includes('pos'))) entityTag = String(property.value);
                    if (nominalDiameter === 0 && /(diameter|bar.?dia|nominaldia|(?:^|_)d(?:$|_))/i.test(propertyName)) nominalDiameter = parseDiameterMm(property.value);
                }
            }
            if (isRebar && nominalDiameter === 0) nominalDiameter = parseDiameterMm(`${entityName} ${entityObjType}`);

            for (let i = 0; i < placedGeometries.size(); i++) {
                const mesh = createThreeMeshFromIfc(openedModelID, expressID, typeName, isRebar, placedGeometries.get(i), {
                    name: entityName,
                    tag: entityTag,
                    objectType: entityObjType,
                    description: entityDesc,
                    diameter: nominalDiameter,
                    sourceId,
                    sourceModelID: openedModelID,
                    sourceFileName: file.name,
                    schemaType
                });

                if (!mesh) continue;
                mesh.userData.colorByDiameter = isRebar ? getRebarColorByDiameter(mesh.userData.diameter) : '';
                rt.modelGroup.add(mesh);
                sourceMeshes.push(mesh);
                meshCount++;
                loadedObjectKeys.add(getMeshKey(mesh));
                if (isRebar) {
                    rebarCount++;
                    if (checkIfFaultyRebar(mesh)) {
                        mesh.userData.isFaulty = true;
                        faultyCountAcc++;
                    }
                }
            }
        };
        let lastYield = performance.now();
        for (let i = 0; i < elementIDs.length; i += 200) {
            rt.ifcAPI.StreamMeshes(openedModelID, elementIDs.slice(i, i + 200), handleFlatMesh);
            if (performance.now() - lastYield < 60) continue;
            const done = Math.min(i + 200, elementIDs.length);
            geometryStep.progress = done / elementIDs.length;
            geometryStep.detail = t('{0} / {1} cấu kiện', [done, elementIDs.length]);
            await yieldToUi();
            checkCancel();
            lastYield = performance.now();
        }
        geometryStep.progress = 1;
        geometryStep.detail = t('{0} hình học, {1} cốt thép', [meshCount, rebarCount]);

        if (meshCount === 0) throw new Error(t('Không tìm thấy hình học 3D trong file "{0}".', [file.name]));

        // Liên kết thép (coupler, đầu ren, TTP...): nhận dạng hình học, rồi gỡ bản xuất trùng (Allplan xuất mỗi
        // liên kết hai lần, trùng khít). Bản sao không có mặt trong scene nên mọi view / danh sách / tab chỉ còn
        // một; expressID của bản sao ghi ở userData.duplicateExpressIDs của bản giữ lại để xuất IFC xử lý theo.
        step(t('Nhận diện liên kết thép'));
        await yieldToUi(20);
        checkCancel();
        tagConnectorShapes(sourceMeshes);
        let duplicateConnectorCount = 0;
        findDuplicateConnectors(sourceMeshes).forEach(group => {
            const twinIDs = group.twins.map(twin => twin.expressID);
            group.keepMeshes.forEach(mesh => { mesh.userData.duplicateExpressIDs = twinIDs; });
            group.twins.forEach(twin => {
                duplicateConnectorCount++;
                loadedObjectKeys.delete(twin.key);
                const typeCount = schemaCounts.get(twin.schemaType) || 0;
                if (typeCount <= 1) schemaCounts.delete(twin.schemaType);
                else schemaCounts.set(twin.schemaType, typeCount - 1);
                twin.meshes.forEach(mesh => {
                    rt.modelGroup.remove(mesh);
                    mesh.geometry.boundsTree = null;
                    mesh.geometry.dispose();
                    meshCount--;
                    if (mesh.userData.isRebar) rebarCount--;
                });
            });
        });
        rebuildBatches();
        step(t('Dựng scene, nhóm & camera'));
        await yieldToUi(20);
        checkCancel();

        sourceFiles.value.push({
            id: sourceId,
            name: file.name,
            modelID: openedModelID,
            unitMeters,
            meshCount,
            rebarCount,
            duplicateConnectorCount,
            visible: true,
            schemaName,
            schemaExpanded: false,
            schemaRows: Array.from(schemaCounts, ([type, count]) => ({ type, count }))
                .sort((a, b) => a.type.localeCompare(b.type))
        });
        isSampleModel.value = false;
        hasLoadedIfc.value = true;
        stats.meshes = countLogicalObjects();
        stats.rebarCount = rt.modelGroup.children.filter(mesh => mesh.isMesh && mesh.userData.isRebar).length;
        faultyCount.value = rt.modelGroup.children.filter(mesh => mesh.isMesh && mesh.userData.isFaulty).length;

        centerModelByBoundingBox();
        buildAllGroupingCollections();
        updateSelectionDimmingEffect();
        fitCameraToModel();

        const rebarRatio = stats.meshes > 0 ? stats.rebarCount / stats.meshes : 0;
        showEdges.value = !(rebarRatio > 0.35 || stats.rebarCount > 600);
        updateEdgesVisibility();
        if (isCropBoxActive.value) resetCropBoxToModel();
        showProjectInfoForSource(sourceFiles.value[sourceFiles.value.length - 1]);
        const loadedMessage = t('Đã thêm "{0}": {1} cấu kiện ({2} cốt thép).', [file.name, loadedObjectKeys.size, rebarCount]);
        showToast(t('Tải thành công'), duplicateConnectorCount > 0
            ? `${loadedMessage} ${t('Đã gộp {0} liên kết thép bị xuất trùng (chỉ hiện một).', [duplicateConnectorCount])}`
            : loadedMessage, 'success');
        finishLoadSteps(sourceId, file.name, 'done', t('{0} cấu kiện ({1} cốt thép)', [loadedObjectKeys.size, rebarCount]));
        return true;
    } catch (error) {
        if (!error.cancelled) console.error(`Lỗi phân tích IFC "${file.name}":`, error);
        rt.modelGroup.children.slice().forEach(mesh => {
            if (!mesh.isMesh || mesh.userData.sourceId !== sourceId) return;
            const edge = edgesGroup.children.find(line => line.userData.parentMesh === mesh);
            if (edge) {
                edge.geometry?.dispose();
                edgesGroup.remove(edge);
            }
            mesh.geometry?.dispose();
            rt.modelGroup.remove(mesh);
        });
        rebuildBatches();
        psetCache.forEach((value, key) => {
            if (key.startsWith(`${sourceId}:`)) psetCache.delete(key);
        });
        if (openedModelID !== null) {
            try { rt.ifcAPI.CloseModel(openedModelID); }
            catch (closeError) { console.warn('Không thể đóng model IFC lỗi:', closeError); }
        }
        if (rt.currentModelID === openedModelID) rt.currentModelID = sourceFiles.value[0]?.modelID ?? null;
        if (error.cancelled) showToast(t('Đã hủy'), error.message);
        else showToast(t('Lỗi mở tệp'), error.message || t('Tệp "{0}" không hợp lệ.', [file.name]));
        finishLoadSteps(sourceId, file.name, 'error', error.message);
        return false;
    } finally {
        isLoading.value = false;
        if (sourceFiles.value.length === 0) fileName.value = '';
    }
};

export const toggleSourceVisibility = (source) => {
    source.visible = !source.visible;
    rt.modelGroup.children.forEach(mesh => {
        if (mesh.isMesh && mesh.userData.sourceId === source.id) {
            mesh.userData.sourceVisible = source.visible;
            mesh.visible = shouldMeshBeVisible(mesh);
        }
    });
    updateEdgesVisibility();
};

export const removeSourceFile = (source) => {
    if (clashResultsReady.value) clearClashResults();
    const selectedFromSource = selectedMeshes.value.some(mesh => mesh.userData.sourceId === source.id);
    selectedMeshes.value = selectedMeshes.value.filter(mesh => mesh.userData.sourceId !== source.id);
    if (selectedFromSource) {
        if (selectedMeshes.value.length > 0) showPropertiesForMesh(selectedMeshes.value[selectedMeshes.value.length - 1]);
        else {
            selectedObject.value = null;
            isEditingAttributes.value = false;
        }
        updateSelectionDimmingEffect();
    }
    if (rt.hoveredMesh && rt.hoveredMesh.userData.sourceId === source.id) {
        rt.hoveredMesh = null;
        hoveredType.value = '';
    }

    edgesGroup.children.slice().forEach(line => {
        if (line.userData.parentMesh?.userData.sourceId !== source.id) return;
        line.geometry?.dispose();
        edgesGroup.remove(line);
    });
    rt.modelGroup.children.slice().forEach(mesh => {
        if (!mesh.isMesh || mesh.userData.sourceId !== source.id) return;
        mesh.geometry?.dispose();
        rt.modelGroup.remove(mesh);
    });
    rebuildBatches();

    const sourceKeyPrefix = `${source.id}:`;
    Array.from(pendingDeletedExpressIDs).forEach(key => {
        if (key.startsWith(sourceKeyPrefix)) pendingDeletedExpressIDs.delete(key);
    });
    Array.from(manuallyHiddenExpressIDs).forEach(key => {
        if (key.startsWith(sourceKeyPrefix)) manuallyHiddenExpressIDs.delete(key);
    });
    deletedItems.value = deletedItems.value.filter(item => item.sourceId !== source.id);
    psetCache.forEach((value, key) => {
        if (key.startsWith(sourceKeyPrefix)) psetCache.delete(key);
    });

    removeProjectInfo(source.id);
    forgetSourceTransport(source.id);
    // Lệnh hoàn tác cũ có thể trỏ vào file vừa đóng: bỏ hết, nhưng vẫn giữ trạng thái chưa lưu của các file còn lại
    resetHistory({ keepDirty: sourceFiles.value.length > 1 });
    sourceFiles.value = sourceFiles.value.filter(item => item.id !== source.id);
    if (rt.currentModelID === source.modelID) rt.currentModelID = sourceFiles.value[0]?.modelID ?? null;
    try {
        rt.ifcAPI.CloseModel(source.modelID);
    } catch (error) {
        console.warn(`Không thể đóng model "${source.name}":`, error);
    }

    fileName.value = sourceFiles.value[0]?.name || '';
    hasLoadedIfc.value = sourceFiles.value.length > 0;
    stats.meshes = countLogicalObjects();
    stats.rebarCount = rt.modelGroup.children.filter(mesh => mesh.isMesh && mesh.userData.isRebar).length;
    faultyCount.value = rt.modelGroup.children.filter(mesh => mesh.isMesh && mesh.userData.isFaulty).length;
    if (stats.meshes === 0) {
        rt.modelGroup.position.set(0, 0, 0);
        rt.modelOffset.set(0, 0, 0);
        resetTransportState();
        syncDimensionsToModelFrame();
    } else {
        centerModelByBoundingBox();
    }
    buildAllGroupingCollections();
    updateAllMeshesVisibility();
    updateSelectionDimmingEffect();
    fitCameraToModel();
    if (isCropBoxActive.value && stats.meshes > 0) resetCropBoxToModel();
    showToast(t('Đã loại bỏ file'), t('Đã xóa "{0}" khỏi view và các danh sách.', [source.name]), 'success');
};

// Material dùng chung theo (loại, màu, độ trong suốt IFC); tái sử dụng cho hàng nghìn cấu kiện (giảm VRAM & draw call).
// Dùng cả khi đổi màu cấu kiện sau khi nạp (ví dụ sửa đường kính thép trong Pset).
export const getModelMaterial = (typeName, isRebar, colorHex, opacity = 1) => {
    const meshColor = new THREE.Color(colorHex);
    const isTransparent = opacity < 0.99;
    const matKey = `${typeName}_${meshColor.getHexString()}_${opacity.toFixed(2)}`;
    let material = materialCache.get(matKey);
    if (!material) {
        material = new THREE.MeshStandardMaterial({
            color: meshColor,
            opacity: opacity,
            transparent: isTransparent,
            roughness: isRebar ? 0.35 : 0.6,
            metalness: isRebar ? 0.45 : 0.08,
            side: THREE.DoubleSide,
            depthWrite: !isTransparent,
            clippingPlanes: isCropBoxActive.value ? clippingPlanes : null
        });
        material.wireframe = isWireframe.value;
        materialCache.set(matKey, material);
    }
    const activeClippingPlanes = isCropBoxActive.value ? clippingPlanes : null;
    if (material.clippingPlanes !== activeClippingPlanes) {
        material.clippingPlanes = activeClippingPlanes;
        material.needsUpdate = true;
    }
    applyModelOpacityToMaterial(material);
    return material;
};

export const createThreeMeshFromIfc = (modelID, expressID, typeName, isRebar, placedGeometry, metaAttrs) => {
    const geometryData = rt.ifcAPI.GetGeometry(modelID, placedGeometry.geometryExpressID);
    const verts = rt.ifcAPI.GetVertexArray(geometryData.GetVertexData(), geometryData.GetVertexDataSize());
    const indices = rt.ifcAPI.GetIndexArray(geometryData.GetIndexData(), geometryData.GetIndexDataSize());

    if (verts.length === 0 || indices.length === 0) {
        geometryData.delete();
        return null;
    }

    const vertexCount = verts.length / 6;
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);

    for (let i = 0; i < vertexCount; i++) {
        positions[i * 3] = verts[i * 6];
        positions[i * 3 + 1] = verts[i * 6 + 1];
        positions[i * 3 + 2] = verts[i * 6 + 2];

        normals[i * 3] = verts[i * 6 + 3];
        normals[i * 3 + 4] = verts[i * 6 + 4];
        normals[i * 3 + 5] = verts[i * 6 + 5];
    }

    const bufferGeo = new THREE.BufferGeometry();
    bufferGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    bufferGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    bufferGeo.setIndex(new THREE.BufferAttribute(indices, 1));
    geometryData.delete();

    bufferGeo.computeVertexNormals();
    bufferGeo.computeBoundsTree();

    // LẤY MÀU SẮC CHUẨN XÁC:
    let assignedColorHex;
    if (isRebar) {
        let dia = metaAttrs.diameter;
        if (!dia) {
            bufferGeo.computeBoundingBox();
            const bSize = bufferGeo.boundingBox.getSize(new THREE.Vector3());
            const sorted = [bSize.x, bSize.y, bSize.z].sort((a,b)=>a-b);
            dia = parseDiameterMm(sorted[0]);
            if (dia < 4 || dia > 60) dia = 16;
        }
        dia = Math.round(dia);
        assignedColorHex = getRebarColorByDiameter(dia);
        metaAttrs.diameter = dia;
    } else {
        assignedColorHex = ENTITY_DEFAULT_COLORS[typeName] || '#78716c';
    }

    const rawColor = placedGeometry.color;
    const opacity = rawColor?.w < 0.98 ? rawColor.w : 1.0;
    const material = getModelMaterial(typeName, isRebar, assignedColorHex, opacity);

    const mesh = new THREE.Mesh(bufferGeo, material);
    const matrix = new THREE.Matrix4();
    matrix.fromArray(placedGeometry.flatTransformation);
    // Dời gốc tương đối theo cấu kiện đầu tiên (tính bằng double) để tránh mất chính xác float32 khi model ở xa gốc tọa độ
    if (!rt.modelRebaseOrigin) rt.modelRebaseOrigin = new THREE.Vector3(matrix.elements[12], matrix.elements[13], matrix.elements[14]);
    matrix.elements[12] -= rt.modelRebaseOrigin.x;
    matrix.elements[13] -= rt.modelRebaseOrigin.y;
    matrix.elements[14] -= rt.modelRebaseOrigin.z;
    mesh.applyMatrix4(matrix);

    mesh.userData = {
        expressID: expressID,
        meshKey: createMeshKey(metaAttrs.sourceId, expressID),
        sourceId: metaAttrs.sourceId || null,
        sourceModelID: metaAttrs.sourceModelID ?? null,
        sourceFileName: metaAttrs.sourceFileName || '',
        sourceVisible: true,
        type: typeName,
        schemaType: metaAttrs.schemaType || typeName,
        isRebar: isRebar,
        name: metaAttrs.name || t('Cấu kiện #{0}', [expressID]),
        tag: metaAttrs.tag || '',
        objectType: metaAttrs.objectType || '',
        description: metaAttrs.description || '',
        diameter: metaAttrs.diameter || 0,
        colorByDiameter: isRebar ? assignedColorHex : '',
        originalMaterial: material,
        ifcOpacity: opacity,
        isFaulty: false
    };

    return mesh;
};

export const checkIfFaultyRebar = (mesh) => {
    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const minDim = Math.min(size.x, size.y, size.z);
    return (maxDim < 0.01 || maxDim > 25.0 || minDim < 0.003);
};

export const centerModelByBoundingBox = () => {
    rt.modelGroup.updateWorldMatrix(true, true);
    const inverseModelMatrix = rt.modelGroup.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    rt.modelGroup.children.forEach(mesh => {
        if (!mesh.isMesh || !mesh.geometry) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        if (!mesh.geometry.boundingBox) return;
        const toModelLocal = inverseModelMatrix.clone().multiply(mesh.matrixWorld);
        box.union(mesh.geometry.boundingBox.clone().applyMatrix4(toModelLocal));
    });
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    rt.modelGroup.position.set(-center.x, -box.min.y, -center.z);
    rt.modelOffset.set(-center.x, -box.min.y, -center.z);
    updateTransportScene();
};

export const clearCurrentModel = () => {
    resetHistory();
    // File mới mở dùng lại màu mặc định (không giữ bảng màu theo nhóm của model cũ)
    groupColorScheme.value = '';
    clearClashResults();
    clearAllDimensions();
    clearSelection();
    resetTransportState();
    rt.hoveredMesh = null;
    hoveredType.value = '';
    deletedItems.value = [];
    pendingDeletedExpressIDs.clear();
    manuallyHiddenExpressIDs.clear();
    exportListVersion.value++;

    // Nhãn thông tin nằm trên sàn của mô hình mẫu
    if (rt.sampleInfoLabel) {
        rt.sampleInfoLabel.parent?.remove(rt.sampleInfoLabel);
        rt.sampleInfoLabel.geometry.dispose();
        rt.sampleInfoLabel.material.map?.dispose();
        rt.sampleInfoLabel.material.dispose();
        rt.sampleInfoLabel = null;
    }

    while (rt.modelGroup.children.length > 0) {
        const child = rt.modelGroup.children[0];
        if (child === edgesGroup || child === batchGroup || child === overlayGroup) {
            rt.modelGroup.remove(child);
            continue;
        }
        if (child.geometry) child.geometry.dispose();
        rt.modelGroup.remove(child);
    }

    while (edgesGroup.children.length > 0) {
        const edgeLine = edgesGroup.children[0];
        if (edgeLine.geometry) edgeLine.geometry.dispose();
        edgesGroup.remove(edgeLine);
    }
    rt.modelGroup.add(edgesGroup);
    rt.modelGroup.add(batchGroup);
    rt.modelGroup.add(overlayGroup);
    rebuildBatches();

    rt.modelGroup.position.set(0, 0, 0);
    rt.modelOffset.set(0, 0, 0);
    rt.modelRebaseOrigin = null;
    syncDimensionsToModelFrame();
    stats.meshes = 0;
    stats.rebarCount = 0;
    faultyCount.value = 0;
    allGroups.pos = [];
    allGroups.name = [];
    allGroups.objectType = [];
    allGroups.entity = [];
};
