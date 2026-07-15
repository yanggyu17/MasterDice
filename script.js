"use strict";

/* ===== 상태 ===== */
const START_COINS = 100;
const ROLL_MS = 700; // 주사위 구르는 시간
let coins = START_COINS;

/** 라운드별 데이터 */
let round = null;

/* ===== DOM ===== */
const el = {
  coins: document.getElementById("coins"),
  dealerDice: document.getElementById("dealerDice"),
  playerDice: document.getElementById("playerDice"),
  dealerScore: document.getElementById("dealerScore"),
  playerScore: document.getElementById("playerScore"),
  dealerHand: document.getElementById("dealerHand"),
  playerHand: document.getElementById("playerHand"),
  status: document.getElementById("status"),
  betPanel: document.getElementById("betPanel"),
  rollFirstBtn: document.getElementById("rollFirstBtn"),
  rollRestBtn: document.getElementById("rollRestBtn"),
  nextRoundBtn: document.getElementById("nextRoundBtn"),
  log: document.getElementById("log"),
  // 로그인 / 등급 / 리더보드
  tierBadge: document.getElementById("tierBadge"),
  loginBtn: document.getElementById("loginBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  profile: document.getElementById("profile"),
  avatar: document.getElementById("avatar"),
  userName: document.getElementById("userName"),
  lbList: document.getElementById("lbList"),
  lbNote: document.getElementById("lbNote"),
  lbRefresh: document.getElementById("lbRefresh"),
};

// 로그인 사용자 정보 (로컬 모드면 null)
let userProfile = null;
let saveTimer = null;
const LOCAL_KEY = "masterdice_coins";

/* ===== 주사위 로직 ===== */

// 한 개의 주사위를 굴린다. allowJoker=false면 일반 주사위만.
function rollDie(allowJoker) {
  const value = 1 + Math.floor(Math.random() * 6);
  let joker = 0; // 0=일반, 2=2배, 3=3배
  if (allowJoker) {
    const r = Math.random();
    if (r < 0.01) joker = 3;        // 1%
    else if (r < 0.06) joker = 2;   // 5%
  }
  return { value, joker };
}

// 한 사람의 전체 주사위(2~3개)를 생성한다.
// 조커는 한 사람당 한 라운드에 한 번만 등장 → 첫 조커 이후로는 일반만.
function rollHand() {
  const d1 = rollDie(true);
  const d2 = rollDie(d1.joker === 0); // d1이 조커면 d2는 일반
  const dice = [d1, d2];
  if (d1.joker || d2.joker) {
    dice.push(rollDie(false)); // 추가 주사위는 항상 일반
  }
  return dice;
}

// 조커 주사위는 점수가 없고, 바로 뒤 주사위의 눈금을 배수로 증폭시킨다.
// index 위치의 (일반) 주사위에 적용될 배수를 반환. 0이면 증폭 없음.
function boostForIndex(dice, i) {
  const [d1, d2] = dice;
  if (d1.joker && i === 1) return d1.joker; // 1번째 조커 → 2번째 증폭
  if (d2.joker && i === 2) return d2.joker; // 2번째 조커 → 3번째 증폭
  return 0;
}

// 합산 점수 계산. 조커는 눈금이 없어 점수에 포함되지 않고, 뒤 주사위를 증폭.
// 동일 눈금(+10) 보너스는 실제 굴린 원래 눈금 기준으로 판정한다.
function scoreHand(dice) {
  const [d1, d2, d3] = dice;
  let score, faceA, faceB; // 점수를 가진 두 주사위의 '원래 눈금'
  if (d1.joker) {
    // 조커(1번째) + 증폭된 2번째 + 일반 3번째
    score = d1.joker * d2.value + d3.value;
    faceA = d2.value;
    faceB = d3.value;
  } else if (d2.joker) {
    // 일반 1번째 + 조커(2번째) + 증폭된 3번째
    score = d1.value + d2.joker * d3.value;
    faceA = d1.value;
    faceB = d3.value;
  } else {
    score = d1.value + d2.value;
    faceA = d1.value;
    faceB = d2.value;
  }
  if (faceA === faceB) score += 10; // 동일 눈금 보너스 (원래 눈금 기준)
  return score;
}

/* ===== 렌더링 ===== */

const PIP_MAP = {
  1: ["p-mm"],
  2: ["p-tl", "p-br"],
  3: ["p-tl", "p-mm", "p-br"],
  4: ["p-tl", "p-tr", "p-bl", "p-br"],
  5: ["p-tl", "p-tr", "p-mm", "p-bl", "p-br"],
  6: ["p-tl", "p-tr", "p-ml", "p-mr", "p-bl", "p-br"],
};

// 주사위 눈(pip)만 그린다.
function renderPips(d, value) {
  d.replaceChildren();
  for (const pos of PIP_MAP[value]) {
    const p = document.createElement("div");
    p.className = "pip " + pos;
    d.appendChild(p);
  }
}

// 조커 주사위 얼굴을 그린다 (눈금 없이 🃏 + 배수 표기).
function renderJokerFace(d, mult) {
  d.replaceChildren();
  const face = document.createElement("div");
  face.className = "joker-face";
  const sym = document.createElement("span");
  sym.className = "joker-sym";
  sym.textContent = "🃏";
  const m = document.createElement("span");
  m.className = "joker-mult";
  m.textContent = "×" + mult;
  face.append(sym, m);
  d.appendChild(face);
}

// 최종 결과로 주사위를 확정한다.
// opts: { isExtra: 추가로 굴린 주사위, boost: 이 주사위에 걸린 배수(0=없음) }
function finalizeDie(d, die, opts) {
  const { isExtra = false, boost = 0 } = opts || {};
  d.className = "die landed";
  if (isExtra) d.classList.add("extra");

  if (die.joker) {
    // 조커 주사위: 눈금 없는 특수 디자인
    d.classList.add("joker-die", die.joker === 3 ? "joker3" : "joker2");
    renderJokerFace(d, die.joker);
  } else {
    renderPips(d, die.value);
    if (boost) {
      // 조커에 의해 증폭된 주사위
      d.classList.add("boosted", boost === 3 ? "boost3" : "boost2");
      const b = document.createElement("span");
      b.className = "boost-badge";
      b.textContent = "×" + boost;
      d.appendChild(b);
    }
  }
  setTimeout(() => d.classList.remove("landed"), 400);
}

// 주사위를 굴리는 모션과 함께 표시한다. Promise는 착지 시 resolve.
function animateDie(container, finalDie, opts) {
  const d = document.createElement("div");
  d.className = "die tumbling";
  renderPips(d, 1 + Math.floor(Math.random() * 6));
  container.appendChild(d);

  return new Promise((resolve) => {
    const step = 80;
    let elapsed = 0;
    const iv = setInterval(() => {
      elapsed += step;
      if (elapsed >= ROLL_MS) {
        clearInterval(iv);
        finalizeDie(d, finalDie, opts);
        resolve();
      } else {
        // 구르는 동안 임의의 눈을 빠르게 표시
        renderPips(d, 1 + Math.floor(Math.random() * 6));
      }
    }, step);
  });
}

// 손패의 i번째 주사위를 모션과 함께 공개한다.
function revealDie(container, hand, i) {
  return animateDie(container, hand[i], {
    isExtra: i >= 2,
    boost: boostForIndex(hand, i),
  });
}

function clearBoard() {
  el.dealerDice.replaceChildren();
  el.playerDice.replaceChildren();
  el.dealerScore.textContent = "–";
  el.playerScore.textContent = "–";
  el.dealerHand.classList.remove("winner", "loser");
  el.playerHand.classList.remove("winner", "loser");
}

function logEntry(text, cls) {
  const div = document.createElement("div");
  div.className = "entry " + (cls || "");
  div.textContent = text;
  el.log.prepend(div);
}

function flashCoins(up) {
  el.coins.classList.remove("flash-up", "flash-down");
  void el.coins.offsetWidth; // reflow
  el.coins.classList.add(up ? "flash-up" : "flash-down");
  setTimeout(() => el.coins.classList.remove("flash-up", "flash-down"), 600);
}

function updateCoins(delta) {
  coins += delta;
  el.coins.textContent = coins;
  refreshTier();
  if (delta !== 0) flashCoins(delta > 0);
  persist();
}

/* ===== 등급 / 저장 / 로그인 / 리더보드 ===== */

// 현재 코인으로 등급 배지 갱신
function refreshTier() {
  const t = getTier(coins);
  el.tierBadge.textContent = t.label;
  el.tierBadge.style.background = tierGradient(t.ko);
  if (t.next) {
    el.tierBadge.title = `다음 등급(${t.next.label})까지 ${t.next.threshold - coins}코인`;
  } else {
    el.tierBadge.title = "최고 등급 달성! 🏆";
  }
}

// 코인 저장: 클라우드(로그인 시) 또는 로컬스토리지
function persist() {
  if (userProfile && Backend.enabled) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      Backend.save(userProfile.uid, {
        coins,
        name: userProfile.name,
        photo: userProfile.photo,
        updatedAt: Date.now(),
      })
        .then(refreshLeaderboard)
        .catch((e) => console.warn("저장 실패:", e));
    }, 600);
  } else if (!Backend.enabled) {
    try {
      localStorage.setItem(LOCAL_KEY, String(coins));
    } catch (_) {}
  }
}

