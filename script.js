// Who's That Pokémon? Or Are You a Scalper? — game logic

const SPRITE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";

const STORAGE_KEY = "scalperQuizStats";

const els = {
  setupScreen: document.getElementById("setup-screen"),
  quizScreen: document.getElementById("quiz-screen"),
  resultScreen: document.getElementById("result-screen"),
  orderAmount: document.getElementById("order-amount"),
  genGrid: document.getElementById("gen-grid"),
  spellingMode: document.getElementById("spelling-mode"),
  passThreshold: document.getElementById("pass-threshold"),
  startBtn: document.getElementById("start-btn"),
  roundsHint: document.getElementById("rounds-hint"),
  progressLabel: document.getElementById("progress-label"),
  scoreLabel: document.getElementById("score-label"),
  pokemonImg: document.getElementById("pokemon-img"),
  guessForm: document.getElementById("guess-form"),
  guessInput: document.getElementById("guess-input"),
  idkBtn: document.getElementById("idk-btn"),
  feedback: document.getElementById("feedback"),
  resultHeading: document.getElementById("result-heading"),
  resultDetail: document.getElementById("result-detail"),
  resultList: document.getElementById("result-list"),
  restartBtn: document.getElementById("restart-btn"),
  statCurrent: document.getElementById("stat-current"),
  statBest: document.getElementById("stat-best"),
  statChecks: document.getElementById("stat-checks"),
  statPassed: document.getElementById("stat-passed"),
  statCorrect: document.getElementById("stat-correct"),
  statTotal: document.getElementById("stat-total"),
  resetStatsBtn: document.getElementById("reset-stats-btn"),
};

const selectedGens = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);

let stats = loadStats();
renderStats();

// ---- Setup screen: generation chips ----
Object.keys(GENERATION_RANGES).forEach((genStr) => {
  const gen = Number(genStr);
  const chip = document.createElement("div");
  chip.className = "gen-chip active";
  chip.textContent = "Gen " + gen;
  chip.dataset.gen = gen;
  chip.addEventListener("click", () => {
    if (selectedGens.has(gen)) {
      if (selectedGens.size === 1) return; // keep at least one
      selectedGens.delete(gen);
      chip.classList.remove("active");
    } else {
      selectedGens.add(gen);
      chip.classList.add("active");
    }
    updateRoundsHint();
  });
  els.genGrid.appendChild(chip);
});

els.orderAmount.addEventListener("input", updateRoundsHint);
updateRoundsHint();

function roundsForAmount(amount) {
  if (!amount || amount <= 0) return 1;
  return Math.max(1, Math.floor(amount / 5));
}

function updateRoundsHint() {
  const amount = parseFloat(els.orderAmount.value);
  const rounds = roundsForAmount(amount);
  els.roundsHint.textContent = `This order will require ${rounds} correct Pokémon ID${rounds === 1 ? "" : "s"} ($5 per question).`;
}

function poolForSelectedGens() {
  const ids = [];
  selectedGens.forEach((gen) => {
    const [lo, hi] = GENERATION_RANGES[gen];
    for (let i = lo; i <= hi; i++) ids.push(i);
  });
  return ids;
}

function pickRoundIds(count, pool) {
  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picks = [];
  for (let i = 0; i < count; i++) {
    picks.push(shuffled[i % shuffled.length]);
  }
  return picks;
}

// ---- Quiz state ----
let quiz = null; // { ids, index, correctCount, history }

els.startBtn.addEventListener("click", () => {
  const amount = parseFloat(els.orderAmount.value);
  const rounds = roundsForAmount(amount);
  const pool = poolForSelectedGens();
  const ids = pickRoundIds(rounds, pool);

  quiz = {
    ids,
    index: 0,
    correctCount: 0,
    history: [], // {id, name, guessed, correct}
  };

  els.setupScreen.classList.add("hidden");
  els.resultScreen.classList.add("hidden");
  els.quizScreen.classList.remove("hidden");

  showRound();
});

