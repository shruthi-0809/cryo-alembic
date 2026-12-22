(function () {
  "use strict";

  var defaults = {
    music: false,
    sound: true,
    reducedMotion: false,
    completedLevels: [],
    achievements: [],
    highScores: {}
  };
  var memoryFallback = null;

  function read() {
    try {
      var value = window.localStorage.getItem(window.CryoConfig.storageKey);
      if (!value) return Object.assign({}, defaults);
      var parsed = JSON.parse(value);
      return Object.assign({}, defaults, parsed, {
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        highScores: parsed.highScores && typeof parsed.highScores === "object" ? parsed.highScores : {}
      });
    } catch (error) {
      console.warn("Cryo Alembic could not read saved progress.", error);
      return memoryFallback ? Object.assign({}, memoryFallback) : Object.assign({}, defaults);
    }
  }

  function write(value) {
    memoryFallback = Object.assign({}, value);
    try {
      window.localStorage.setItem(window.CryoConfig.storageKey, JSON.stringify(value));
    } catch (error) {
      console.warn("Cryo Alembic could not save progress in this browser.", error);
    }
  }

  window.CryoStorage = {
    get: read,
    update: function (patch) {
      var state = Object.assign({}, read(), patch);
      write(state);
      return state;
    },
    completeLevel: function (levelId) {
      var state = read();
      if (state.completedLevels.indexOf(levelId) === -1) state.completedLevels.push(levelId);
      write(state);
      return state;
    },
    unlockAchievement: function (achievementId) {
      var state = read();
      if (state.achievements.indexOf(achievementId) === -1) state.achievements.push(achievementId);
      write(state);
      return state;
    },
    recordHighScore: function (levelId, score) {
      var state = read();
      var previous = Number(state.highScores[levelId]) || 0;
      var best = Math.max(previous, Math.round(score));
      state.highScores[levelId] = best;
      write(state);
      return { best: best, isNew: best > previous };
    }
  };
}());