(function () {
  "use strict";

  var context = null;
  var master = null;
  var musicGain = null;
  var soundGain = null;
  var musicEnabled = false;
  var soundEnabled = true;

  function ensureContext() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    if (!context) {
      context = new AudioContextClass();
      master = context.createGain();
      musicGain = context.createGain();
      soundGain = context.createGain();
      master.gain.value = 0.28;
      musicGain.gain.value = 0;
      soundGain.gain.value = soundEnabled ? 0.18 : 0;
      musicGain.connect(master);
      soundGain.connect(master);
      master.connect(context.destination);
      createAmbientBed();
    }
    if (context.state === "suspended") {
      var resumeTask = context.resume();
      if (resumeTask && typeof resumeTask.catch === "function") {
        resumeTask.catch(function (error) {
          console.warn("Cryo Alembic audio could not resume.", error);
        });
      }
    }
    return true;
  }

  function createAmbientBed() {
    [110, 164.81, 220, 329.63].forEach(function (frequency, index) {
      var oscillator = context.createOscillator();
      var voiceGain = context.createGain();
      var filter = context.createBiquadFilter();
      oscillator.type = index === 1 ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index % 2 === 0 ? -4 : 5;
      filter.type = "lowpass";
      filter.frequency.value = 580;
      voiceGain.gain.value = index === 0 ? 0.18 : 0.09;
      oscillator.connect(filter);
      filter.connect(voiceGain);
      voiceGain.connect(musicGain);
      oscillator.start();
    });
  }

  function setMusic(enabled, deferInitialization) {
    musicEnabled = Boolean(enabled);
    if (musicEnabled && !context && deferInitialization) return true;
    if (musicEnabled && !ensureContext()) {
      musicEnabled = false;
      return false;
    }
    if (musicGain && context) musicGain.gain.setTargetAtTime(musicEnabled ? 0.52 : 0, context.currentTime, 0.8);
    return musicEnabled;
  }

  function setSound(enabled) {
    soundEnabled = Boolean(enabled);
    if (soundGain && context) soundGain.gain.setTargetAtTime(soundEnabled ? 0.18 : 0, context.currentTime, 0.08);
  }

  function playTone(frequency, duration) {
    if (!soundEnabled || !ensureContext()) return;
    var oscillator = context.createOscillator();
    var gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.35, context.currentTime + duration);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(soundGain);
    oscillator.start();
    oscillator.stop(context.currentTime + duration + 0.04);
  }

  window.CryoAudio = {
    setMusic: setMusic,
    setSound: setSound,
    playTone: playTone,
    isMusicEnabled: function () { return musicEnabled; },
    isSoundEnabled: function () { return soundEnabled; }
  };
}());