const fs = require('fs'); let s = fs.readFileSync('app.js', 'utf8');
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) throw new Error('count ' + n + ' for: ' + a.slice(0, 80)); s = s.replace(a, b); }
rep("const tg = new THREE.Vector3(0, 20, 16).applyMatrix4(L2W), cl = { az: -196, el: 8, dist: 215, tx: tg.x, ty: tg.y, tz: tg.z, ox: 0, oy: 25 };",
    "const tg = new THREE.Vector3(0, 12, 22).applyMatrix4(L2W), cl = { az: -184, el: 4, dist: 265, tx: tg.x, ty: tg.y, tz: tg.z, ox: 0, oy: 0 };");
rep("  RB.ghost.renderOrder = 5; cubeRoot.add(RB.ghost);", `  RB.ghost.renderOrder = 5; cubeRoot.add(RB.ghost);
  RB.ghostF = new THREE.Mesh(new THREE.BoxGeometry(57, 57, 57), new THREE.MeshBasicMaterial({ color: 0x4fd1a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  RB.ghostF.renderOrder = 4; cubeRoot.add(RB.ghostF);`);
rep("RB.ghost.material.opacity = 0.75 * kg; RB.ghost.visible = kg > 0.001;", "RB.ghost.material.opacity = 0.95 * kg; RB.ghost.visible = kg > 0.001; RB.ghostF.material.opacity = 0.10 * kg; RB.ghostF.visible = kg > 0.001;");
rep("window.FLIPINFO = { tTop: FL.tTop,", "window.FLIPINFO = { vTop: vOf(FL.tTop), vLand: vOf(FL.tLand), vPeak: vOf(FL.tLand + FL.TUP), vSeat: vOf(FL.tSeat), tTop: FL.tTop,");
fs.writeFileSync('app.js', s); console.log('ok');