// 시작 시 로그인/저장소 초기화
async function initBackend() {
  const ok = await Backend.init().catch((e) => {
    console.warn("Firebase 초기화 실패:", e);
    return false;
  });

  if (!ok) {
    // 로컬 모드: 로그인 비활성, 코인은 로컬스토리지에서 복원
    const saved = Number(localStorage.getItem(LOCAL_KEY));
    if (Number.isFinite(saved) && saved > 0) coins = saved;
    el.coins.textContent = coins;
    refreshTier();
    el.loginBtn.textContent = "로컬 모드";
    el.loginBtn.disabled = true;
    el.lbNote.textContent =
      "Firebase를 설정하면(README 참고) 구글 로그인과 리더보드가 활성화됩니다.";
    return;
  }

  // 클라우드 모드: 로그인 상태 감시
  Backend.onUser(async (user) => {
    if (user) {
      userProfile = {
        uid: user.uid,
        name: user.displayName || "익명",
        photo: user.photoURL || "",
      };
      const data = await Backend.load(user.uid).catch(() => null);
      coins = data && Number.isFinite(data.coins) ? data.coins : 100;
      if (!data) persist(); // 신규 유저 문서 생성

      el.loginBtn.classList.add("hidden");
      el.profile.classList.remove("hidden");
      el.userName.textContent = userProfile.name;
      if (userProfile.photo) el.avatar.src = userProfile.photo;
      el.status.textContent = `${userProfile.name}님 환영합니다! 첫번째 주사위를 굴려보세요.`;
    } else {
      userProfile = null;
      coins = 100;
      el.loginBtn.classList.remove("hidden");
      el.profile.classList.add("hidden");
      el.lbNote.textContent = "로그인하면 코인이 저장되고 리더보드에 등록됩니다.";
    }
    el.coins.textContent = coins;
    refreshTier();
    refreshLeaderboard();
  });
}

