const express = require("express");
const cors = require("cors");
const path = require("path");

const USER_ID = "hardik_30082005";
const EMAIL_ID = "hardik0512.be23@chitkara.edu.in";
const COLLEGE_ROLL_NUMBER = "2310990512";

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

class UnionFind {
  constructor(nodes) {
    this.parent = {};
    for (const node of nodes) {
      this.parent[node] = node;
    }
  }

  find(node) {
    if (this.parent[node] !== node) {
      this.parent[node] = this.find(this.parent[node]);
    }
    return this.parent[node];
  }

  union(a, b) {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA !== rootB) {
      this.parent[rootB] = rootA;
    }
  }
}

function detectCycle(nodes, childrenMap) {
  const color = {};
  for (const node of nodes) {
    color[node] = 0;
  }

  function dfs(node) {
    color[node] = 1;
    for (const child of childrenMap[node] || []) {
      if (color[child] === 1) return true;
      if (color[child] === 0 && dfs(child)) return true;
    }
    color[node] = 2;
    return false;
  }

  for (const node of nodes) {
    if (color[node] === 0 && dfs(node)) return true;
  }
  return false;
}

function buildNestedTree(node, childrenMap) {
  const result = {};
  for (const child of childrenMap[node] || []) {
    result[child] = buildNestedTree(child, childrenMap);
  }
  return result;
}

function calculateDepth(node, childrenMap) {
  const children = childrenMap[node] || [];
  if (children.length === 0) return 1;
  return 1 + Math.max(...children.map((child) => calculateDepth(child, childrenMap)));
}

function processBfhl(data) {
  const entries = Array.isArray(data) ? data.map(String) : [];

  const invalid_entries = [];
  const validEntries = [];

  for (const raw of entries) {
    const entry = raw.trim();
    if (!/^[A-Z]->[A-Z]$/.test(entry)) {
      invalid_entries.push(entry);
      continue;
    }
    const [parentNode, childNode] = entry.split("->");
    if (parentNode === childNode) {
      invalid_entries.push(entry);
      continue;
    }
    validEntries.push(entry);
  }

  const duplicate_edges = [];
  const seenEdges = new Set();
  const duplicateSeen = new Set();
  const uniqueValidEdges = [];

  for (const edge of validEntries) {
    if (seenEdges.has(edge)) {
      if (!duplicateSeen.has(edge)) {
        duplicate_edges.push(edge);
        duplicateSeen.add(edge);
      }
    } else {
      seenEdges.add(edge);
      uniqueValidEdges.push(edge);
    }
  }

  const childrenMap = {};
  const parentMap = {};
  const allNodes = new Set();
  const addedEdges = [];

  for (const edge of uniqueValidEdges) {
    const [parentNode, childNode] = edge.split("->");
    allNodes.add(parentNode);
    allNodes.add(childNode);

    if (parentMap[childNode] !== undefined) {
      continue;
    }

    parentMap[childNode] = parentNode;
    if (!childrenMap[parentNode]) {
      childrenMap[parentNode] = [];
    }
    childrenMap[parentNode].push(childNode);
    addedEdges.push(edge);
  }

  const uf = new UnionFind(allNodes);
  for (const edge of addedEdges) {
    const [parentNode, childNode] = edge.split("->");
    uf.union(parentNode, childNode);
  }

  const groupsMap = new Map();
  for (const node of allNodes) {
    const root = uf.find(node);
    if (!groupsMap.has(root)) {
      groupsMap.set(root, new Set());
    }
    groupsMap.get(root).add(node);
  }

  const hierarchies = [];

  for (const groupNodes of groupsMap.values()) {
    const nodes = [...groupNodes].sort();
    const groupChildren = {};
    const groupParent = {};

    for (const node of nodes) {
      if (childrenMap[node]) {
        groupChildren[node] = childrenMap[node].filter((child) => groupNodes.has(child));
      }
      if (parentMap[node] !== undefined && groupNodes.has(parentMap[node])) {
        groupParent[node] = parentMap[node];
      }
    }

    const has_cycle = detectCycle(nodes, groupChildren);

    if (has_cycle) {
      hierarchies.push({
        root: nodes[0],
        tree: {},
        has_cycle: true,
      });
      continue;
    }

    const roots = nodes.filter((node) => groupParent[node] === undefined);
    roots.sort();

    for (const root of roots) {
      const tree = { [root]: buildNestedTree(root, groupChildren) };
      const depth = calculateDepth(root, groupChildren);

      hierarchies.push({
        root,
        tree,
        has_cycle: false,
        depth,
      });
    }
  }

  hierarchies.sort((a, b) => {
    if (a.root !== b.root) return a.root.localeCompare(b.root);
    return Number(a.has_cycle) - Number(b.has_cycle);
  });

  const nonCyclic = hierarchies.filter((h) => !h.has_cycle);
  const cyclic = hierarchies.filter((h) => h.has_cycle);

  let largest_tree_root = null;
  if (nonCyclic.length > 0) {
    largest_tree_root = nonCyclic.reduce((best, current) => {
      if (!best || current.depth > best.depth) return current;
      if (current.depth === best.depth && current.root < best.root) return current;
      return best;
    }).root;
  }

  return {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: COLLEGE_ROLL_NUMBER,
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary: {
      total_trees: nonCyclic.length,
      total_cycles: cyclic.length,
      largest_tree_root,
    },
  };
}

app.post("/bfhl", (req, res) => {
  const result = processBfhl(req.body?.data);
  res.json(result);
});

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
