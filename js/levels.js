export const LEVEL_GROUPS = [
  { id: 1, name: "Twilight Canal", skyTop: "#0b132b", skyBottom: "#1c2541", stringColor: "#f4c95d", accentColor: "#f4c95d" },
  { id: 2, name: "Harmonic Bridge", skyTop: "#14102b", skyBottom: "#2b1e4a", stringColor: "#60a5fa", accentColor: "#93c5fd" },
  { id: 3, name: "Resonance Spire", skyTop: "#1a0b1c", skyBottom: "#3a1530", stringColor: "#f472b6", accentColor: "#f9a8d4" },
  { id: 4, name: "Celestial Monochord", skyTop: "#090818", skyBottom: "#24163d", stringColor: "#34d399", accentColor: "#6ee7b7" },
  { id: 5, name: "Grand Symphony", skyTop: "#170b0b", skyBottom: "#3b1717", stringColor: "#fb923c", accentColor: "#fdba74" },
];

function buildNodes(count) {
  const nodes = [];
  const start = 0.2;
  const end = 0.84;
  const step = count > 1 ? (end - start) / (count - 1) : 0;
  for (let i = 0; i < count; i++) {
    nodes.push({
      xRatio: Number((start + step * i).toFixed(2)),
      note: (i * 2) % 8,
    });
  }
  return nodes;
}

export const PHASES = [];

LEVEL_GROUPS.forEach((group, gIdx) => {
  for (let p = 1; p <= 6; p++) {
    const id = gIdx * 6 + p; // 1..30
    const difficulty = (id - 1) / 29; // 0..1
    const nodeCount = Math.min(6, 2 + Math.floor((id - 1) / 6));
    PHASES.push({
      id,
      levelId: group.id,
      phaseNum: p,
      levelName: group.name,
      name: `${group.name} ${group.id}-${p}`,
      isTutorial: id === 1,
      skyTop: group.skyTop,
      skyBottom: group.skyBottom,
      stringColor: group.stringColor,
      accentColor: group.accentColor,
      cableSag: Math.round(28 + difficulty * 62),
      windStrength: Math.round(8 + difficulty * 52),
      windFreq: Number((0.85 + difficulty * 1.65).toFixed(2)),
      nodes: buildNodes(nodeCount),
    });
  }
});