// 리더보드 갱신
async function refreshLeaderboard() {
  if (!Backend.enabled) return;
  let players;
  try {
    players = await Backend.top(10);
  } catch (e) {
    el.lbNote.textContent = "리더보드를 불러오지 못했습니다.";
    return;
  }
  el.lbList.replaceChildren();
  players.forEach((p, i) => {
    const li = document.createElement("li");
    li.className = "lb-row";
    if (userProfile && p.uid === userProfile.uid) li.classList.add("me");

    const rank = document.createElement("span");
    rank.className = "lb-rank";
    rank.textContent = ["🥇", "🥈", "🥉"][i] || i + 1;

    const img = document.createElement("img");
    img.className = "lb-avatar";
    if (p.photo) img.src = p.photo;

    const name = document.createElement("span");
    name.className = "lb-name";
    name.textContent = p.name || "익명";

    const t = getTier(p.coins || 0);
    const tier = document.createElement("span");
    tier.className = "lb-tier";
    tier.textContent = t.label;
    tier.style.background = tierGradient(t.ko);

    const coin = document.createElement("span");
    coin.className = "lb-coins";
    coin.textContent = "🪙 " + (p.coins || 0).toLocaleString();

    li.append(rank, img, name, tier, coin);
    el.lbList.appendChild(li);
  });
  el.lbNote.textContent = players.length ? "" : "아직 등록된 플레이어가 없습니다.";
}

