// content.mjs — 포스터에 나오는 모든 글자를 "조각(segment)" 목록으로 정의한다.
// 숫자는 facts(v5/poster/scripts/facts.mjs, 근거 파일에서 직접 읽음)에서만 오고, 그렇지 않은 숫자는 이유(ok)를 단다.
// data.mjs 가 이 결과를 src/generated/poster.json 으로 쓰고, React(Poster.jsx)는 그 JSON 의 글자만 그린다.
// check.mjs 는 같은 JSON 을 근거 파일과 대조한다 (렌더 전 데이터 단계).
//
// 조각 형식
//   'text'                      일반 글자 (숫자가 있으면 check 실패 — 부품·형식 이름 제외)
//   { t, fact }                 facts 값 그대로 (t === F[fact].v)
//   { t, ok }                   숫자가 들어가지만 근거가 정의·라벨인 글자 (ok = 이유)
//   { t, web }                  v5/web/index.html 의 버튼 이름
//   { t, lcd }                  main.ino 문자열 리터럴 (LCD 문구)
//   { t, mono: true }           고정폭 글자 (숫자 금지)
//   { b: [조각...] }            굵게
//   { br: true }                줄바꿈
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const REPO_URL = 'github.com/26037-arch/physical_computing_project';

export function buildContent(D, { remotionDir, webShot }) {
  const F = D.F;
  const f = (k) => { if (!F[k]) throw new Error('없는 fact: ' + k); return { t: F[k].v, fact: k }; };
  const ok = (t, why) => ({ t: String(t), ok: why });
  const web = (n) => ({ t: n, web: n });
  const lt = (s) => ({ t: s, lcd: s });
  const b = (...s) => ({ b: s });
  const mono = (t) => ({ t, mono: true });
  const br = { br: true };

  // 실물 사진 옵션: public/product.png 가 있으면 3D 렌더 대신 사진, 캡션은 public/product.txt
  const photo = existsSync(path.join(remotionDir, 'public', 'product.png'));
  const capTxt = path.join(remotionDir, 'public', 'product.txt');
  const photoCaption = photo && existsSync(capTxt) ? readFileSync(capTxt, 'utf8').trim() : '실물 사진';

  // 재배향 표 (mechanism.cpp REORIENT) — 그림 칸 순서는 기존 포스터와 같다
  const POSNAME = { U: '위', R: '오른쪽', F: '앞', D: '아래', L: '왼쪽', B: '뒤' };
  const reorient = ['D', 'F', 'U', 'R', 'B', 'L'].map((p) => ({ pos: p, name: POSNAME[p], ops: f('re' + p) }));

  // IDA* 찾은 크로스 경로 (마지막 한도의 goal → 루트)
  const last = D.bounds[D.bounds.length - 1].bound;
  const bl = D.trace.filter((t) => t.bound === last);
  const byId = new Map(bl.map((t) => [t.id, t]));
  const idaPath = [];
  for (let g = bl.find((t) => t.event === 'goal'); g; g = byId.get(g.parent)) idaPath.unshift({ id: g.id, bound: last, move: g.move, h: { t: String(g.h), trace: g.id, bound: last, kind: 'h' }, goal: g.event === 'goal' });

  const solution = D.algo.totals.solution.split(' ');
  const LOOP_MOVES = 4; // 움직이는 버전에서 로봇이 실제 동작으로 보여 주는 첫 수 개수

  return {
    photo,
    webShot,
    top: {
      left: [b('컴퓨터과학 ', ok('2', '과목명')), ' · 피지컬 컴퓨팅 수행평가'],
      right: [b(ok('1반 6팀', '반·팀 (제출 파일 이름)')), ' · ', ok('1103 김재혁', '학번'), ' · ', ok('1105 나준우', '학번')],
    },
    title: ['큐브 풀이 로봇'],
    lead: ['아두이노가 큐브를 ', b('직접 섞고'), ', 보드 안에서 ', b('CFOP'), ' 로 풀이를 계산해,', br,
      b(ok('스텝모터 1개와 서보 2개', '구동기 3 = 스텝모터 1 + 서보 2 (HARDWARE_V5 0절)')), '로 맞춘다'],
    stats: [
      { v: f('moves'), unit: '수', cap: ['풀이 (시드 ', f('seed'), ')'] },
      { v: f('sensors'), unit: '개', cap: ['센서'] },
      { v: f('fomaxT'), unit: 'mm', cap: ['포맥스 수작업'] },
    ],
    product: {
      head: ['최종 산출물'],
      caption: photo ? [ok(photoCaption, '사용자가 넣은 사진 캡션 (public/product.txt)')]
        : ['V5H 3D 모델(', mono('assembly_web.json'), ')을 Remotion 3D 로 직접 그림 · 큐브 = 시드 ', f('seed'), ' 섞은 상태'],
      loopCaption: ['시드 ', f('seed'), ' 풀이 첫 수 ', mono(solution.slice(0, LOOP_MOVES).join(' ')), ' — 기구 동작 그대로'],
      loopMoves: { t: solution.slice(0, LOOP_MOVES).join(' '), sol: LOOP_MOVES },
      rate: ok('×1', '실시간 재생 (mechanism.js durationMs)'),
      rewind: ok('되감기 ×3', '되감기 배율 (루프를 잇기 위한 연출)'),
    },
    fix: {
      head: ['안 될 때'],
      rows: [
        { k: [lt(D.lcd.bad[0])], v: ['배치를 잘못 칠했다 → 웹이 알려 주는 칸을 다시 칠하고 ', web('배치 보내기'), '.'] },
        { k: [lt('ABORTED')], v: ['장착 전이다 → ', web('후드 열기'), ' ', web('큐브 넣고 장착'), ' 부터.'] },
        { k: ['연결 안 됨'], v: ['USB 를 다시 꽂고 ', web('로봇 연결'), '.'] },
        { k: ['멈추기·걸림'], v: ['도는 중엔 버튼이 안 먹는다 → UNO ', b('RESET'), ' → 큐브를 꺼내 손으로 맞추고 다시 시작.'] },
        { k: ['전원'], warn: true, v: [b(f('vmot'), ' V 만 끄면 서보(', f('servoV'), ' V)는 계속 움직인다.')] },
      ],
    },
    usage: {
      head: ['사용 방법'],
      prep: [
        { k: ['준비'], v: [f('vmot'), ' V 어댑터 → 모터 · USB → ', b('노트북'), ' · ', f('servoV'), ' V 어댑터 → 서보. 컵의 홈이 뒤를 향하는지 본다.'] },
        { k: ['웹 열기'], v: ['노트북에서 ', mono('v5/web/index.html'), ' 더블클릭 (Chrome/Edge, 인터넷 불필요) → ', web('로봇 연결')] },
      ],
      steps: [
        { n: ok('1', '단계 번호'), title: ['칠하기'], text: ['큐브를 ', b('흰색 위 · 초록 앞'), '으로 들고 화면 안내대로 ', ok('6', '정의: 큐브 6면'), '면을 칠한다 → "검사 통과"'], shot: webShot },
        { n: ok('2', '단계 번호'), title: ['장착'], text: [web('후드 열기'), ' → 큐브를 ', b('흰색 아래 · 초록 앞'), '으로 컵에 넣고 ', web('큐브 넣고 장착')], lcd: D.lcd.loaded },
        { n: ok('3', '단계 번호'), title: ['보내기 · 풀기'], text: [web('배치 보내기'), ' → ', web('풀기'), ' → 계산 후 실행, 끝나면 ', lt(D.lcd.solved[0])], lcd: D.lcd.stateSet },
        { n: ok('4', '단계 번호'), title: ['꺼내기'], text: [web('꺼내기'), ' → 후드가 젖혀지면 큐브를 꺼낸다'], lcd: D.lcd.remove },
      ],
      again: [b('버튼만으로'), '(노트북 없을 때): ', b('길게(', f('longS'), ' s)'), ' = 장착·꺼내기 · ', b('짧게'), ' = 로봇이 직접 섞기 → 다시 ', b('짧게'), ' = 풀기'],
    },
    mech: {
      head: ['기구'], num: '①',
      parts: [
        { k: 'A', v: ['컵 스텝모터 — 아래 층 · 큐브 전체 회전'] },
        { k: 'B', v: ['후드 서보 — 위 두 층 붙잡기'] },
        { k: 'C', v: ['리프터 서보 — 앞으로 넘기기'] },
      ],
      reorient,
      text: ['층은 아래에서만 돈다 → 돌릴 면을 먼저 아래로 (', b('y'), ' 스핀 · ', b('FLIP'), ' 뒤집기).'],
    },
    cup: {
      head: ['회전 오차 보정'], num: '②',
      q: f('quarter'), fwd: f('turnFwd'), low: f('turnLow'), over: f('over'), back: f('back'), play: f('play'),
      axis: ['스텝'],
      goal: [ok('목표 90°', '정의: 한 수 = 90°')],
      start: [ok('0 에서 출발 (아래 생략) · 가로는 순서', '정의: 시작 위치 0')],
      text: ['센서 없이 매번 ', b('더 돌고 → 되돌리고 → 밀어'), ' 가운데로. 합은 항상 ', f('quarter'), ' 스텝이라 오차가 쌓이지 않는다.'],
    },
    ida: {
      head: ['CFOP · IDA*'], num: '③',
      bars: D.bounds.map((bd, i) => ({ label: [ok('한도 ', '라벨'), f('bound' + i)], visited: f('visited' + i), found: !!bd.goalFound, max: bd.visited })),
      found: ['찾음'], none: ['없음'],
      unit: ['탐색 노드'],
      treeHead: [' 탐색 트리'],
      bump: [ok('bound + 1', 'IDA* 반복마다 한도 +1 (solver.cpp bound++)')],
      legend: [['방문'], ['잘림 f > 한도'], ['찾은 크로스']],
      pathHead: ['찾은 크로스 — 원 = 남은 수의 하한 h'],
      path: idaPath,
      text: ['크로스를 IDA* 로 찾고(한도를 ', b(ok('1', 'bound++'), '씩 올려'), ' 다시) F2L·OLL·PLL 로 마무리 — 보드 안에서.'],
    },
    foot: {
      url: [ok(REPO_URL, '저장소 주소')],
      more: ['코드 · 회로 · 3D 모델 · 시리얼 명령 · 자세한 설명은 QR → 레포'],
      refs: ['참고: Tilted Twister · CUBOTino (기울어진 홀더·리프터 원리) · ', ok('Korf (1985)', '인용 연도'), ' IDA* · Lynch & Park, ', { t: 'Modern Robotics', i: true }, ' · Slocum ', ok('§3', '인용 절')],
    },
  };
}
