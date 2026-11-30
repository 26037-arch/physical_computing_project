// 최종 산출물: V5H 로봇 3D (v5/video 의 Robot3D·Cube3D 를 그대로 씀) + 큐브. 정지판은 섞은 직후 자세,
// 움직이는 버전은 lib/loop.js 의 동작(시드 1 풀이 첫 수, mechanism.js 순서·시간)을 따른다.
import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import { useLayoutEffect } from 'react';
import { Cube3D } from '../../../video/src/components/Cube3D.jsx';
import { CUBE_BASIS, Robot3D } from '../../../video/src/components/Robot3D.jsx';

const FOV = 26;
export const camPos = (c) => {
  const az = (c.az * Math.PI) / 180;
  const el = (c.el * Math.PI) / 180;
  return [c.target[0] + c.dist * Math.cos(el) * Math.sin(az), c.target[1] + c.dist * Math.cos(el) * Math.cos(az), c.target[2] + c.dist * Math.sin(el)];
};

const CameraRig = ({ cam }) => {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.up.set(0, 0, 1);
    camera.position.set(...camPos(cam));
    camera.lookAt(...cam.target);
    camera.updateProjectionMatrix();
  });
  return null;
};

export const RobotView = ({ width, height, pose, az = -34 }) => {
  const cam = { az, el: 18, dist: 620, target: [0, -48, -14] };
  const c = pose.cube;
  let cube = <Cube3D stickers={pose.stickers} move={c.move || null} t={c.t || 0} />;
  if (c.spin) cube = <group rotation={[0, c.spin, 0]}>{cube}</group>;
  if (c.flip != null) {
    // 앞 아래 모서리 둘레로 x' (앞면이 아래로), 경사면을 따라 뒤로 slide 칸 (Solve.jsx 와 같음)
    cube = (
      <group position={[0, -1.5, 1.5 - c.slide]}>
        <group rotation={[c.flip, 0, 0]}><group position={[0, 1.5, -1.5]}>{cube}</group></group>
      </group>
    );
  }
  return (
    <ThreeCanvas width={width} height={height} camera={{ fov: FOV, near: 5, far: 4000, position: camPos(cam), up: [0, 0, 1] }}>
      <CameraRig cam={cam} />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={['#ffffff', '#4a5060', 0.9]} position={[0, 0, 400]} />
      <directionalLight position={[-150, 250, 400]} intensity={2.1} />
      <directionalLight position={[300, -200, 150]} intensity={0.7} />
      <directionalLight position={[0, -300, -80]} intensity={0.35} />
      <Robot3D pose={pose} hoodOpacity={0.35}>
        <group quaternion={CUBE_BASIS.quaternion} scale={CUBE_BASIS.scale}>{cube}</group>
      </Robot3D>
    </ThreeCanvas>
  );
};