/* ===== 게임 흐름 ===== */

// 1) 첫번째 주사위 굴리기 — 플레이어와 딜러의 첫 주사위를 함께 공개
async function rollFirst() {
  clearBoard();
  el.rollFirstBtn.disabled = true;

  round = {
    player: rollHand(),
    dealer: rollHand(),
    bet: 0,
    revealIndex: 1, // 다음에 공개할 주사위 위치 (0번은 첫 굴리기에서 공개)
  };

  el.status.textContent = "첫번째 주사위를 굴리는 중...";
  await Promise.all([
    animateDie(el.playerDice, round.player[0], {
      isExtra: false,
      boost: boostForIndex(round.player, 0),
    }),
    animateDie(el.dealerDice, round.dealer[0], {
      isExtra: false,
      boost: boostForIndex(round.dealer, 0),
    }),
  ]);

  el.rollFirstBtn.classList.add("hidden");
  el.rollFirstBtn.disabled = false;
  el.betPanel.classList.remove("hidden");

  const p0 = round.player[0];
  const myFirst = p0.joker
    ? `🃏 ×${p0.joker} 조커! (바로 뒤 주사위 ${p0.joker}배)`
    : `${p0.value}`;
  const dj = round.dealer[0].joker ? ` / 딜러도 🃏 ×${round.dealer[0].joker} 조커` : "";
  el.status.textContent = `내 첫 주사위 ${myFirst}${dj} — 베팅을 선택하세요.`;
}

// 2) 베팅 선택 → 굴리기 버튼 노출
function chooseBet(bet) {
  round.bet = bet;
  el.betPanel.classList.add("hidden");
  el.rollRestBtn.classList.remove("hidden");
  el.status.textContent =
    bet === 0
      ? "베팅 안 함 — [주사위 굴리기]로 남은 주사위를 굴리세요."
      : `${bet} 코인 베팅! — [주사위 굴리기]로 남은 주사위를 굴리세요.`;
}

