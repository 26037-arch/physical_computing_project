// V5H 로봇 3D 모델: models/robot_v5h/assembly_web.json (v5/assembly_web 과 같은 데이터, 단위 mm, Z 위, 앞 = +Y)
// 움직이는 무리만 나눈다: 홀더(컵) = 컵 축 둘레 회전, 후드 = motion.hood 축 둘레 회전, 리프터 = 기울어진 축을 따라 이동.
// 실제 크랭크·링크 각은 계산하지 않는다 (단순화: 크랭크·링크는 고정, 리프터만 직선 이동).
import { useMemo } from 'react';
import * as THREE from 'three';
import web from '../../../../models/robot_v5h/assembly_web.json';
import params from '../../../../models/robot_v5h/kinematic_checks.json';

const P = params.parameters;
export const TILT = (web.tilt_deg * Math.PI) / 180;
// 기울어진 국소 축 → 월드 (x 축 둘레 +tilt)
export const localToWorld = (v) => new THREE.Vector3(v[0], v[1] * Math.cos(TILT) - v[2] * Math.sin(TILT), v[1] * Math.sin(TILT) + v[2] * Math.cos(TILT));
export const CUP_AXIS = localToWorld([0, 0, 1]).normalize();
const LIFT_DIR_LOCAL = [0, -Math.sin((P.lift_dir_deg * Math.PI) / 180), Math.cos((P.lift_dir_deg * Math.PI) / 180)]; // 위 + 뒤 lift_dir_deg
export const LIFT_DIR = localToWorld(LIFT_DIR_LOCAL).normalize();
export const LIFT_STROKE = P.lift_stroke_mm;
export const HOOD_DEG = { CLOSE: web.motion.hood.close_deg, OPEN: web.motion.hood.open_deg, FLIP: P.hood_flip_deg, LOAD: P.hood_load_deg };
export const CUBE_PART = web.parts.find((p) => p.inst === 'CUBE');

const toMatrix = (m) => new THREE.Matrix4().fromArray(m);
function meshGeometry(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.positions, 3));
  g.setIndex(m.indices);
  return g;
}
function pieceGeometry(p) {
  if (p.finished_mesh) return meshGeometry(p.finished_mesh);
  const shape = new THREE.Shape(p.outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const h of p.holes) {
    const path = new THREE.Path();
    path.absarc(h.c[0], h.c[1], h.d / 2, 0, Math.PI * 2, true);
    shape.holes.push(path);
  }
  for (const c of p.cutouts) shape.holes.push(new THREE.Path(c.map(([u, v]) => new THREE.Vector2(u, v))));
  return new THREE.ExtrudeGeometry(shape, { depth: web.thickness || 3, bevelEnabled: false, curveSegments: 12 });
}
function partGeometry(p) {
  if (p.kind === 'mesh' && p.mesh) return meshGeometry(p.mesh);
  if (p.kind === 'box' && p.size) return new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
  return new THREE.BufferGeometry();
}
function finish(g, matrix) {
  g.applyMatrix4(toMatrix(matrix));
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  flat.computeBoundingBox();
  return flat;
}

const MOVE_GROUP = (inst, group) => {
  if (group === 'holder' || /^COUPLER|^F03/.test(inst)) return 'holder';
  if (group === 'hood' || /^MG996R-HORN|^F04-W/.test(inst)) return 'hood';
  if (group === 'lifter' || /^PAD|^F08/.test(inst)) return 'lifter';
  return 'static';
};

