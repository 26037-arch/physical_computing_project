// V5H 회전 기호 시험: 시리얼로 "R U R' U2 l" 처럼 넣으면 로봇이 실제로 그 면을 돌린다.
// 시리얼 모니터 115200, 줄 끝 Newline. 대소문자 무관(l = L). 시작 자세: 흰색 아래 · 초록 앞(장착 자세).
//   R U R' U2 ...  회전 기호 (U R F D L B, ' = 반시계, 2 = 180°)
//   x              뒤집기만 (앞면이 아래로)        y  컵째 돌리기만 (오른쪽 면이 앞으로)
//   h <deg>        후드 각도 직접                  t <deg>  리프터 각도 직접
//   v <us>         스텝 간격 바꾸기(기본 2000, 클수록 느리고 힘셈)
//   o              자세 초기화 (흰색 아래·초록 앞으로 다시 놓았을 때)      p  자세 출력
// 핀: STEP D2 · DIR D7 · EN D6 (A4988 1/4) · 후드 서보 D8 · 리프터 서보 D9 (v5/firmware/main 과 같음)
#include <Servo.h>

const uint8_t step_pin=2,dir_pin=7,en_pin=6,hood_pin=8,lift_pin=9;
const int steps_q=200;                   // 90° = 200 스텝 (200×1/4 마이크로스텝 = 800/바퀴)
unsigned int step_us=2000;               // 등속 스텝 간격(µs). 드드득 떨면 키운다: v 3000
const unsigned int start_us=6000;        // 출발·정지 때 스텝 간격 (가속 램프)
const int ramp_steps=60;                 // 가속·감속에 쓰는 스텝 수
const bool cw_level=LOW;                 // DIR LOW = 위에서 봐서 시계 (실물 확인 2026-12-01)
const int hood_open=70,hood_hold=140,hood_flip=120;   // 후드: 기준 70 · 위 두 층 누름 140 · 뒤집기 전 120
const int lift_rest=180,lift_flip=0;     // 리프터: 안정 180 · 뒤집기 0

Servo hood,lift;
int hood_now=hood_open,lift_now=lift_rest;
// ori[p] = 물리 위치 p(0 위,1 오른,2 앞,3 아래,4 왼,5 뒤)에 있는 논리 면(0 U,1 R,2 F,3 D,4 L,5 B)
uint8_t ori[6];
const char face_ch[]="URFDLB";

void ori_reset(){                        // 흰색(U) 아래 · 초록(F) 앞 = z2
  ori[0]=3; ori[1]=4; ori[2]=2; ori[3]=0; ori[4]=1; ori[5]=5;
}

void servo_to(Servo* sv,int* cur,int target){
  if(target<0) target=0;
  if(target>180) target=180;
  int d=1;
  if(target<*cur) d=-1;
  while(*cur!=target){ *cur+=d; sv->write(*cur); delay(6); }
  delay(120);
}

void cup(int quarters,bool cw){          // 컵 quarters×90°, cw = 위에서 봐서 시계
  if(cw) digitalWrite(dir_pin,cw_level);
  else digitalWrite(dir_pin,!cw_level);
  digitalWrite(en_pin,LOW);
  delayMicroseconds(10);
  long n=(long)steps_q*quarters;
  for(long i=0;i<n;i++){
    long edge=i;
    if(n-1-i<edge) edge=n-1-i;           // 시작·끝에서 가까운 쪽 거리
    unsigned int us=step_us;
    if(edge<ramp_steps) us=start_us-(long)(start_us-step_us)*edge/ramp_steps;   // 천천히 출발 → 등속 → 천천히 정지
    digitalWrite(step_pin,HIGH); delayMicroseconds(4);
    digitalWrite(step_pin,LOW); delayMicroseconds(us);
  }
  delay(150);
}

void spin(){                             // y: 오른쪽 면 → 앞
  servo_to(&hood,&hood_now,hood_open);
  uint8_t r=ori[1],f=ori[2],l=ori[4],b=ori[5];
  ori[2]=r; ori[4]=f; ori[5]=l; ori[1]=b;
  Serial.println(F("  SPIN y"));
  cup(1,true);
}

void flip(){                             // x': 앞면 → 아래
  servo_to(&hood,&hood_now,hood_flip);   // 후드 120 으로 내리고
  servo_to(&lift,&lift_now,lift_flip);   // 리프터 180 → 0 : 뒤집기
  delay(300);
  servo_to(&lift,&lift_now,lift_rest);   // 0 → 180 복귀
  servo_to(&hood,&hood_now,hood_open);   // 후드 70 복귀
  uint8_t u=ori[0],f=ori[2],d=ori[3],b=ori[5];
  ori[3]=f; ori[5]=d; ori[0]=b; ori[2]=u;
  Serial.println(F("  FLIP"));
}

