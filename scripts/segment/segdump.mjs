// node segdump.mjs out.json file1 file2 ...
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const W = require('C:/Users/Thuc.Hoang/OneDrive/Coding/HTML_7_IFC_editor/node_modules/web-ifc/web-ifc-api-node.js');
const [out, ...files] = process.argv.slice(2);
const api = new W.IfcAPI(); await api.Init();
const rows = [];
for (const file of files) {
  const sid = file.split(/[\/]/).pop().slice(10, 14);
  const id = api.OpenModel(new Uint8Array(fs.readFileSync(file)));
  const props = new Map();
  const rels = api.GetLineIDsWithType(id, W.IFCRELDEFINESBYPROPERTIES);
  for (let r = 0; r < rels.size(); r++) {
    const rel = api.GetLine(id, rels.get(r), false); const ps = api.GetLine(id, rel.RelatingPropertyDefinition.value, false);
    if (!ps.HasProperties) continue;
    const o = {};
    for (const h of ps.HasProperties) { const pr = api.GetLine(id, h.value, false); if (pr.NominalValue) o[pr.Name.value] = pr.NominalValue.value; }
    for (const ob of rel.RelatedObjects) props.set(ob.value, Object.assign(props.get(ob.value) || {}, o));
  }
  const acc = new Map(); const A = (+process.env.ANG || 112.7)*Math.PI/180, cu = Math.cos(A), su = Math.sin(A);
  api.StreamAllMeshes(id, (mesh) => {
    const eid = mesh.expressID; let b = acc.get(eid);
    if (!b) acc.set(eid, b = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], g: [] });
    const g = mesh.geometries;
    for (let k = 0; k < g.size(); k++) {
      const pg = g.get(k); const geo = api.GetGeometry(id, pg.geometryExpressID);
      const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize()); const m = pg.flatTransformation; const gg = [1e9,-1e9,1e9,-1e9,1e9,-1e9]; b.g.push(gg);
      for (let q = 0; q < v.length; q += 6) {
        const x = v[q], y = v[q + 1], z = v[q + 2];
        const p = [m[0]*x+m[4]*y+m[8]*z+m[12], -(m[2]*x+m[6]*y+m[10]*z+m[14]), m[1]*x+m[5]*y+m[9]*z+m[13]];
        for (let i = 0; i < 3; i++) { if (p[i] < b.min[i]) b.min[i] = p[i]; if (p[i] > b.max[i]) b.max[i] = p[i]; } const U = p[0]*cu+p[1]*su, V = -p[0]*su+p[1]*cu; if (U<gg[0]) gg[0]=U; if (U>gg[1]) gg[1]=U; if (V<gg[2]) gg[2]=V; if (V>gg[3]) gg[3]=V; if (p[2]<gg[4]) gg[4]=p[2]; if (p[2]>gg[5]) gg[5]=p[2];
      }
      geo.delete();
    }
  });
  for (const [eid, b] of acc) {
    const line = api.GetLine(id, eid);
    rows.push({ f: sid, eid, t: api.GetLineType(id, eid) === W.IFCREINFORCINGBAR ? 'bar' : 'proxy', name: line.Name?.value ?? '', ot: line.ObjectType?.value ?? null, d: line.NominalDiameter?.value, p: props.get(eid) || {}, min: b.min.map(v => +v.toFixed(3)), max: b.max.map(v => +v.toFixed(3)), g: b.g.map(a => a.map(v => +v.toFixed(3))) });
  }
  api.CloseModel(id);
}
fs.writeFileSync(out, JSON.stringify(rows));
console.log('rows', rows.length);
