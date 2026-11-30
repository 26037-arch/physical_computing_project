// 가운데 3D 패널만 React 로 그린다. 나머지(칠하기·검사·시리얼)는 index.html 의 기존 스크립트 그대로.
// JetBrains Mono 는 @fontsource 로 번들한다 (네트워크 폰트 없음).
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import { createRoot } from 'react-dom/client';
import { View3D } from './View3D.jsx';

createRoot(document.getElementById('view3d')).render(<View3D />);