// 폼보드(#f2f2ee)는 어두운 배경에서 너무 밝아 조금 낮춘다
const FOAM = '#c8cbd0';
let BUILT = null;
export function robotParts() {
  if (BUILT) return BUILT;
  const out = [];
  for (const p of web.pieces) {
    const geom = finish(pieceGeometry(p), p.matrix);
    out.push({ inst: p.inst, geom, edges: new THREE.EdgesGeometry(geom, 30), color: FOAM, move: MOVE_GROUP(p.inst, p.group), box: geom.boundingBox });
  }
  for (const p of web.parts) {
    if (p.inst === 'CUBE') continue;
    const geom = finish(partGeometry(p), p.matrix);
    out.push({ inst: p.inst, geom, edges: null, color: p.color || '#a0a6ad', move: MOVE_GROUP(p.inst, ''), box: geom.boundingBox });
  }
  BUILT = out;
  return out;
}
export const partBox = (inst) => {
  const b = robotParts().find((x) => x.inst === inst);
  return b ? b.box : null;
};
export const groupBox = (pred) => {
  const box = new THREE.Box3();
  for (const b of robotParts()) if (pred(b)) box.union(b.box);
  return box;
};

const Part = ({ b, opacity }) => (
  <group>
    <mesh geometry={b.geom}>
      <meshStandardMaterial color={b.color} roughness={0.85} metalness={0.05} side={THREE.DoubleSide} transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1}
        polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
    </mesh>
    {b.edges ? (
      <lineSegments geometry={b.edges}>
        <lineBasicMaterial color="#3a3f48" transparent opacity={0.55 * opacity} />
      </lineSegments>
    ) : null}
  </group>
);

// 축(점 a, 방향 d) 둘레 각도 rad 회전 행렬
const aroundAxis = (a, d, ang) => {
  const T = new THREE.Matrix4().makeTranslation(a.x, a.y, a.z);
  const R = new THREE.Matrix4().makeRotationAxis(d, ang);
  const Ti = new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z);
  return T.multiply(R).multiply(Ti);
};

// pose: { cupRad, hoodDeg, lift (0..1) }, children = 큐브 (CUBE 자리 좌표계 안에 그려짐)
export const Robot3D = ({ pose, children, hoodOpacity = 1 }) => {
  const parts = useMemo(() => robotParts(), []);
  const hoodAxis = web.motion.hood;
  const hoodM = aroundAxis(new THREE.Vector3(...hoodAxis.axis_point_world), new THREE.Vector3(...hoodAxis.axis_dir_world).normalize(), ((pose.hoodDeg - hoodAxis.open_deg) * Math.PI) / 180);
  const cupM = aroundAxis(new THREE.Vector3(0, 0, 0), CUP_AXIS, pose.cupRad);
  const lift = LIFT_DIR.clone().multiplyScalar(LIFT_STROKE * pose.lift);
  const asProps = (m) => {
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    m.decompose(p, q, s);
    return { position: p.toArray(), quaternion: q.toArray() };
  };
  const cubeM = toMatrix(CUBE_PART.matrix);
  return (
    <group>
      {parts.filter((b) => b.move === 'static').map((b) => <Part key={b.inst} b={b} opacity={1} />)}
      <group {...asProps(cupM)}>{parts.filter((b) => b.move === 'holder').map((b) => <Part key={b.inst} b={b} opacity={1} />)}</group>
      <group {...asProps(hoodM)}>{parts.filter((b) => b.move === 'hood').map((b) => <Part key={b.inst} b={b} opacity={hoodOpacity} />)}</group>
      <group position={lift.toArray()}>{parts.filter((b) => b.move === 'lifter').map((b) => <Part key={b.inst} b={b} opacity={1} />)}</group>
      <group {...asProps(cubeM)}>{children}</group>
    </group>
  );
};

// 큐브 좌표계: 우리 Cube3D(x 오른쪽, y 위, z 앞, 칸 1) → CUBE 국소(x, y 앞·위, z 위·뒤) 로 19 mm 배율
//   Cube3D x(관객 기준 오른쪽) = 국소 −x, y(위) = 국소 z, z(앞) = 국소 y
export const CUBE_BASIS = (() => {
  const s = P.cube_mm / 3;
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-s, 0, 0), new THREE.Vector3(0, 0, s), new THREE.Vector3(0, s, 0));
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  m.decompose(p, q, sc);
  return { quaternion: q.toArray(), scale: sc.toArray() };
})();