// 3) 다음 주사위 굴리기
//  - 굴림 단계는 '플레이어' 손패 기준으로 진행 (플레이어 조커 → 버튼 한 번 더).
//  - 딜러의 조커로 늘어난 주사위는 플레이어가 마지막 굴림을 끝낸 뒤 자동 순차 공개.
async function rollRest() {
  el.rollRestBtn.disabled = true;
  el.status.textContent = "주사위를 굴리는 중...";

  const i = round.revealIndex;
  const playerSteps = round.player.length - 1; // 플레이어가 눌러야 하는 굴림 횟수

  // 이번 단계: 플레이어와 딜러의 같은 위치 주사위를 함께 굴린다.
  const anims = [];
  if (i < round.player.length) anims.push(revealDie(el.playerDice, round.player, i));
  if (i < round.dealer.length) anims.push(revealDie(el.dealerDice, round.dealer, i));
  await Promise.all(anims);
  round.revealIndex++;

  if (i < playerSteps) {
    // 플레이어에게 조커가 있어 아직 굴릴 주사위가 남음 → 버튼을 다시 눌러 굴림
    el.rollRestBtn.textContent = "🎲 조커 등장! 한 번 더 굴리기";
    el.rollRestBtn.disabled = false;
    el.status.textContent =
      "🃏 조커가 나왔습니다! [한 번 더 굴리기]로 다음 주사위를 굴리세요.";
    return;
  }

  // 플레이어는 모두 공개됨. 딜러 조커로 남은 주사위가 있으면 자동으로 순차 공개.
  while (round.revealIndex < round.dealer.length) {
    el.status.textContent = "🃏 딜러 조커! 딜러가 주사위를 한 번 더 굴립니다...";
    await revealDie(el.dealerDice, round.dealer, round.revealIndex);
    round.revealIndex++;
  }

  // 모든 주사위 공개 완료 → 정산
  el.rollRestBtn.classList.add("hidden");
  el.rollRestBtn.disabled = false;
  el.rollRestBtn.textContent = "🎲 주사위 굴리기";

  const pScore = scoreHand(round.player);
  const dScore = scoreHand(round.dealer);
  el.playerScore.textContent = pScore;
  el.dealerScore.textContent = dScore;
  settle(pScore, dScore, round.bet);
}

// 4) 코인 정산
function settle(pScore, dScore, bet) {
  let delta = 0;
  let msg = "";
  let cls = "";

  if (bet === 0) {
    delta = pScore;
    msg = `베팅 안 함 · 점수 ${pScore} 획득 (+${pScore})`;
    cls = "tie";
  } else if (pScore > dScore) {
    delta = pScore + bet;
    msg = `승리! 점수 ${pScore} + 베팅 ${bet} 획득 (+${delta})`;
    cls = "win";
    el.playerHand.classList.add("winner");
    el.dealerHand.classList.add("loser");
  } else if (pScore === dScore) {
    delta = pScore;
    msg = `무승부 · 베팅 유지, 점수 ${pScore} 획득 (+${pScore})`;
    cls = "tie";
  } else {
    delta = pScore - bet; // = -(bet - pScore)
    const diff = bet - pScore;
    msg = `패배 · 베팅 ${bet} − 점수 ${pScore} = ${diff} 차감 (${delta >= 0 ? "+" : ""}${delta})`;
    cls = "lose";
    el.playerHand.classList.add("loser");
    el.dealerHand.classList.add("winner");
  }

  updateCoins(delta);
  el.status.textContent = `내 ${pScore} vs 딜러 ${dScore} — ${msg}`;
  logEntry(`내 ${pScore} / 딜러 ${dScore} · ${msg}`, cls);

  el.nextRoundBtn.classList.remove("hidden");

  if (coins <= 0) {
    el.status.textContent = "💀 코인이 모두 소진되었습니다! 다음 라운드로 재도전하세요.";
  }
}

// 다음 라운드
function nextRound() {
  el.nextRoundBtn.classList.add("hidden");
  el.rollFirstBtn.classList.remove("hidden");
  clearBoard();
  el.status.textContent = "첫번째 주사위를 굴려 라운드를 시작하세요.";
}

/* ===== 이벤트 바인딩 ===== */
el.rollFirstBtn.addEventListener("click", rollFirst);
el.rollRestBtn.addEventListener("click", rollRest);
el.nextRoundBtn.addEventListener("click", nextRound);
document.querySelectorAll(".bet-btn").forEach((btn) => {
  btn.addEventListener("click", () => chooseBet(Number(btn.dataset.bet)));
});

el.loginBtn.addEventListener("click", () => {
  Backend.signIn().catch((e) => {
    console.warn("로그인 실패:", e);
    el.status.textContent = "로그인에 실패했습니다. 다시 시도해 주세요.";
  });
});
el.logoutBtn.addEventListener("click", () => Backend.signOut());
el.lbRefresh.addEventListener("click", refreshLeaderboard);

el.coins.textContent = coins;
refreshTier();
initBackend();
