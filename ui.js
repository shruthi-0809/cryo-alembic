(function () {
  "use strict";

  var activeScreen = "home";
  var transitionTimer = null;
  var toastTimer = null;
  var screens = Array.prototype.slice.call(document.querySelectorAll("[data-screen]"));
  var musicButton = document.getElementById("music-toggle");
  var settingsMusic = document.getElementById("settings-music");
  var settingsSound = document.getElementById("settings-sound");
  var settingsMotion = document.getElementById("settings-motion");
  var achievements = [
    { id: "first-resonance", title: "First resonance", detail: "Wake the first alchemical chamber.", icon: "✧" },
    { id: "full-circuit", title: "A perfect circuit", detail: "Route vapor through every frost valve.", icon: "⌁" },
    { id: "three-chambers", title: "Cartographer of frost", detail: "Complete all three chambers.", icon: "◇" }
  ];

  function state() {
    return window.CryoStorage.get();
  }

  function renderLevels() {
    var grid = document.getElementById("level-grid");
    var progress = state();
    grid.innerHTML = window.CryoLevels.all().map(function (level) {
      var completed = progress.completedLevels.indexOf(level.id) !== -1;
      var best = Number(progress.highScores[level.id]) || 0;
      var unlocked = !level.requires || progress.completedLevels.indexOf(level.requires) !== -1;
      var status = !unlocked ? "LOCKED · COMPLETE LEVEL 01" : completed ? "RESONANCE RECORDED" : "CHAMBER OPEN";
      var action = !unlocked ? "LOCKED" : "ENTER CHAMBER ↗";
      return '<button class="level-card' + (unlocked ? "" : " is-locked") + '" type="button" data-level="' + level.id + '" style="--level-hue:' + level.hue + '"' + (unlocked ? "" : " disabled") + '><span class="level-card__number">' + level.number + '</span><span class="level-card__symbol">' + level.symbol + '</span><span class="level-card__status">' + status + '</span><strong>' + level.name + '</strong><small>' + level.subtitle + (best ? " · BEST " + best : "") + '</small><span class="level-card__arrow">' + action + '</span></button>';
    }).join("");
    Array.prototype.forEach.call(grid.querySelectorAll("[data-level]"), function (button) {
      button.addEventListener("click", function () {
        window.CryoGame.start(button.getAttribute("data-level"));
      });
    });
  }

  function renderAchievements() {
    var progress = state();
    document.getElementById("journal-card").innerHTML = achievements.map(function (item, index) {
      var unlocked = progress.achievements.indexOf(item.id) !== -1;
      return '<article class="journal-entry' + (unlocked ? " is-unlocked" : "") + '"><span class="journal-entry__index">0' + (index + 1) + '</span><span class="journal-entry__icon">' + (unlocked ? item.icon : "· · ·") + '</span><div><h3>' + item.title + '</h3><p>' + item.detail + '</p></div><span class="journal-entry__state">' + (unlocked ? "RECORDED" : "UNDISCOVERED") + '</span></article>';
    }).join("");
  }

  function syncToggles() {
    var progress = state();
    musicButton.setAttribute("aria-pressed", String(progress.music));
    musicButton.setAttribute("aria-label", progress.music ? "Turn music off" : "Turn music on");
    musicButton.classList.toggle("is-on", progress.music);
    musicButton.querySelector(".sound-toggle__text").textContent = progress.music ? "MUSIC ON" : "MUSIC OFF";
    setSwitch(settingsMusic, progress.music);
    setSwitch(settingsSound, progress.sound);
    setSwitch(settingsMotion, progress.reducedMotion);
    window.CryoAudio.setMusic(progress.music, true);
    window.CryoAudio.setSound(progress.sound);
    window.CryoParticles.setReducedMotion(progress.reducedMotion);
    document.body.classList.toggle("is-reduced-motion", progress.reducedMotion);
  }

  function setSwitch(button, enabled) {
    button.setAttribute("aria-checked", String(enabled));
    button.querySelector("b").textContent = enabled ? "On" : "Off";
  }

  function navigate(name) {
    var target = document.querySelector('[data-screen="' + name + '"]');
    if (!target || name === activeScreen) return;
    if (transitionTimer) window.clearTimeout(transitionTimer);
    var previous = document.querySelector('[data-screen="' + activeScreen + '"]');
    if (previous) previous.classList.remove("is-active");
    screens.forEach(function (screen) {
      if (screen !== previous && screen !== target) {
        screen.classList.remove("is-active");
        screen.hidden = true;
      }
    });
    activeScreen = name;
    target.hidden = false;
    window.requestAnimationFrame(function () {
      target.classList.add("is-active");
    });
    transitionTimer = window.setTimeout(function () {
      screens.forEach(function (screen) {
        if (screen !== target) {
          screen.classList.remove("is-active");
          screen.hidden = true;
        }
      });
    }, 420);
    if (name === "levels") renderLevels();
    if (name === "achievements") renderAchievements();
    document.body.dataset.screen = name;
  }

  function toggleMusic() {
    var desired = !state().music;
    var actual = window.CryoAudio.setMusic(desired);
    if (desired && !actual) {
      showToast("Audio is not available in this browser.");
      return;
    }
    window.CryoStorage.update({ music: actual });
    syncToggles();
  }

  function activateSavedAudio() {
    var progress = state();
    if (progress.music) window.CryoAudio.setMusic(true);
    else if (progress.sound) window.CryoAudio.setSound(true);
  }

  function bindSwitch(button, key, callback) {
    button.addEventListener("click", function () {
      var enabled = !state()[key];
      var patch = {};
      patch[key] = enabled;
      window.CryoStorage.update(patch);
      callback(enabled);
      syncToggles();
    });
  }

  function showToast(message) {
    var toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.classList.remove("is-visible"); }, 2600);
  }

  document.addEventListener("click", function (event) {
    var routeButton = event.target.closest("[data-route]");
    if (routeButton) {
      event.preventDefault();
      navigate(routeButton.getAttribute("data-route"));
      window.CryoAudio.playTone(430, 0.18);
      return;
    }
    var actionButton = event.target.closest("[data-action]");
    if (actionButton && actionButton.getAttribute("data-action") === "play") {
      window.CryoGame.start("observatory");
    }
    if (actionButton && actionButton.getAttribute("data-action") === "leave-game") {
      window.CryoGame.leave();
      navigate("levels");
    }
  });

  musicButton.addEventListener("click", toggleMusic);
  bindSwitch(settingsMusic, "music", function (enabled) {
    if (enabled && !window.CryoAudio.setMusic(true)) {
      window.CryoStorage.update({ music: false });
      showToast("Audio is not available in this browser.");
    } else {
      window.CryoAudio.setMusic(enabled);
    }
  });
  bindSwitch(settingsSound, "sound", function (enabled) { window.CryoAudio.setSound(enabled); });
  bindSwitch(settingsMotion, "reducedMotion", function (enabled) { window.CryoParticles.setReducedMotion(enabled); });
  document.addEventListener("pointerdown", activateSavedAudio, { once: true });
  document.addEventListener("keydown", activateSavedAudio, { once: true });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && activeScreen === "game" && window.CryoGame) {
      window.CryoGame.handleEscape();
    } else if (event.key === "Escape" && activeScreen !== "home") {
      navigate("home");
    }
  });

  window.CryoUI = {
    navigate: navigate,
    showToast: showToast,
    refreshProgress: function () { renderLevels(); renderAchievements(); },
    currentScreen: function () { return activeScreen; }
  };

  syncToggles();
}());