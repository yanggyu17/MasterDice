# 🎲 Master Dice

딜러와 1:1로 겨루는 웹 주사위 게임. 구글 로그인 + 리더보드 + 등급 시스템 포함.

## 로컬에서 바로 하기

`index.html`을 브라우저로 열면 바로 플레이할 수 있습니다.
Firebase 설정 전에는 **로컬 모드**로 동작합니다:

- 코인은 브라우저(localStorage)에 저장됩니다.
- 로그인/리더보드는 비활성화됩니다.

> ES모듈이 아닌 일반 스크립트라 `file://`로 열어도 게임은 동작합니다.
> 단, 구글 로그인은 반드시 `http(s)` 환경(아래 배포)에서만 됩니다.

## ☁️ 클라우드 배포 (구글 로그인 + 리더보드)

### 1. Firebase 프로젝트 만들기
1. https://console.firebase.google.com 에서 **프로젝트 생성**
2. **빌드 → Authentication → 시작하기 → Google** 로그인 공급자 사용 설정
3. **빌드 → Firestore Database → 데이터베이스 만들기** (프로덕션 모드)
4. **프로젝트 설정(⚙️) → 내 앱 → 웹 앱 추가(</>)** 로 웹 앱 등록 후,
   표시되는 `firebaseConfig` 값을 복사

### 2. 설정값 넣기
`backend.js` 상단의 `firebaseConfig`를 방금 복사한 값으로 교체합니다.

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef",
};
```
> 이 값들은 웹 클라이언트에 공개되는 값이라 노출되어도 안전합니다.
> 실제 보안은 아래 Firestore 규칙과 승인된 도메인으로 관리됩니다.

### 3. 배포하기 (Firebase Hosting)
```bash
npm install -g firebase-tools
firebase login
firebase use --add          # 위에서 만든 프로젝트 선택
firebase deploy             # hosting + firestore 규칙 함께 배포
```
배포가 끝나면 `https://<project>.web.app` 주소가 나옵니다. 친구들에게 공유하세요!

### 4. 구글 로그인 도메인 승인
`Authentication → Settings → 승인된 도메인`에 배포 도메인
(`<project>.web.app`)이 들어있는지 확인합니다. (보통 자동 등록됩니다.)

## 데이터 구조 (Firestore)

`players/{uid}` 문서 한 개당 플레이어 한 명:

| 필드 | 설명 |
|------|------|
| `coins` | 보유 코인 (일반 리더보드 정렬 기준) |
| `challengeBest` | 챌린지 모드 최고 점수 (챌린지 리더보드 정렬 기준) |
| `name` | 구글 표시 이름 |
| `photo` | 프로필 사진 URL |
| `updatedAt` | 마지막 저장 시각 |

- **일반 리더보드**: `coins` 내림차순 상위 10명
- **챌린지 리더보드**: `challengeBest` 내림차순 상위 10명

## 게임 모드

- **🎯 일반 모드**: 지속 코인으로 무한 플레이. 코인 수로 등급이 결정됩니다.
- **🏁 챌린지 모드**: 100점으로 시작해 10라운드 동안 최고 점수에 도전. 규칙은 동일하며, 10라운드 종료 시 최종 점수가 최고 기록이면 챌린지 리더보드에 등록됩니다.

> 두 리더보드 모두 `players` 컬렉션의 단일 필드 정렬이라 별도 복합 색인이 필요 없습니다.

## 등급표

| 등급 | III | II | I |
|------|-----|-----|-----|
| 브론즈 | 100 | 200 | 400 |
| 실버 | 500 | 1,000 | 2,000 |
| 골드 | 3,000 | 6,000 | 12,000 |
| 플래티넘 | 15,000 | 30,000 | 60,000 |
| 에메랄드 | 90,000 | 180,000 | 360,000 |
| 다이아 | 500,000 | 1,000,000 | 2,000,000 |
| 마스터 | 3,000,000 | 6,000,000 | 12,000,000 |

## ⚠️ 치팅 관련

코인은 브라우저에서 계산해 저장하므로 개발자도구로 조작이 가능합니다.
친구끼리 재미로 하는 용도에 맞춰 클라이언트 저장 방식을 사용했습니다.
엄격한 방지가 필요하면 Cloud Functions에서 주사위/정산을 서버 검증하도록
확장해야 합니다.

## 파일 구성

| 파일 | 역할 |
|------|------|
| `index.html` | 화면 구조 |
| `style.css` | 스타일 |
| `script.js` | 게임 로직 + 로그인/저장/리더보드 연동 |
| `tiers.js` | 등급 계산 |
| `backend.js` | Firebase 초기화 및 API |
| `firebase.json` | Hosting/Firestore 배포 설정 |
| `firestore.rules` | DB 보안 규칙 |
