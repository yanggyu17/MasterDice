"use strict";

/* ===== Firebase 백엔드 =====
 * 아래 firebaseConfig 값을 본인 Firebase 프로젝트 값으로 채우면
 * 구글 로그인 + Firestore 리더보드가 자동으로 활성화된다.
 * 값이 비어(YOUR_...) 있으면 SDK를 불러오지 않고 '로컬 모드'로 동작한다.
 *   → README.md 참고
 */
const firebaseConfig = {
  apiKey: "AIzaSyBdjTXaHH56omWYn2SV1I_J2D_skbY-Lws",
  authDomain: "masterdice-a5931.firebaseapp.com",
  projectId: "masterdice-a5931",
  storageBucket: "masterdice-a5931.firebasestorage.app",
  messagingSenderId: "57865415789",
  appId: "1:57865415789:web:00cb1e256a70d5b5132364",
  measurementId: "G-ZJ04XG0JKM"
};

const FB_VERSION = "10.12.2";

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("스크립트 로드 실패: " + src));
    document.head.appendChild(s);
  });
}

const Backend = {
  // 설정이 채워져 있으면 클라우드 모드
  enabled: !String(firebaseConfig.apiKey).startsWith("YOUR_"),
  _auth: null,
  _db: null,
  _provider: null,

  // Firebase SDK 동적 로드 + 초기화. 로컬 모드면 false 반환.
  async init() {
    if (!this.enabled) return false;
    const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}`;
    await loadScript(`${base}/firebase-app-compat.js`);
    await Promise.all([
      loadScript(`${base}/firebase-auth-compat.js`),
      loadScript(`${base}/firebase-firestore-compat.js`),
    ]);
    // eslint-disable-next-line no-undef
    firebase.initializeApp(firebaseConfig);
    this._auth = firebase.auth();
    this._db = firebase.firestore();
    this._provider = new firebase.auth.GoogleAuthProvider();
    return true;
  },

  onUser(cb) {
    this._auth.onAuthStateChanged(cb);
  },
  signIn() {
    return this._auth.signInWithPopup(this._provider);
  },
  signOut() {
    return this._auth.signOut();
  },

  // 플레이어 문서 읽기
  async load(uid) {
    const snap = await this._db.collection("players").doc(uid).get();
    return snap.exists ? snap.data() : null;
  },
  // 플레이어 문서 저장(병합)
  save(uid, data) {
    return this._db.collection("players").doc(uid).set(data, { merge: true });
  },
  // 코인 상위 N명 (일반 모드 리더보드)
  async top(n) {
    const snap = await this._db
      .collection("players")
      .orderBy("coins", "desc")
      .limit(n)
      .get();
    return snap.docs.map((d) => Object.assign({ uid: d.id }, d.data()));
  },
  // ── 챌린지(일일 리셋) ──
  // 경로: challengeDaily/{date}/scores/{uid}. 날짜별 하위 컬렉션이라 매일 자동 초기화된다.
  _dailyCol(date) {
    return this._db.collection("challengeDaily").doc(date).collection("scores");
  },
  // 오늘 내 기록 읽기
  async loadDaily(uid, date) {
    const snap = await this._dailyCol(date).doc(uid).get();
    return snap.exists ? snap.data() : null;
  },
  // 오늘 내 기록 저장
  saveDaily(uid, date, data) {
    return this._dailyCol(date).doc(uid).set(data, { merge: true });
  },
  // 오늘 상위 N명 (챌린지 리더보드)
  async topDaily(date, n) {
    const snap = await this._dailyCol(date).orderBy("score", "desc").limit(n).get();
    return snap.docs.map((d) => Object.assign({ uid: d.id }, d.data()));
  },
};
