// Local persistence for scores, play counts, favorites, and milestones
const STORAGE_KEY = 'minigame_100_museum_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { scores: {}, plays: {}, favorites: {}, completed: {}, recent: [], customScore: {} };
    const parsed = JSON.parse(raw);
    return {
      scores: parsed.scores || {},
      plays: parsed.plays || {},
      favorites: parsed.favorites || {},
      completed: parsed.completed || {},
      recent: Array.isArray(parsed.recent) ? parsed.recent : [],
      customScore: parsed.customScore || {},
    };
  } catch {
    return { scores: {}, plays: {}, favorites: {}, completed: {}, recent: [], customScore: {} };
  }
}

let state = loadState();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

export const GameStorage = {
  getBestScore(id) {
    return state.scores[id] ?? 0;
  },
  setBestScore(id, val) {
    const num = Number(val);
    if (Number.isNaN(num)) return;
    if (num <= 0) delete state.scores[id];
    else state.scores[id] = Math.round(num * 100) / 100;
    persist();
  },
  getCustomScoreConfig(id) {
    const c = state.customScore?.[id];
    return {
      targetScore: c?.targetScore > 0 ? Number(c.targetScore) : 0,
      multiplier: c?.multiplier > 0 ? Number(c.multiplier) : 1,
      startOffset: Number.isFinite(Number(c?.startOffset)) ? Number(c.startOffset) : 0,
      p1Offset: Number.isFinite(Number(c?.p1Offset)) ? Number(c.p1Offset) : 0,
      p2Offset: Number.isFinite(Number(c?.p2Offset)) ? Number(c.p2Offset) : 0,
    };
  },
  setCustomScoreConfig(id, cfg) {
    if (!state.customScore) state.customScore = {};
    const clean = {
      targetScore: Math.max(0, Number(cfg.targetScore) || 0),
      multiplier: Math.max(0.1, Number(cfg.multiplier) || 1),
      startOffset: Number(cfg.startOffset) || 0,
      p1Offset: Number(cfg.p1Offset) || 0,
      p2Offset: Number(cfg.p2Offset) || 0,
    };
    const isDefault = clean.targetScore === 0 && clean.multiplier === 1 && clean.startOffset === 0 && clean.p1Offset === 0 && clean.p2Offset === 0;
    if (isDefault) delete state.customScore[id];
    else state.customScore[id] = clean;
    persist();
    return clean;
  },
  recordScore(id, score, lowerIsBetter = false) {
    if (typeof score !== 'number' || Number.isNaN(score)) return false;
    const prev = state.scores[id];
    const improved = prev === undefined ? score > 0 : (lowerIsBetter ? score < prev : score > prev);
    if (improved) {
      state.scores[id] = Math.round(score * 100) / 100;
      persist();
    }
    return improved;
  },
  recordPlay(id) {
    state.plays[id] = (state.plays[id] || 0) + 1;
    state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 12);
    persist();
  },
  markCompleted(id) {
    if (!state.completed[id]) {
      state.completed[id] = Date.now();
      persist();
    }
  },
  isCompleted(id) {
    return !!state.completed[id];
  },
  getPlays(id) {
    return state.plays[id] || 0;
  },
  toggleFavorite(id) {
    if (state.favorites[id]) delete state.favorites[id];
    else state.favorites[id] = true;
    persist();
    return !!state.favorites[id];
  },
  isFavorite(id) {
    return !!state.favorites[id];
  },
  getRecent() {
    return [...state.recent];
  },
  getStats() {
    const playedCount = Object.keys(state.plays).length;
    const totalPlays = Object.values(state.plays).reduce((a, b) => a + b, 0);
    const favCount = Object.keys(state.favorites).length;
    const completedCount = Object.keys(state.completed).length;
    return { playedCount, totalPlays, favCount, completedCount };
  },
};
