// Poster = 정지 포스터 (1프레임, scale 2 로 2428 × 3436 px = B4 @240 dpi), PosterLoop = 같은 배치의 24 s 루프 (30 fps)
import { Composition } from 'remotion';
import { Poster } from './Poster.jsx';
import { DUR, FPS } from './lib/loop.js';
import { H, W } from './theme.js';

const Still = () => <Poster mode="still" />;
const Loop = () => <Poster mode="loop" />;

export const Root = () => (
  <>
    <Composition id="Poster" component={Still} durationInFrames={1} fps={FPS} width={W} height={H} />
    <Composition id="PosterLoop" component={Loop} durationInFrames={DUR} fps={FPS} width={W} height={H} />
  </>
);
