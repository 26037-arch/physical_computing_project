// tools/host_sketch_v5/state_test.cpp — Cube::setFacelets 호스트 검사 (tools/check_merged_sketch_v5.sh 단계 f 가 부른다).
//  1. 왕복: 시드 1..200 의 20수 섞기 + 길이 1..60 무작위 수열 200개 → facelets → 새 Cube.setFacelets → cp/co/ep/eo 같음
//  2. 실패: 길이·글자·가운데·색 개수·없는 조각·코너 비틀기·엣지 뒤집기·두 조각 바꾸기(패리티) → false, 이유 번호 일치, 상태 그대로
// 실패가 하나라도 있으면 종료코드 1.
#include <Arduino.h>
#include "cube.h"

HardwareSerial Serial;
static uint64_t clockUs = 0;
void hostAdvance(uint64_t us) { clockUs += us; }
uint32_t millis() { return (uint32_t)(clockUs / 1000); }
uint32_t micros() { return (uint32_t)clockUs; }
int HardwareSerial::available() { return 0; }
int HardwareSerial::read() { return -1; }

static int bad = 0;

static bool same(const Cube& a, const Cube& b) {
  return !memcmp(a.cp, b.cp, 8) && !memcmp(a.co, b.co, 8) && !memcmp(a.ep, b.ep, 12) && !memcmp(a.eo, b.eo, 12);
}

static void roundTrip(const Cube& c, const char* tag, uint32_t k) {
  char fc[55];
  c.facelets(fc);
  Cube d;
  uint8_t err = 99;
  if (!d.setFacelets(fc, &err) || err != FACELET_OK || !same(c, d)) { printf("FAIL roundtrip %s %u err=%u %s\n", tag, k, err, fc); bad++; }
}

// 기대 이유 번호로 실패해야 하고, 실패한 Cube 는 바뀌지 않아야 한다
static void expectFail(const char* s, uint8_t want, const char* tag) {
  Cube d;
  d.move(0);
  Cube before = d;
  uint8_t err = 0;
  bool ok = d.setFacelets(s, &err);
  if (ok || err != want || !same(d, before)) { printf("FAIL %s: ok=%d err=%u want=%u\n", tag, ok, err, want); bad++; }
  else printf("  ok   %-26s err=%u\n", tag, err);
}

static void swapCh(char* s, int a, int b) { char t = s[a]; s[a] = s[b]; s[b] = t; }

int main() {
  // 1. 왕복
  uint8_t seq[64];
  for (uint32_t seed = 1; seed <= 200; seed++) {
    Cube c;
    scrambleSeq(seed, seq, 20);
    c.apply(seq, 20);
    roundTrip(c, "seed", seed);
  }
  uint32_t x = 12345;
  for (uint32_t k = 0; k < 200; k++) {
    x ^= x << 13; x ^= x >> 17; x ^= x << 5;
    uint8_t n = 1 + x % 60;
    Cube c;
    for (uint8_t i = 0; i < n; i++) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; c.move(x % 18); }
    roundTrip(c, "random", k);
  }
  { Cube c; roundTrip(c, "solved", 0); }
  printf("roundtrip: 401 states checked\n");

  // 2. 실패 케이스 (섞인 상태 하나를 바탕으로 고친다)
  Cube base;
  scrambleSeq(1, seq, 20);
  base.apply(seq, 20);
  char fc[55], s[64];
  base.facelets(fc);

  strcpy(s, fc); s[53] = 0;                     expectFail(s, FACELET_ERR_LENGTH, "length 53");
  strcpy(s, fc); strcat(s, "U");                expectFail(s, FACELET_ERR_LENGTH, "length 55");
  expectFail("", FACELET_ERR_LENGTH, "empty");
  strcpy(s, fc); s[0] = 'X';                    expectFail(s, FACELET_ERR_CHAR, "bad char X");
  strcpy(s, fc); s[0] = 'u';                    expectFail(s, FACELET_ERR_CHAR, "lowercase u");
  strcpy(s, fc); swapCh(s, 4, 13);              expectFail(s, FACELET_ERR_CENTER, "centers U<->R");
  strcpy(s, fc); s[0] = (s[0] == 'U') ? 'R' : 'U'; expectFail(s, FACELET_ERR_COUNT, "color count");
  // 같은 코너 위치의 두 스티커 바꾸기 = 거울상 → 없는 조각
  strcpy(s, fc); swapCh(s, 8, 9);               expectFail(s, FACELET_ERR_CORNER, "corner mirror (swap 2)");
  // 코너 하나 비틀기 (세 스티커 회전)
  strcpy(s, fc); { char t = s[8]; s[8] = s[9]; s[9] = s[20]; s[20] = t; } expectFail(s, FACELET_ERR_TWIST, "corner twist");
  // 엣지 하나 뒤집기
  strcpy(s, fc); swapCh(s, 5, 10);              expectFail(s, FACELET_ERR_FLIP, "edge flip");
  // 두 엣지 바꾸기 (UR <-> UF 위치의 스티커 쌍 통째로) = 순열 패리티 불일치
  strcpy(s, fc); swapCh(s, 5, 7); swapCh(s, 10, 19); expectFail(s, FACELET_ERR_PARITY, "edge swap (parity)");
  // 두 코너 바꾸기 (URF <-> UFL, 방향 유지) = 패리티 불일치
  strcpy(s, fc); swapCh(s, 8, 6); swapCh(s, 9, 18); swapCh(s, 20, 38); expectFail(s, FACELET_ERR_PARITY, "corner swap (parity)");
  // 풀린 상태에서 두 엣지의 옆면 스티커 바꾸기: UR 자리 = U+F, UF 자리 = U+R → 두 엣지 교환 → 패리티
  { Cube z; z.facelets(s); swapCh(s, 10, 19); expectFail(s, FACELET_ERR_PARITY, "solved: UR<->UF stickers"); }
  // 풀린 상태에서 UF 의 F <-> FR 의 R: UF 자리 = U+R (UR 과 중복) → 중복 조각
  { Cube z; z.facelets(s); swapCh(s, 19, 12); expectFail(s, FACELET_ERR_DUP_EDGE, "solved: UF=U+R dup edge"); }
  // 풀린 상태에서 URF 의 R <-> UFL 의 L: URF 자리 = U+L+F, UFL 자리 = U+F+R → 거울상 → 없는 조각
  { Cube z; z.facelets(s); swapCh(s, 9, 38); expectFail(s, FACELET_ERR_CORNER, "solved: corner mirror"); }
  // 풀린 상태에서 U 엣지 스티커 <-> R 엣지 스티커 (색 개수는 맞음): UR 자리 = R+R → 없는 조각
  { Cube z; z.facelets(s); swapCh(s, 5, 12); expectFail(s, FACELET_ERR_EDGE, "solved: edge R+R"); }
  // 풀린 상태에서 UFL 자리를 URF 조각(U,R,F)으로 칠하고 엣지 스티커 하나(UR 의 R → L)로 색 개수를 맞춤 → 중복 코너
  { Cube z; z.facelets(s); s[18] = 'R'; s[38] = 'F'; s[10] = 'L'; expectFail(s, FACELET_ERR_DUP_CORNER, "solved: dup corner"); }
  printf(bad ? "FAIL: %d\n" : "PASS f: setFacelets roundtrip + failure cases\n", bad);
  return bad ? 1 : 0;
}
