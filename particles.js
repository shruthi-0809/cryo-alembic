(function () {
  "use strict";

  var canvas = document.getElementById("particle-canvas");
  if (!canvas) return;
  var context = canvas.getContext("2d");
  var width = 0;
  var height = 0;
  var flakes = [];
  var reducedMotion = false;
  var frame = 0;
  var dpr = 1;
  var frameRequest = null;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 680 ? 1.5 : 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes = Array.from({ length: Math.min(88, Math.max(34, Math.round(width / 22))) }, function () {
      return makeFlake(true);
    });
    stop();
    draw();
  }

  function makeFlake(randomY) {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -8,
      radius: 0.6 + Math.random() * 2.2,
      speed: 0.16 + Math.random() * 0.7,
      drift: (Math.random() - 0.5) * 0.38,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.15 + Math.random() * 0.52,
      crystal: Math.random() > 0.91
    };
  }

  function draw() {
    frameRequest = null;
    frame += 1;
    context.clearRect(0, 0, width, height);
    flakes.forEach(function (flake) {
      if (!reducedMotion) {
        flake.y += flake.speed;
        flake.x += flake.drift + Math.sin(frame * 0.009 + flake.phase) * 0.16;
      }
      if (flake.y > height + 10) Object.assign(flake, makeFlake(false));
      if (flake.x < -10) flake.x = width + 10;
      if (flake.x > width + 10) flake.x = -10;
      context.globalAlpha = flake.alpha * (0.72 + Math.sin(frame * 0.025 + flake.phase) * 0.28);
      context.fillStyle = flake.crystal ? "#c4a8ff" : "#c8f7ff";
      if (flake.crystal) {
        context.save();
        context.translate(flake.x, flake.y);
        context.rotate(frame * 0.007 + flake.phase);
        context.beginPath();
        context.moveTo(0, -flake.radius * 2);
        context.lineTo(flake.radius, 0);
        context.lineTo(0, flake.radius * 2);
        context.lineTo(-flake.radius, 0);
        context.closePath();
        context.fill();
        context.restore();
      } else {
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }
    });
    context.globalAlpha = 1;
    if (!reducedMotion && !document.hidden) {
      frameRequest = window.requestAnimationFrame(draw);
    }
  }

  function stop() {
    if (frameRequest !== null) {
      window.cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }
  }

  function start() {
    if (frameRequest === null && !document.hidden) {
      frameRequest = window.requestAnimationFrame(draw);
    }
  }

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else draw();
  });
  resize();

  window.CryoParticles = {
    setReducedMotion: function (enabled) {
      reducedMotion = Boolean(enabled);
      canvas.classList.toggle("is-reduced", reducedMotion);
      if (reducedMotion) {
        stop();
        draw();
      } else {
        start();
      }
    }
  };
}());