void bring_down(uint8_t face){           // 그 면을 아래로
  uint8_t p=0;
  while(p<6&&ori[p]!=face) p++;
  if(p==3) return;                       // 이미 아래
  if(p==0){ flip(); flip(); return; }    // 위: 두 번
  if(p==2){ flip(); return; }            // 앞
  if(p==1){ spin(); flip(); return; }    // 오른쪽: y 로 앞에 → 뒤집기
  if(p==5){ spin(); spin(); flip(); return; }
  if(p==4){ spin(); spin(); spin(); flip(); return; }
}

void turn(uint8_t face,uint8_t k){       // k 0 = 시계, 1 = 180, 2 = 반시계 (그 면을 보고)
  bring_down(face);
  servo_to(&hood,&hood_now,hood_hold);   // 위 두 층 누름
  // 아래 면을 아래에서 봐서 시계 = 컵을 위에서 봐서 반시계
  if(k==0) cup(1,false);
  else if(k==1) cup(2,true);
  else cup(1,true);
  servo_to(&hood,&hood_now,hood_open);
  Serial.print(F("  TURN ")); Serial.print(face_ch[face]);
  if(k==1) Serial.println('2');
  else if(k==2) Serial.println('\'');
  else Serial.println();
}

int face_of(char c){
  c=toupper(c);
  for(int i=0;i<6;i++) if(face_ch[i]==c) return i;
  return -1;
}

void print_ori(){
  Serial.print(F("ori 위 오른 앞 아래 왼 뒤 = "));
  for(int i=0;i<6;i++){ Serial.print(face_ch[ori[i]]); Serial.print(' '); }
  Serial.print(F(" hood=")); Serial.print(hood_now);
  Serial.print(F(" lift=")); Serial.println(lift_now);
}

void run_line(String s){
  s.trim();
  if(s.length()==0) return;
  char c0=tolower(s.charAt(0));
  if(c0=='h'&&s.length()>1&&s.charAt(1)==' '){ servo_to(&hood,&hood_now,s.substring(2).toInt()); print_ori(); return; }
  if(c0=='t'&&s.length()>1&&s.charAt(1)==' '){ servo_to(&lift,&lift_now,s.substring(2).toInt()); print_ori(); return; }
  if(c0=='v'&&s.length()>1&&s.charAt(1)==' '){ step_us=s.substring(2).toInt(); if(step_us<600) step_us=600; Serial.print(F("step_us=")); Serial.println(step_us); return; }
  if(c0=='o'&&s.length()==1){ ori_reset(); print_ori(); return; }
  if(c0=='p'&&s.length()==1){ print_ori(); return; }
  int i=0,n=s.length();
  while(i<n){
    char c=s.charAt(i);
    if(c==' '||c==','){ i++; continue; }
    if(c=='x'||c=='X'){ flip(); i++; continue; }
    if(c=='y'||c=='Y'){ spin(); i++; continue; }
    int f=face_of(c);
    if(f<0){ Serial.print(F("ERR 모르는 기호: ")); Serial.println(c); return; }
    uint8_t k=0;
    if(i+1<n&&s.charAt(i+1)=='2'){ k=1; i++; }
    else if(i+1<n&&(s.charAt(i+1)=='\''||s.charAt(i+1)=='`')){ k=2; i++; }
    Serial.print(c); if(k==1) Serial.println('2'); else if(k==2) Serial.println('\''); else Serial.println();
    turn(f,k);
    i++;
  }
  Serial.println(F("DONE"));
  print_ori();
}

void setup(){
  Serial.begin(115200);
  pinMode(step_pin,OUTPUT); pinMode(dir_pin,OUTPUT); pinMode(en_pin,OUTPUT);
  digitalWrite(en_pin,LOW);              // A4988 켜짐
  hood.write(hood_now); lift.write(lift_now);   // attach 전에 정해 두면 90° 로 튀지 않는다
  hood.attach(hood_pin); lift.attach(lift_pin);
  ori_reset();
  Serial.println(F("READY  예: R U R' U2 l  |  x(뒤집기) y(컵 회전) h <deg> t <deg> v <us> o p"));
  print_ori();
}

void loop(){
  if(Serial.available()) run_line(Serial.readStringUntil('\n'));
}
