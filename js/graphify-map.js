/* === GENZ FOREX: KNOWLEDGE GRAPH RELASI MODUL & PASAR === */
(() => {
  "use strict";

  let graphData = { nodes: [], edges: [] };

  async function loadGraph() {
    try {
      const res = await fetch("data/genz-forex-graph.json?v=67", { cache: "no-cache" });
      if (!res.ok) return graphData;
      const json = await res.json();
      if (json && Array.isArray(json.nodes) && Array.isArray(json.edges)) {
        graphData = json;
      }
    } catch (_) {}
    return graphData;
  }

  function neighbors(nodeId) {
    const out = [];
    for (const edge of graphData.edges) {
      if (edge.source === nodeId) {
        out.push({ node: edge.target, direction: "outgoing", relation: edge.relation, confidence: edge.confidence });
      } else if (edge.target === nodeId) {
        out.push({ node: edge.source, direction: "incoming", relation: edge.relation, confidence: edge.confidence });
      }
    }
    return out;
  }

  window.GenZGraphify = {
    load: loadGraph,
    getGraph: () => graphData,
    neighbors,
    relatedToMacro: () => neighbors("macro-fomc-cpi")
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { loadGraph(); });
  } else {
    loadGraph();
  }
})();
