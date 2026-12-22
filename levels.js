(function () {
  "use strict";

  var levels = [
    { id: "observatory", number: "01", name: "Frozen Beginnings", subtitle: "The Northern Observatory", description: "A forgotten vapor spring stirs beneath the aurora. Route its breath through five frost valves and distill the first elixir.", hue: 190, symbol: "✧" },
    { id: "glasshouse", number: "02", name: "The Glasshouse", subtitle: "A garden caught in winter", description: "A sealed conservatory holds a breath of spring. Its silver glass remembers the warmth of another age.", hue: 170, symbol: "❋" },
    { id: "archive", number: "03", name: "The Blue Archive", subtitle: "Letters beneath the glacier", description: "Deep below the ice, a library waits in perfect silence. Someone has left a light on between the shelves.", hue: 240, symbol: "⌘" },
    { id: "dual-elixir", number: "04", name: "The Dual Elixir", subtitle: "The Twin-Frost Refinery", description: "Two vapor springs feed two waiting chutes. Balance both supplies before the timed frost fractures consume the refinery.", hue: 33, symbol: "⚗", requires: "observatory" }
  ];

  window.CryoLevels = {
    all: function () { return levels.slice(); },
    get: function (id) {
      return levels.find(function (level) { return level.id === id; }) || levels[0];
    }
  };
}());