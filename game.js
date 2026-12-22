(function () {
  "use strict";

  var valveBlueprint = [
    { name: "Northwest elbow", shape: "elbow", orientation: 1, solution: 2, x: 27.14, y: 50 },
    { name: "Southeast elbow", shape: "elbow", orientation: 2, solution: 0, x: 27.14, y: 76.74 },
    { name: "Crossflow gate", shape: "straight", orientation: 0, solution: 1, x: 45.71, y: 76.74 },
    { name: "Northeast elbow", shape: "elbow", orientation: 0, solution: 3, x: 64.29, y: 76.74 },
    { name: "Southwest elbow", shape: "elbow", orientation: 0, solution: 1, x: 64.29, y: 50 }
  ];
  var dualValveBlueprint = [
    { channel: "cyan", name: "northwest elbow", shape: "elbow", orientation: 1, solution: 2, x: 22.22, y: 15.63 },
    { channel: "cyan", name: "southeast elbow", shape: "elbow", orientation: 2, solution: 0, x: 22.22, y: 39.58 },
    { channel: "cyan", name: "crossflow gate", shape: "straight", orientation: 0, solution: 1, x: 39.58, y: 39.58 },
    { channel: "cyan", name: "northeast elbow", shape: "elbow", orientation: 0, solution: 3, x: 56.94, y: 39.58 },
    { channel: "cyan", name: "southwest elbow", shape: "elbow", orientation: 0, solution: 1, x: 56.94, y: 15.63 },
    { channel: "amber", name: "northwest elbow", shape: "elbow", orientation: 0, solution: 3, x: 22.22, y: 84.38 },
    { channel: "amber", name: "southeast elbow", shape: "elbow", orientation: 3, solution: 1, x: 22.22, y: 60.42 },
    { channel: "amber", name: "crossflow gate", shape: "straight", orientation: 0, solution: 1, x: 39.58, y: 60.42 },
    { channel: "amber", name: "southwest elbow", shape: "elbow", orientation: 0, solution: 2, x: 56.94, y: 60.42 },
    { channel: "amber", name: "northeast elbow", shape: "elbow", orientation: 2, solution: 0, x: 56.94, y: 84.38 }
  ];
  var edgePaths = Array.prototype.slice.call(document.querySelectorAll(".pipe-flow"));
  var dualEdgePaths = Array.prototype.slice.call(document.querySelectorAll(".dual-pipe-flow"));
  var levelOneTutorialPages = [
    {
      title: "Turn the frost valves",
      copy: "Five valves stand between the vapor spring and the flask. Tap a valve to rotate it clockwise. Match the pipe openings to the route and watch for a cyan glow when a valve is aligned."
    },
    {
      title: "Follow the vapor",
      copy: "Vapor travels from the spring through the connected valves. A frost fracture will begin to pulse when pressure builds behind a blocked route. Correct the next valve before the fracture spreads."
    },
    {
      title: "Keep the elixir cool",
      copy: "The flask warms as it condenses vapor. Use your two coolant charges to lower its temperature; the experiment fails at 100°. Complete the circuit and fill the flask before time runs out."
    }
  ];
  var dualTutorialPages = [
    {
      title: "Two springs, two circuits",
      copy: "The cyan spring feeds Chute A. The amber spring feeds Chute B. Rotate each channel's five valves independently; each chute has its own purity and temperature limits."
    },
    {
      title: "Manage both supplies",
      copy: "Use the ON/OFF controls to isolate a spring while repairing its route. A blocked live circuit builds pressure; its fracture warning starts a countdown. Shut that feed or connect its valves before the crack reaches zero."
    },
    {
      title: "Distill to different standards",
      copy: "Chute A needs at least 78% purity and must stay at or below 72°. Chute B is more delicate: at least 86% purity and no warmer than 64°. Use each chute's own coolant and fill both before the 100-second expedition ends."
    }
  ];
  var tutorialPages = levelOneTutorialPages;
  var gameConfig = window.CryoConfig.gameplay;
  var currentLevel = null;
  var dualState = null;
  var dualMode = false;
  var valves = [];
  var stage = "idle";
  var tutorialReturnStage = "running";
  var tutorialIndex = 0;
  var timeRemaining = gameConfig.timerSeconds;
  var purity = 100;
  var temperature = gameConfig.initialFlaskTemperature;
  var pressure = 0;
  var flowProgress = 0;
  var condensation = 0;
  var coolantCharges = gameConfig.coolantCharges;
  var score = 0;
  var everAligned = [];
  var lastFrame = 0;
  var lastHudUpdate = 0;
  var frameRequest = null;
  var isFirstRun = false;
  var pauseButton = document.querySelector('[data-game-action="pause"]');
  var dialogReturnFocus = null;

  function focusDialog(overlay) {
    if (!overlay.hidden) {
      var firstAction = overlay.querySelector('button:not(:disabled):not([hidden])');
      if (firstAction) firstAction.focus();
    }
  }

  function restoreDialogFocus() {
    if (dialogReturnFocus && document.contains(dialogReturnFocus) && dialogReturnFocus.getClientRects().length) {
      dialogReturnFocus.focus();
    } else {
      pauseButton.focus();
    }
    dialogReturnFocus = null;
  }

  function cloneValves() {
    return valveBlueprint.map(function (valve) {
      return Object.assign({}, valve);
    });
  }

  function scheduleFrame() {
    if (frameRequest === null && stage === "running" && !document.hidden && window.CryoUI.currentScreen() === "game") {
      frameRequest = window.requestAnimationFrame(frame);
    }
  }

  function stopFrame() {
    if (frameRequest !== null) {
      window.cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }
  }

  function start(levelId) {
    stopFrame();
    currentLevel = window.CryoLevels.get(levelId);
    if (currentLevel.requires && window.CryoStorage.get().completedLevels.indexOf(currentLevel.requires) === -1) {
      currentLevel = null;
      window.CryoUI.navigate("levels");
      window.CryoUI.showToast("Complete Level 01 to unlock The Dual Elixir.");
      return;
    }
    dualMode = currentLevel.id === "dual-elixir";
    tutorialPages = dualMode ? dualTutorialPages : levelOneTutorialPages;
    if (dualMode) resetDualState();
    else resetState();
    document.querySelector(".game-screen").classList.toggle("is-dual", dualMode);
    document.querySelectorAll(".hud-stat--single").forEach(function (item) { item.hidden = dualMode; });
    document.getElementById("dual-cyan-hud").hidden = !dualMode;
    document.getElementById("dual-amber-hud").hidden = !dualMode;
    document.querySelector(".game-hud").setAttribute("aria-label", dualMode ? "Dual elixir expedition status" : "Expedition status");
    document.querySelector(".game-layout").hidden = dualMode;
    document.getElementById("dual-game-layout").hidden = !dualMode;
    var title = currentLevel.id === "observatory" ? "Frozen Beginnings" : currentLevel.name;
    document.getElementById("game-chapter").textContent = currentLevel.number + " / " + currentLevel.subtitle.toUpperCase();
    document.getElementById("game-title").textContent = title;
    document.getElementById("game-best").textContent = "BEST " + getBestScore();
    document.getElementById("result-overlay").hidden = true;
    document.getElementById("pause-overlay").hidden = true;
    if (dualMode) {
      renderDualValves();
      updateDualHud(true);
    } else {
      document.getElementById("game-description").textContent = currentLevel.description;
      document.getElementById("objective-title").textContent = "Connect the spring to the flask";
      document.getElementById("objective-copy").textContent = "Rotate all five valves until their ports align.";
      renderValves();
      updateValveStatus();
      updateHud(true);
    }
    window.CryoUI.navigate("game");
    tutorialReturnStage = "running";
    isFirstRun = true;
    stage = "tutorial";
    showTutorial(true);
    window.CryoAudio.playTone(329.63, 0.42);
  }

  function resetState() {
    valves = cloneValves();
    stage = "idle";
    timeRemaining = gameConfig.timerSeconds;
    purity = 100;
    temperature = gameConfig.initialFlaskTemperature;
    pressure = 0;
    flowProgress = 0;
    condensation = 0;
    coolantCharges = gameConfig.coolantCharges;
    score = 0;
    everAligned = valves.map(function () { return false; });
    edgePaths.forEach(function (path) {
      path.style.strokeDashoffset = "100";
      path.classList.remove("is-flowing");
    });
    document.getElementById("pipe-stage").classList.remove("has-flow");
    document.getElementById("tutorial-overlay").hidden = true;
    document.getElementById("pause-overlay").hidden = true;
    document.getElementById("result-overlay").hidden = true;
    document.getElementById("pipe-laboratory").classList.remove("is-warning", "is-critical", "is-hot", "is-complete");
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.textContent = "Ⅱ";
    scheduleFrame();
  }

  function createDualLane(channel) {
    var isCyan = channel === "cyan";
    return {
      channel: channel,
      valves: dualValveBlueprint.filter(function (valve) {
        return valve.channel === channel;
      }).map(function (valve) {
        return Object.assign({}, valve);
      }),
      active: true,
      flow: 0,
      pressure: 0,
      fractureTimer: 0,
      purity: 100,
      temperature: isCyan ? gameConfig.dualCyanInitialTemperature : gameConfig.dualAmberInitialTemperature,
      fill: 0,
      coolantCharges: gameConfig.dualCoolantCharges,
      heatRate: isCyan ? gameConfig.dualCyanHeatRate : gameConfig.dualAmberHeatRate,
      minPurity: isCyan ? gameConfig.dualCyanMinPurity : gameConfig.dualAmberMinPurity,
      maxTemperature: isCyan ? gameConfig.dualCyanMaxTemperature : gameConfig.dualAmberMaxTemperature,
      everAligned: [false, false, false, false, false]
    };
  }

  function resetDualState() {
    dualState = {
      timeRemaining: gameConfig.dualTimerSeconds,
      lanes: {
        cyan: createDualLane("cyan"),
        amber: createDualLane("amber")
      }
    };
    score = 0;
    stage = "idle";
    dualEdgePaths.forEach(function (path) {
      path.style.strokeDashoffset = "100";
      path.classList.remove("is-flowing");
    });
    document.getElementById("dual-pipe-stage").classList.remove("has-flow", "is-warning", "is-critical");
    document.getElementById("dual-laboratory").classList.remove("is-warning", "is-critical", "is-complete");
    document.getElementById("dual-fracture-cyan").classList.remove("is-warning", "is-critical");
    document.getElementById("dual-fracture-amber").classList.remove("is-warning", "is-critical");
    document.getElementById("tutorial-overlay").hidden = true;
    document.getElementById("pause-overlay").hidden = true;
    document.getElementById("result-overlay").hidden = true;
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.textContent = "Ⅱ";
  }

  function getBestScore() {
    var state = window.CryoStorage.get();
    return Number(state.highScores[currentLevel.id]) || 0;
  }

  function renderValves() {
    var layer = document.getElementById("valve-layer");
    layer.innerHTML = valves.map(function (valve, index) {
      var aligned = isAligned(valve);
      var orientation = valve.orientation * 90;
      var pipeDrawing = valve.shape === "straight"
        ? '<path class="valve-channel" d="M30 30V7M30 30V53"/>'
        : '<path class="valve-channel" d="M30 30V7M30 30H53"/>';
      return '<button class="frost-valve' + (aligned ? " is-aligned" : "") + '" type="button" data-valve="' + index + '" style="--valve-x:' + valve.x + '%;--valve-y:' + valve.y + '%;--valve-angle:' + orientation + 'deg" aria-pressed="' + aligned + '" aria-label="Frost valve ' + (index + 1) + ', ' + valve.name + ', orientation ' + (valve.orientation + 1) + ' of 4' + (aligned ? ', aligned' : '') + '"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="valve-halo" cx="30" cy="30" r="27"/><circle class="valve-core" cx="30" cy="30" r="20"/><g class="valve-rotor">' + pipeDrawing + '<circle class="valve-hub" cx="30" cy="30" r="4"/></g><path class="valve-notch" d="M30 1V5"/></svg><span class="valve-index">0' + (index + 1) + '</span><span class="valve-alignment" aria-hidden="true">✓</span></button>';
    }).join("");
    Array.prototype.forEach.call(layer.querySelectorAll("[data-valve]"), function (button) {
      button.addEventListener("click", function () {
        rotateValve(Number(button.getAttribute("data-valve")));
      });
    });
  }

  function renderDualValves() {
    var layer = document.getElementById("dual-valve-layer");
    var entries = dualState.lanes.cyan.valves.concat(dualState.lanes.amber.valves);
    layer.innerHTML = entries.map(function (valve, index) {
      var aligned = isAligned(valve);
      var orientation = valve.orientation * 90;
      var pipeDrawing = valve.shape === "straight"
        ? '<path class="valve-channel" d="M30 30V7M30 30V53"/>'
        : '<path class="valve-channel" d="M30 30V7M30 30H53"/>';
      var laneLetter = valve.channel === "cyan" ? "A" : "B";
      var laneIndex = valve.channel === "cyan" ? index + 1 : index - dualState.lanes.cyan.valves.length + 1;
      var label = "Chute " + laneLetter + ", valve " + laneIndex + ", " + valve.name;
      return '<button class="frost-valve frost-valve--' + valve.channel + (aligned ? " is-aligned" : "") + '" type="button" data-dual-valve="' + valve.channel + ':' + (laneIndex - 1) + '" style="--valve-x:' + valve.x + '%;--valve-y:' + valve.y + '%;--valve-angle:' + orientation + 'deg" aria-pressed="' + aligned + '" aria-label="' + label + ', orientation ' + (valve.orientation + 1) + ' of 4' + (aligned ? ', aligned' : '') + '"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="valve-halo" cx="30" cy="30" r="27"/><circle class="valve-core" cx="30" cy="30" r="20"/><g class="valve-rotor">' + pipeDrawing + '<circle class="valve-hub" cx="30" cy="30" r="4"/></g><path class="valve-notch" d="M30 1V5"/></svg><span class="valve-index">' + laneLetter + laneIndex + '</span><span class="valve-alignment" aria-hidden="true">✓</span></button>';
    }).join("");
    Array.prototype.forEach.call(layer.querySelectorAll("[data-dual-valve]"), function (button) {
      button.addEventListener("click", function () {
        var parts = button.getAttribute("data-dual-valve").split(":");
        rotateDualValve(parts[0], Number(parts[1]));
      });
    });
  }

  function rotateDualValve(channel, index) {
    if (stage !== "running" || !dualState || !dualState.lanes[channel]) return;
    var lane = dualState.lanes[channel];
    var valve = lane.valves[index];
    if (!valve) return;
    valve.orientation = (valve.orientation + 1) % 4;
    if (isAligned(valve) && !lane.everAligned[index]) {
      lane.everAligned[index] = true;
      score += 85;
      window.CryoAudio.playTone(channel === "cyan" ? 535 : 465, 0.25);
    } else {
      window.CryoAudio.playTone(channel === "cyan" ? 245 : 210, 0.12);
    }
    renderDualValves();
    var rotatedButton = document.querySelector('[data-dual-valve="' + channel + ':' + index + '"]');
    if (rotatedButton) rotatedButton.focus();
    updateDualHud(true);
  }

  function rotateValve(index) {
    if (stage !== "running" || !valves[index]) return;
    var valve = valves[index];
    valve.orientation = (valve.orientation + 1) % 4;
    var aligned = isAligned(valve);
    if (aligned && !everAligned[index]) {
      everAligned[index] = true;
      score += 100;
      window.CryoAudio.playTone(523.25 + index * 36, 0.28);
    } else {
      window.CryoAudio.playTone(245, 0.12);
    }
    renderValves();
    var rotatedButton = document.querySelector('[data-valve="' + index + '"]');
    if (rotatedButton) rotatedButton.focus();
    updateValveStatus();
    updateHud(true);
  }

  function alignedValveCount() {
    return valves.filter(function (valve) {
      return isAligned(valve);
    }).length;
  }

  function isAligned(valve) {
    return valve.shape === "straight"
      ? valve.orientation % 2 === valve.solution % 2
      : valve.orientation === valve.solution;
  }

  function connectedValveCount() {
    var count = 0;
    while (count < valves.length && isAligned(valves[count])) count += 1;
    return count;
  }

  function updateValveStatus() {
    var count = alignedValveCount();
    document.getElementById("valve-count").textContent = count + " / " + valves.length;
    var objective = document.getElementById("objective-copy");
    if (count === valves.length) {
      document.getElementById("objective-title").textContent = "All five valves aligned";
      objective.textContent = "The vapor is flowing. Keep the flask below 100°.";
    } else {
      document.getElementById("objective-title").textContent = "Connect the spring to the flask";
      var next = connectedValveCount();
      objective.textContent = next < valves.length
        ? "The vapor has reached valve 0" + (next + 1) + ". Find its open path."
        : "Rotate all five valves until their ports align.";
    }
  }

  function updateFlow(delta) {
    var connected = connectedValveCount();
    var target = connected === valves.length ? 6 : connected + 1;
    var oldProgress = flowProgress;
    if (flowProgress < target) {
      flowProgress = Math.min(target, flowProgress + delta * 1.35);
    } else if (flowProgress > target) {
      flowProgress = Math.max(target, flowProgress - delta * 1.5);
    }
    if (flowProgress > oldProgress) score += (flowProgress - oldProgress) * 55;
    edgePaths.forEach(function (path, index) {
      var amount = Math.max(0, Math.min(1, flowProgress - index));
      path.style.strokeDashoffset = String(100 - amount * 100);
      path.classList.toggle("is-flowing", amount > 0.015);
    });
    document.getElementById("pipe-stage").classList.toggle("has-flow", flowProgress > 0.05);
    return connected < valves.length && flowProgress >= target - 0.015;
  }

  function advanceSimulation(delta) {
    var isBlocked = updateFlow(delta);
    if (isBlocked) {
      pressure = Math.min(gameConfig.fracturePressure + 3, pressure + delta * (1.35 + Math.max(0, pressure - 5) * 0.055));
    } else {
      pressure = Math.max(0, pressure - delta * 2.8);
    }

    if (pressure > 7) {
      purity = Math.max(0, purity - delta * (pressure - 6) * 0.11);
      score = Math.max(0, score - delta * (pressure - 5) * 1.6);
    }

    if (flowProgress > 0.05) {
      temperature += delta * (flowProgress >= 5.85 ? 1.35 : 0.85);
    } else {
      temperature = Math.max(24, temperature - delta * 0.18);
    }

    if (flowProgress >= 5.98) {
      condensation = Math.min(1, condensation + delta / gameConfig.condensationSeconds);
      temperature += delta * 0.45;
      if (condensation >= 1) {
        win();
        return;
      }
    } else {
      condensation = Math.max(0, condensation - delta * 0.32);
    }

    if (timeRemaining <= 0) {
      timeRemaining = 0;
      lose("The last grains of sand fell before the elixir was ready.", "Time has run out.");
    } else if (temperature >= gameConfig.maximumFlaskTemperature) {
      lose("The flask overheated before the condensation could settle.", "The elixir boiled away.");
    } else if (pressure >= gameConfig.fracturePressure) {
      lose("A frost fracture split the line under pressure.", "The vapor escaped into the ice.");
    } else if (purity <= gameConfig.purityFailure) {
      lose("Too much frost entered the elixir to save the experiment.", "The batch lost its purity.");
    }
  }

  function updateHud(force) {
    var now = performance.now();
    if (!force && now - lastHudUpdate < 80) return;
    lastHudUpdate = now;
    var seconds = Math.max(0, Math.ceil(timeRemaining));
    document.getElementById("game-timer").textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
    document.getElementById("game-score").textContent = String(Math.floor(score)).padStart(5, "0");
    document.getElementById("purity-value").textContent = Math.round(purity) + "%";
    document.getElementById("purity-fill").style.width = Math.max(0, purity) + "%";
    document.getElementById("purity-meter").setAttribute("aria-valuenow", String(Math.round(purity)));
    document.getElementById("temperature-value").textContent = Math.round(temperature) + "°";
    var temperaturePercent = Math.min(100, Math.max(0, temperature) / gameConfig.maximumFlaskTemperature * 100);
    document.getElementById("temperature-fill").style.width = temperaturePercent + "%";
    document.getElementById("temperature-meter").setAttribute("aria-valuenow", String(Math.round(temperaturePercent)));
    document.getElementById("temperature-note").textContent = temperature >= gameConfig.maximumFlaskTemperature * 0.82 ? "COOLING RECOMMENDED" : "COOL BELOW " + gameConfig.maximumFlaskTemperature + "°";
    document.getElementById("timer-note").textContent = timeRemaining < 20 ? "THE WINTER IS CLOSING IN" : "KEEP THE PRESSURE STEADY";
    document.getElementById("coolant-count").textContent = coolantCharges + " charge" + (coolantCharges === 1 ? "" : "s") + " · −" + gameConfig.coolantReduction + "°";
    var coolButton = document.getElementById("cool-button");
    coolButton.setAttribute("aria-label", "Release coolant to lower flask temperature; " + coolantCharges + " coolant charges remaining");
    coolButton.disabled = stage !== "running" || coolantCharges <= 0 || temperature <= gameConfig.minimumFlaskTemperature + 11;
    document.getElementById("condensation-label").textContent = condensation >= 0.98 ? "DISTILLED" : Math.round(condensation * 100) + "%";
    document.getElementById("flask-liquid").setAttribute("d", liquidPath());
    document.getElementById("pipe-laboratory").classList.toggle("is-hot", temperature >= gameConfig.maximumFlaskTemperature * 0.82);
    var pressureStatus = document.getElementById("pressure-status");
    pressureStatus.classList.toggle("is-warning", pressure >= gameConfig.pressureWarning);
    pressureStatus.classList.toggle("is-critical", pressure >= gameConfig.pressureCritical);
    document.getElementById("pressure-copy").textContent = pressure >= gameConfig.pressureCritical
      ? "FRACTURE IMMINENT · " + Math.ceil(gameConfig.fracturePressure - pressure) + "s"
      : pressure >= gameConfig.pressureWarning ? "Pressure building · realign a valve" : "Pressure stable";
    document.getElementById("fracture-one").classList.toggle("is-warning", pressure >= gameConfig.pressureWarning);
    document.getElementById("fracture-two").classList.toggle("is-warning", pressure >= gameConfig.pressureWarning);
    document.getElementById("fracture-one").classList.toggle("is-critical", pressure >= gameConfig.pressureCritical);
    document.getElementById("fracture-two").classList.toggle("is-critical", pressure >= gameConfig.pressureCritical);
    document.getElementById("pipe-laboratory").classList.toggle("is-warning", pressure >= gameConfig.pressureWarning);
    document.getElementById("pipe-laboratory").classList.toggle("is-critical", pressure >= gameConfig.pressureCritical);
  }

  function updateDualFlow(lane, delta) {
    var connected = 0;
    while (connected < lane.valves.length && isAligned(lane.valves[connected])) connected += 1;
    var target = connected === lane.valves.length ? 6 : connected + 1;
    var previous = lane.flow;
    if (lane.active && lane.flow < target) {
      lane.flow = Math.min(target, lane.flow + delta * 1.25);
    } else if ((!lane.active || lane.flow > target) && lane.flow > 0) {
      lane.flow = Math.max(lane.active ? target : 0, lane.flow - delta * 1.65);
    }
    if (lane.flow > previous) score += (lane.flow - previous) * 42;
    dualEdgePaths.forEach(function (path) {
      var edge = path.getAttribute("data-dual-edge").split("-");
      if (edge[0] !== lane.channel) return;
      var amount = Math.max(0, Math.min(1, lane.flow - Number(edge[1])));
      path.style.strokeDashoffset = String(100 - amount * 100);
      path.classList.toggle("is-flowing", amount > 0.015 && lane.active);
    });
    var blocked = lane.active && connected < lane.valves.length && lane.flow >= target - 0.015;
    return { connected: connected, blocked: blocked, routed: connected === lane.valves.length && lane.flow >= 5.98 };
  }

  function advanceDualLane(lane, delta) {
    var route = updateDualFlow(lane, delta);
    if (route.blocked) {
      lane.pressure += delta * (1.2 + Math.max(0, lane.pressure - 5) * 0.045);
    } else {
      lane.pressure = Math.max(0, lane.pressure - delta * (lane.active ? 2.4 : 3.8));
    }

    if (lane.active && route.blocked && lane.pressure >= gameConfig.dualFractureTrigger) {
      lane.fractureTimer = lane.fractureTimer > 0
        ? Math.max(0, lane.fractureTimer - delta)
        : gameConfig.dualFractureDelay;
    } else {
      lane.fractureTimer = 0;
    }

    if (lane.pressure >= gameConfig.dualPressureWarning) {
      lane.purity = Math.max(0, lane.purity - delta * (lane.pressure - gameConfig.dualPressureWarning + 1) * 0.2);
      score = Math.max(0, score - delta * (lane.pressure - gameConfig.dualPressureWarning) * 1.2);
    } else if (!lane.active) {
      lane.purity = Math.min(100, lane.purity + delta * 0.45);
    }

    if (lane.active && lane.flow > 0.05) {
      lane.temperature += delta * lane.heatRate;
      if (lane.flow >= 5.98) lane.temperature += delta * 0.45;
    } else if (lane.active) {
      lane.temperature += delta * 0.12;
    } else {
      lane.temperature = Math.max(gameConfig.minimumFlaskTemperature, lane.temperature - delta * 0.4);
    }

    var qualityReady = lane.purity >= lane.minPurity && lane.temperature <= lane.maxTemperature;
    if (route.routed && lane.active && qualityReady) {
      lane.fill = Math.min(1, lane.fill + delta / gameConfig.dualCondensationSeconds);
      score += delta * 7;
    }
    return route;
  }

  function advanceDualSimulation(delta) {
    dualState.timeRemaining -= delta;
    var cyanRoute = advanceDualLane(dualState.lanes.cyan, delta);
    var amberRoute = advanceDualLane(dualState.lanes.amber, delta);
    if (dualState.timeRemaining <= 0) {
      dualState.timeRemaining = 0;
      loseDual("The refinery ran out of time before both chutes could be stabilized.", "The twin springs fell silent.");
      return;
    }
    var lanes = [dualState.lanes.cyan, dualState.lanes.amber];
    for (var index = 0; index < lanes.length; index += 1) {
      var lane = lanes[index];
      if (lane.fractureTimer <= 0 && lane.pressure >= gameConfig.dualFractureTrigger && lane.active && (index === 0 ? cyanRoute : amberRoute).blocked) {
        loseDual("The " + (lane.channel === "cyan" ? "cyan" : "amber") + " frost fracture breached its line.", "A timed fracture broke through.");
        return;
      }
      if (lane.temperature >= gameConfig.maximumFlaskTemperature) {
        loseDual("The " + lane.channel + " flask boiled before its purity could be secured.", "One of the elixirs overheated.");
        return;
      }
      if (lane.pressure >= gameConfig.dualFractureLimit) {
        loseDual("The " + lane.channel + " circuit exceeded its safe pressure limit.", "A frost fracture broke through.");
        return;
      }
      if (lane.purity <= gameConfig.purityFailure) {
        loseDual("The " + lane.channel + " supply iced over with too much contamination.", "One elixir lost its purity.");
        return;
      }
    }
    if (lanes.every(function (lane) {
      return lane.fill >= 1 && lane.purity >= lane.minPurity && lane.temperature <= lane.maxTemperature;
    })) {
      winDual();
    }
  }

  function updateDualHud(force) {
    var now = performance.now();
    if (!force && now - lastHudUpdate < 80) return;
    lastHudUpdate = now;
    var seconds = Math.max(0, Math.ceil(dualState.timeRemaining));
    document.getElementById("game-timer").textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
    document.getElementById("game-score").textContent = String(Math.floor(score)).padStart(5, "0");
    document.getElementById("timer-note").textContent = dualState.timeRemaining < 25 ? "BOTH CHUTES MUST BE STABLE" : "TWO SUPPLIES · ONE REFINERY";

    var activeFractures = [];
    var anyWarning = false;
    var anyCritical = false;
    ["cyan", "amber"].forEach(function (channel) {
      var lane = dualState.lanes[channel];
      var key = "dual-" + channel;
      var purePercent = Math.max(0, Math.min(100, lane.purity));
      var tempPercent = Math.max(0, Math.min(100, lane.temperature / gameConfig.maximumFlaskTemperature * 100));
      var purityLabel = Math.round(lane.purity) + "%";
      document.getElementById(key + "-purity").textContent = purityLabel;
      document.getElementById(key + "-purity-fill").style.width = purePercent + "%";
      document.getElementById(key + "-purity-meter").setAttribute("aria-valuenow", String(Math.round(purePercent)));
      document.getElementById(key + "-temperature").textContent = Math.round(lane.temperature) + "°";
      document.getElementById(key + "-temperature-fill").style.width = tempPercent + "%";
      document.getElementById(key + "-temperature-meter").setAttribute("aria-valuenow", String(Math.round(tempPercent)));
      document.getElementById(key + "-fill").textContent = Math.round(lane.fill * 100) + "%";
      document.getElementById(key + "-liquid").setAttribute("d", dualLiquidPath(lane.fill));
      document.getElementById(key + "-coolant").textContent = String(lane.coolantCharges);
      document.getElementById(key + "-cool").disabled = stage !== "running" || lane.coolantCharges <= 0 || lane.temperature <= gameConfig.minimumFlaskTemperature + 8;
      document.getElementById(key + "-cool").setAttribute("aria-label", "Cool the " + channel + " flask; " + lane.coolantCharges + " coolant charges remaining");
      var toggle = document.getElementById(key + "-supply");
      toggle.setAttribute("aria-pressed", String(lane.active));
      toggle.setAttribute("aria-label", channel.charAt(0).toUpperCase() + channel.slice(1) + " supply " + (lane.active ? "on. Turn off supply." : "off. Turn on supply."));
      toggle.textContent = lane.active ? "ON" : "OFF";
      toggle.classList.toggle("is-on", lane.active);
      toggle.classList.toggle("is-off", !lane.active);
      document.getElementById(key + "-supply-status").textContent = lane.active ? "FEEDING" : "ISOLATED";
      document.querySelector(".dual-source--" + channel).classList.toggle("is-isolated", !lane.active);
      var marker = document.getElementById("dual-fracture-" + channel);
      var warning = lane.pressure >= gameConfig.dualPressureWarning;
      var critical = lane.fractureTimer > 0 && lane.fractureTimer <= 3.5;
      marker.classList.toggle("is-warning", warning);
      marker.classList.toggle("is-critical", critical);
      document.querySelector(".dual-channel-control--" + channel).classList.toggle("is-fracture", warning);
      anyWarning = anyWarning || warning;
      anyCritical = anyCritical || critical;
      if (lane.fractureTimer > 0) activeFractures.push({ channel: channel, seconds: Math.ceil(lane.fractureTimer) });
      if (lane.fill >= 1) document.getElementById(key + "-fill").textContent = "READY";
    });

    var pressureCopy = document.getElementById("dual-pressure-copy");
    if (activeFractures.length) {
      pressureCopy.textContent = activeFractures.map(function (fracture) {
        return fracture.channel.toUpperCase() + " FRACTURE · " + fracture.seconds + "s";
      }).join(" / ");
    } else if (anyWarning) {
      pressureCopy.textContent = "Frost strain rising · isolate supply or align its valves";
    } else {
      pressureCopy.textContent = "Align the valves to relieve strain, or isolate a spring while repairing.";
    }
    pressureCopy.parentElement.classList.toggle("is-warning", anyWarning);
    pressureCopy.parentElement.classList.toggle("is-critical", anyCritical);
    document.getElementById("dual-pipe-stage").classList.toggle("has-flow", dualState.lanes.cyan.flow > 0.05 || dualState.lanes.amber.flow > 0.05);
    document.getElementById("dual-pipe-stage").classList.toggle("is-warning", anyWarning);
    document.getElementById("dual-pipe-stage").classList.toggle("is-critical", anyCritical);
    document.getElementById("dual-laboratory").classList.toggle("is-warning", anyWarning);
    document.getElementById("dual-laboratory").classList.toggle("is-critical", anyCritical);
  }

  function dualLiquidPath(fill) {
    var y = 190 - Math.round(fill * 74);
    return "M30 " + y + " Q50 " + (y - 7) + " 70 " + y + " V190 H30Z";
  }

  function updateCurrentHud(force) {
    if (dualMode) updateDualHud(force);
    else updateHud(force);
  }

  function toggleDualSupply(channel) {
    if (stage !== "running" || !dualState) return;
    var lane = dualState.lanes[channel];
    lane.active = !lane.active;
    window.CryoAudio.playTone(lane.active ? 390 : 230, 0.2);
    window.CryoUI.showToast((channel === "cyan" ? "Cyan" : "Amber") + " supply " + (lane.active ? "opened." : "isolated."));
    updateDualHud(true);
  }

  function coolDualFlask(channel) {
    if (stage !== "running" || !dualState) return;
    var lane = dualState.lanes[channel];
    if (lane.coolantCharges <= 0 || lane.temperature <= gameConfig.minimumFlaskTemperature + 8) return;
    lane.coolantCharges -= 1;
    lane.temperature = Math.max(gameConfig.minimumFlaskTemperature, lane.temperature - gameConfig.coolantReduction);
    window.CryoAudio.playTone(channel === "cyan" ? 196 : 174.61, 0.42);
    window.CryoUI.showToast((channel === "cyan" ? "Cyan" : "Amber") + " flask cooled by " + gameConfig.coolantReduction + "°.");
    updateDualHud(true);
  }

  function liquidPath() {
    var y = 123 - Math.round(condensation * 77);
    return "M18 " + y + " Q50 " + (y - 7) + " 82 " + y + " V123 H18Z";
  }

  function coolFlask() {
    if (stage !== "running" || coolantCharges <= 0 || temperature <= gameConfig.minimumFlaskTemperature + 11) return;
    coolantCharges -= 1;
    temperature = Math.max(gameConfig.minimumFlaskTemperature, temperature - gameConfig.coolantReduction);
    pressure = Math.max(0, pressure - 1.2);
    window.CryoAudio.playTone(196, 0.44);
    window.CryoUI.showToast("Coolant released. The flask temperature drops by " + gameConfig.coolantReduction + "°.");
    updateHud(true);
  }

  function showTutorial(initial) {
    if (initial) tutorialIndex = 0;
    if (document.getElementById("tutorial-overlay").hidden) {
      var focusedElement = document.activeElement;
      var gameScreen = document.querySelector('.screen[data-screen="game"]');
      var pauseOverlay = document.getElementById("pause-overlay");
      dialogReturnFocus = gameScreen.contains(focusedElement) || pauseOverlay.contains(focusedElement)
        ? focusedElement
        : pauseButton;
    }
    document.getElementById("tutorial-overlay").hidden = false;
    document.getElementById("pause-overlay").hidden = true;
    renderTutorialPage();
    focusDialog(document.getElementById("tutorial-overlay"));
  }

  function renderTutorialPage() {
    var page = tutorialPages[tutorialIndex];
    var moveFocusToStart = document.activeElement === document.getElementById("tutorial-next");
    document.getElementById("tutorial-title").textContent = page.title;
    document.getElementById("tutorial-copy").textContent = page.copy;
    document.getElementById("tutorial-step-label").textContent = "0" + (tutorialIndex + 1) + " / 03";
    document.getElementById("tutorial-previous").disabled = tutorialIndex === 0;
    document.getElementById("tutorial-next").hidden = tutorialIndex === tutorialPages.length - 1;
    document.getElementById("tutorial-start").hidden = tutorialIndex !== tutorialPages.length - 1;
    document.getElementById("tutorial-start").textContent = tutorialReturnStage === "paused" ? "Back to pause menu" : tutorialReturnStage === "running" && !isFirstRun ? "Return to the experiment ✧" : "Begin the experiment ✧";
    Array.prototype.forEach.call(document.querySelectorAll("#tutorial-progress i"), function (dot, index) {
      dot.classList.toggle("is-current", index === tutorialIndex);
      dot.classList.toggle("is-complete", index < tutorialIndex);
    });
    if (moveFocusToStart && document.getElementById("tutorial-next").hidden) {
      document.getElementById("tutorial-start").focus();
    }
  }

  function continueFromTutorial() {
    document.getElementById("tutorial-overlay").hidden = true;
    if (tutorialReturnStage === "paused") {
      stage = "paused";
      document.getElementById("pause-overlay").hidden = false;
      focusDialog(document.getElementById("pause-overlay"));
      return;
    }
    if (tutorialReturnStage === "running" && !isFirstRun) {
      stage = "running";
      lastFrame = performance.now();
      restoreDialogFocus();
      scheduleFrame();
      return;
    }
    isFirstRun = false;
    stage = "running";
    lastFrame = performance.now();
    window.CryoAudio.playTone(440, 0.22);
    updateCurrentHud(true);
    restoreDialogFocus();
    scheduleFrame();
  }

  function pause() {
    if (stage !== "running") return;
    stopFrame();
    stage = "paused";
    document.getElementById("pause-overlay").hidden = false;
    pauseButton.setAttribute("aria-label", "Resume game");
    pauseButton.textContent = "▶";
    updateCurrentHud(true);
    dialogReturnFocus = pauseButton;
    focusDialog(document.getElementById("pause-overlay"));
  }

  function resume() {
    if (stage !== "paused") return;
    stage = "running";
    document.getElementById("pause-overlay").hidden = true;
    lastFrame = performance.now();
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.textContent = "Ⅱ";
    restoreDialogFocus();
    scheduleFrame();
  }

  function openTutorial() {
    if (stage !== "running" && stage !== "paused") return;
    tutorialReturnStage = stage;
    stopFrame();
    stage = "tutorial";
    tutorialIndex = 0;
    showTutorial(false);
  }

  function restart() {
    if (!currentLevel) return;
    dialogReturnFocus = null;
    document.getElementById("tutorial-overlay").hidden = true;
    document.getElementById("pause-overlay").hidden = true;
    document.getElementById("result-overlay").hidden = true;
    if (dualMode) {
      resetDualState();
      renderDualValves();
      stage = "running";
      isFirstRun = false;
      tutorialReturnStage = "running";
      lastFrame = performance.now();
      pauseButton.setAttribute("aria-label", "Pause game");
      pauseButton.textContent = "Ⅱ";
      pauseButton.focus();
      updateDualHud(true);
      scheduleFrame();
      window.CryoUI.showToast("Both circuits have been reset. Balance the twin supplies again.");
      return;
    }
    resetState();
    renderValves();
    updateValveStatus();
    stage = "running";
    isFirstRun = false;
    tutorialReturnStage = "running";
    lastFrame = performance.now();
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.textContent = "Ⅱ";
    pauseButton.focus();
    updateHud(true);
    scheduleFrame();
    window.CryoUI.showToast("The chamber has been reset. Find the route again.");
  }

  function finishResult(won, message, reason) {
    stage = won ? "won" : "lost";
    document.getElementById("tutorial-overlay").hidden = true;
    document.getElementById("pause-overlay").hidden = true;
    document.getElementById("result-overlay").hidden = false;
    dialogReturnFocus = document.activeElement;
    focusDialog(document.getElementById("result-overlay"));
    var resultDialog = document.querySelector(".game-dialog--result");
    resultDialog.classList.toggle("is-victory", won);
    resultDialog.classList.toggle("is-defeat", !won);
    document.getElementById("pipe-laboratory").classList.toggle("is-complete", won && !dualMode);
    document.getElementById("dual-laboratory").classList.toggle("is-complete", won && dualMode);
    document.getElementById("result-kicker").textContent = won ? "EXPERIMENT COMPLETE" : "EXPERIMENT FAILED";
    document.getElementById("result-title").textContent = won
      ? (dualMode ? "The twins are balanced." : "A new beginning.")
      : reason;
    document.getElementById("result-copy").textContent = message;
    document.getElementById("result-sigil").textContent = won ? "✧" : "❄";
    document.getElementById("result-score").textContent = String(Math.max(0, Math.floor(score))).padStart(5, "0");
    var threeStarScore = dualMode ? 2650 : 2100;
    var twoStarScore = dualMode ? 2050 : 1500;
    var stars = won ? (score >= threeStarScore ? 3 : score >= twoStarScore ? 2 : 1) : 0;
    var starContainer = document.getElementById("result-stars");
    starContainer.setAttribute("aria-label", stars + " star" + (stars === 1 ? "" : "s"));
    Array.prototype.forEach.call(starContainer.children, function (star, index) {
      star.classList.toggle("is-earned", index < stars);
    });
    if (won) {
      var highScore = window.CryoStorage.recordHighScore(currentLevel.id, score);
      window.CryoStorage.completeLevel(currentLevel.id);
      window.CryoStorage.unlockAchievement("first-resonance");
      window.CryoStorage.unlockAchievement("full-circuit");
      var coreLevels = window.CryoLevels.all().filter(function (level) { return level.id !== "dual-elixir"; });
      var coreLevelsCompleted = coreLevels.every(function (level) {
        return window.CryoStorage.get().completedLevels.indexOf(level.id) !== -1;
      });
      if (coreLevelsCompleted) {
        window.CryoStorage.unlockAchievement("three-chambers");
      }
      document.getElementById("result-best").textContent = highScore.isNew ? "NEW PERSONAL BEST" : "PERSONAL BEST · " + highScore.best;
      document.getElementById("game-best").textContent = "BEST " + highScore.best;
      window.CryoUI.refreshProgress();
      window.CryoAudio.playTone(783.99, 0.72);
    } else {
      document.getElementById("result-best").textContent = "BEST " + getBestScore();
      window.CryoAudio.playTone(146.83, 0.6);
    }
  }

  function win() {
    var bonus = timeRemaining * 10 + purity * 6 + Math.max(0, gameConfig.maximumFlaskTemperature - 10 - temperature) * 2;
    score += bonus;
    finishResult(true, "You guided the vapor through every valve and filled the flask with a clear, glacial elixir.", "");
  }

  function lose(message, reason) {
    finishResult(false, message, reason);
  }

  function winDual() {
    var lanes = [dualState.lanes.cyan, dualState.lanes.amber];
    score += dualState.timeRemaining * 8;
    lanes.forEach(function (lane) {
      score += lane.purity * 4 + Math.max(0, lane.maxTemperature - lane.temperature) * 3;
    });
    finishResult(true, "Both circuits sang in harmony. You distilled the cyan and lunar elixirs to their separate standards.", "");
  }

  function loseDual(message, reason) {
    finishResult(false, message, reason);
  }

  function leave() {
    stopFrame();
    stage = "idle";
    document.getElementById("tutorial-overlay").hidden = true;
    document.getElementById("pause-overlay").hidden = true;
    document.getElementById("result-overlay").hidden = true;
    dialogReturnFocus = null;
  }

  function handleAction(action) {
    if (action === "pause") {
      if (stage === "paused") resume();
      else pause();
    }
    if (action === "resume") resume();
    if (action === "restart") restart();
    if (action === "help") openTutorial();
  }

  function handleEscape() {
    if (stage === "running") pause();
    else if (stage === "paused") resume();
    else if (stage === "tutorial") continueFromTutorial();
    else if (stage === "won" || stage === "lost") {
      leave();
      window.CryoUI.navigate("levels");
    }
  }

  function frame(now) {
    frameRequest = null;
    if (stage !== "running" || window.CryoUI.currentScreen() !== "game") {
      return;
    }
    var delta = Math.min(0.08, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (dualMode) {
      advanceDualSimulation(delta);
      updateDualHud(false);
      scheduleFrame();
      return;
    }
    timeRemaining -= delta;
    advanceSimulation(delta);
    updateHud(false);
    scheduleFrame();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stopFrame();
    } else if (stage === "running") {
      lastFrame = performance.now();
      scheduleFrame();
    }
  });

  document.getElementById("tutorial-next").addEventListener("click", function () {
    tutorialIndex = Math.min(tutorialPages.length - 1, tutorialIndex + 1);
    renderTutorialPage();
  });
  document.getElementById("tutorial-previous").addEventListener("click", function () {
    tutorialIndex = Math.max(0, tutorialIndex - 1);
    renderTutorialPage();
  });
  document.getElementById("tutorial-start").addEventListener("click", continueFromTutorial);
  document.getElementById("cool-button").addEventListener("click", coolFlask);
  Array.prototype.forEach.call(document.querySelectorAll("[data-dual-supply]"), function (button) {
    button.addEventListener("click", function () {
      toggleDualSupply(button.getAttribute("data-dual-supply"));
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-dual-cool]"), function (button) {
    button.addEventListener("click", function () {
      coolDualFlask(button.getAttribute("data-dual-cool"));
    });
  });
  document.getElementById("pipe-stage").addEventListener("click", function (event) {
    if (!event.target.closest("[data-valve]") && stage === "running") {
      window.CryoUI.showToast("Tap one of the five frost valves to rotate it.");
    }
  });
  document.getElementById("dual-pipe-stage").addEventListener("click", function (event) {
    if (!event.target.closest("[data-dual-valve]") && stage === "running") {
      window.CryoUI.showToast("Choose a cyan or amber frost valve to rotate its route.");
    }
  });
  document.addEventListener("click", function (event) {
    var action = event.target.closest("[data-game-action]");
    if (action) handleAction(action.getAttribute("data-game-action"));
  });

  window.CryoGame = {
    start: start,
    leave: leave,
    handleEscape: handleEscape
  };
  updateValveStatus();
  updateHud(true);
}());