function showRound() {
  const id = quiz.ids[quiz.index];
  els.progressLabel.textContent = `Question ${quiz.index + 1} / ${quiz.ids.length}`;
  els.scoreLabel.textContent = `Score: ${quiz.correctCount}`;
  els.feedback.textContent = "";
  els.feedback.className = "feedback";
  els.guessInput.value = "";
  els.guessInput.disabled = false;
  els.pokemonImg.classList.remove("revealed");
  els.pokemonImg.src = SPRITE_BASE + id + ".png";
  els.guessInput.focus();
}

els.guessForm.addEventListener("submit", (e) => {
  e.preventDefault();
  submitGuess(els.guessInput.value);
});

els.idkBtn.addEventListener("click", () => submitGuess(""));

function normalize(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function isCorrect(guess, answer) {
  const g = normalize(guess);
  const a = normalize(answer);
  if (!g) return false;
  if (g === a) return true;
  if (els.spellingMode.value === "exact") return false;
  const maxDist = a.length <= 4 ? 1 : a.length <= 8 ? 2 : 3;
  return levenshtein(g, a) <= maxDist;
}

function submitGuess(rawGuess) {
  if (!quiz) return;
  const id = quiz.ids[quiz.index];
  const answer = POKEMON_NAMES[id - 1];
  const correct = isCorrect(rawGuess, answer);

  quiz.history.push({ id, name: answer, guessed: rawGuess, correct });
  if (correct) quiz.correctCount++;

  els.guessInput.disabled = true;
  els.pokemonImg.classList.add("revealed");
  els.feedback.textContent = correct
    ? `Correct! It's ${displayName(answer)}!`
    : `Nope — that was ${displayName(answer)}.`;
  els.feedback.className = "feedback " + (correct ? "correct" : "wrong");

  updateStreak(correct);

  setTimeout(() => {
    quiz.index++;
    if (quiz.index < quiz.ids.length) {
      showRound();
    } else {
      finishQuiz();
    }
  }, 1200);
}

function displayName(slug) {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function finishQuiz() {
  els.quizScreen.classList.add("hidden");
  els.resultScreen.classList.remove("hidden");

  const total = quiz.ids.length;
  const pct = quiz.correctCount / total;
  const threshold = parseFloat(els.passThreshold.value);
  const passed = pct >= threshold;

  els.resultHeading.textContent = passed
    ? "✅ Verified Real Fan — Proceed to Checkout"
    : "🚫 Suspected Scalper — Purchase Blocked";
  els.resultHeading.style.color = passed ? "#d9ffe0" : "#ffd9d9";

  els.resultDetail.textContent = `Scored ${quiz.correctCount} / ${total} (${Math.round(pct * 100)}%). Needed ${Math.round(threshold * 100)}% to pass.`;

  els.resultList.innerHTML = "";
  quiz.history.forEach((h) => {
    const chip = document.createElement("span");
    chip.className = "result-chip " + (h.correct ? "correct" : "wrong");
    chip.textContent = `${displayName(h.name)} ${h.correct ? "✓" : "✗"}`;
    els.resultList.appendChild(chip);
  });

  stats.checksRun++;
  if (passed) stats.checksPassed++;
  saveStats();
  renderStats();
}

els.restartBtn.addEventListener("click", () => {
  quiz = null;
  els.resultScreen.classList.add("hidden");
  els.setupScreen.classList.remove("hidden");
});

// ---- Stats / streak tracking ----
function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    current: 0,
    best: 0,
    checksRun: 0,
    checksPassed: 0,
    correctTotal: 0,
    guessTotal: 0,
  };
}

function saveStats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

function updateStreak(correct) {
  stats.guessTotal++;
  if (correct) {
    stats.correctTotal++;
    stats.current++;
    if (stats.current > stats.best) stats.best = stats.current;
  } else {
    stats.current = 0;
  }
  saveStats();
  renderStats();
}

function renderStats() {
  els.statCurrent.textContent = stats.current;
  els.statBest.textContent = stats.best;
  els.statChecks.textContent = stats.checksRun;
  els.statPassed.textContent = stats.checksPassed;
  els.statCorrect.textContent = stats.correctTotal;
  els.statTotal.textContent = stats.guessTotal;
}

els.resetStatsBtn.addEventListener("click", () => {
  if (!confirm("Reset all stats?")) return;
  stats = { current: 0, best: 0, checksRun: 0, checksPassed: 0, correctTotal: 0, guessTotal: 0 };
  saveStats();
  renderStats();
});
