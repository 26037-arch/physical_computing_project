const fs = require('fs'); let s = fs.readFileSync('app.js', 'utf8');
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) throw new Error('count ' + n + ' for: ' + a.slice(0, 80)); s = s.replace(a, b); }
rep("B0: 2.5, TUP: 0.10, TDN: 0.16, HOLD: 0.10,", "B0: 6.0, TUP: 0.10, TDN: 0.14, HOLD: 0.10,");
rep(`//   어디에 떨어져도 같은 자리로 돌아온다 → 뒤집기 오차가 누적되지 않는다. (β0 2.5° ≈ 경사 2.5 mm: 마찰·손실 없는
//   상한 추정 1.3 mm 의 약 2배로 보이게 키움)`, `//   어디에 떨어져도 같은 자리로 돌아온다 → 뒤집기 오차가 누적되지 않는다. (β0 6° = 경사 위 6 mm 는 보이도록 고른
//   오차 예시: 착지 운동량만으로는 마찰·손실 없이 1.3 mm 정도. 경사 높이 12.9 mm 안의 오차는 같은 원리로 돌아온다)`);
// 카메라: 낙하 전부터 가까이
rep("ck = eio(lin(v, FL.VA - 0.15, FL.VA + 1.0)) * (1 - eio(lin(v, FL.VB - 1.1, FL.VB + 0.15)));", "ck = eio(lin(v, FL.VA - 0.7, FL.VA + 0.3)) * (1 - eio(lin(v, FL.VB - 1.1, FL.VB + 0.15)));");
rep("const tg = new THREE.Vector3(0, 14, 17).applyMatrix4(L2W), cl = { az: -188, el: 9, dist: 300, tx: tg.x, ty: tg.y, tz: tg.z, ox: 0, oy: 30 };",
    "const tg = new THREE.Vector3(0, 20, 16).applyMatrix4(L2W), cl = { az: -196, el: 8, dist: 215, tx: tg.x, ty: tg.y, tz: tg.z, ox: 0, oy: 25 };");
// 원래 자리 윤곽
rep("RB.arrow2 = makeStraightArrow(0x7fe8c8);", `RB.arrow2 = makeStraightArrow(0x7fe8c8);
  RB.ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(57, 57, 57)), new THREE.LineBasicMaterial({ color: 0x9ff0d4, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  RB.ghost.renderOrder = 5; cubeRoot.add(RB.ghost);`);
rep("    setStraight(ka, new THREE.Vector3(-31.5,", `    const kg = win(v, vOf(FL.tLand - 0.05), vOf(FL.tSeat + FL.HOLD * 0.8), 0.35, 0.5); RB.ghost.material.opacity = 0.75 * kg; RB.ghost.visible = kg > 0.001;
    setStraight(ka, new THREE.Vector3(-31.5,`);
fs.writeFileSync('app.js', s); console.log('ok');
