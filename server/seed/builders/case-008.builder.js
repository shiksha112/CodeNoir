import Recorder from "../recorder/ReplayRecorder.js";
import {
  java,
  record,
  predict,
  reconstruct,
  bug,
  file,
  alibi,
} from "./shared.js";
const helpers = `  static class Node {
    int key; Node left, right;
    Node(int k) { key=k; }
  }
  static Node put(Node p, int k) {
    if (p == null) return new Node(k);
    if (k < p.key) p.left = put(p.left,k);
    else p.right = put(p.right,k);
    return p;
  }
  static StringJoiner log = new StringJoiner(",");
  static void walk(Node p) {
    if (p == null) return;
    walk(p.left);
    log.add(""+p.key);
    walk(p.right);
  }`;
const ids = [50, 30, 70, 20, 60, 80, 40];
const source = java(
  `Node root = null;
for(int k : new int[]{${ids}}) root = put(root,k);
walk(root);
System.out.println("inorder:"+log);`,
  helpers,
);
export default function build() {
  const r = new Recorder({
      code: source,
      algorithm: { kind: "bst-insert-traverse", traversal: "inorder" },
    }),
    tree = r.declareTree("Registry");
  const witness = { 20: "s1", 60: "s2", 80: "s3", 40: "s4" };
  let root;
  record(
    r,
    "Node root",
    "start",
    "The notary breaks the seal on an empty register.",
  );
  for (const value of ids) {
    let parent = null,
      curr = root,
      side;
    while (curr) {
      const p = curr;
      side = value < p.value ? "left" : "right";
      record(
        r,
        "if (k <",
        "compare",
        value + " goes " + side + " of " + p.value + ".",
        () => {
          r.vars = { k: value };
          tree.focus(p.id, "compare");
        },
      );
      parent = curr;
      curr = curr[side];
    }
    const node = {
      id: "n" + value,
      value,
      ...(witness[value] ? { suspectId: witness[value] } : {}),
    };
    record(
      r,
      "return new Node",
      "insert",
      value === 40
        ? "The counterfeit page lands immediately below 50 in sorted order."
        : "File " + value + " takes its place.",
      () => {
        r.vars = { k: value };
        tree.insert(parent?.id ?? null, side, node);
      },
      value === 40,
    );
    if (parent) parent[side] = node;
    else root = node;
  }
  const visited = [];
  function walk(p) {
    if (!p) return;
    walk(p.left);
    record(
      r,
      "log.add",
      "visit",
      "The clerk reads " + p.value + " into the certified index.",
      () => {
        tree.focus(p.id);
        visited.push(p.value);
        r.vars = { log: visited.join(",") };
      },
    );
    walk(p.right);
  }
  walk(root);
  const result = "inorder:" + visited.join(",");
  record(
    r,
    "println",
    "print",
    "The third entry identifies the false heir.",
    () => r.print(result),
  );
  const pre = source
    .replace(
      '    walk(p.left);\n    log.add(""+p.key);',
      '    log.add(""+p.key);\n    walk(p.left);',
    )
    .replace("inorder:", "preorder:");
  return file(
    8,
    "The Family Tree Forgery",
    "Tree",
    "The sole counterfeit page lies immediately before 50 in the certified inorder register. Only a claimant can seal their own page. The old trust owns 30, 50 and 70. Identify the heir who added the forgery.",
    "Probate Hall · 04:45",
    "One borrowed name in a seven-page inheritance.",
    [
      ["Alma Reed", "Claim 20", "My page is the smallest."],
      ["Bo Moss", "Claim 60", "My page follows 50 immediately."],
      ["Cy Ford", "Claim 80", "My page comes last."],
      ["Di Vale", "Claim 40", "My page comes after 50."],
    ],
    "Inorder reads 20, 30, 40, 50, 60, 70, 80. Di alone sealed page 40, the predecessor of 50.",
    "A binary search tree stores smaller keys on the left. Inorder visits left subtree, node, then right subtree.",
    r.build(),
    [
      [
        "Certified index",
        "What does the inorder log print?",
        "Visit the left branch before its parent.",
        "The valid register lists the claims in ascending order.",
        predict(
          source,
          [
            "inorder:50,30,20,40,70,60,80",
            result,
            "inorder:20,40,30,60,80,70,50",
          ],
          1,
        ),
      ],
      [
        "Draft index",
        "What does this alternate clerk print?",
        "Here the parent is recorded first.",
        "The draft uses preorder. Its page positions have no legal force.",
        predict(
          pre,
          [
            "preorder:50,30,20,40,70,60,80",
            "preorder:20,30,40,50,60,70,80",
            "preorder:50,30,70,20,60,80,40",
          ],
          0,
        ),
      ],
      [
        "Mirror ink",
        "Repair the insertion rule for a standard BST.",
        "Smaller keys descend left.",
        "The repaired comparison puts 40 in the left subtree of 50.",
        bug(
          source,
          "if (k < p.key) p.left = put(p.left,k);",
          "if (k > p.key) p.left = put(p.left,k);",
          "if (k == p.key) p.left = put(p.left,k);",
          result,
        ),
      ],
      [
        "Loose pages",
        "Rebuild the certified inorder traversal.",
        "Read the keys in increasing order.",
        "The page just before 50 belongs to Di.",
        reconstruct(source, visited.map(String)),
      ],
      [
        "Sworn claims",
        "Whose account contradicts the certified log?",
        "Find the predecessor of 50.",
        "Only Di falsely placed her page after 50.",
        alibi(source),
      ],
    ],
  );
}
