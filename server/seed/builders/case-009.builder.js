import Recorder from "../recorder/ReplayRecorder.js";
import {
  java,
  record,
  predict,
  interview,
  bug,
  file,
  alibi,
} from "./shared.js";
const nodes = [
  ["Vault", 50, 10],
  ["Market", 22, 30],
  ["Pier", 75, 30],
  ["Loft", 10, 60, "s1"],
  ["Mill", 39, 57],
  ["Dock", 75, 57, "s2"],
  ["Hotel", 39, 86, "s3"],
  ["Hangar", 85, 86, "s4"],
].map(([label, x, y, suspectId], i) => ({
  id: String.fromCharCode(65 + i),
  label,
  x,
  y,
  ...(suspectId ? { suspectId } : {}),
}));
const edges = ["AB", "AC", "BD", "BE", "CF", "EG", "FH"].map(([from, to]) => ({
  from,
  to,
}));
const map = Object.fromEntries(nodes.map((n) => [n.id, []]));
for (const { from, to } of edges) {
  map[from].push(to);
  map[to].push(from);
}
const graph =
  "String[] roads = {" +
  Object.values(map)
    .map((a) => '"' + a.join("") + '"')
    .join(",") +
  "};";
const search = `${graph}
int[] dist = new int[8]; Arrays.fill(dist,-1);
Queue<Character> q = new ArrayDeque<>();
StringJoiner log = new StringJoiner(",");
dist[0]=0; q.offer('A');
while(!q.isEmpty()){
  char u=q.remove();
  log.add(""+u);
  for(char v:roads[u-'A'].toCharArray()){
    if(dist[v-'A']!=-1) continue;
    dist[v-'A']=dist[u-'A']+1;
    q.offer(v);
  }
}`;
const code = java(
  search +
    `
StringJoiner report = new StringJoiner(",");
for(int i=0;i<8;i++) report.add(""+(char)('A'+i)+"="+dist[i]);
System.out.println("order:"+log+"|dist:"+report);`,
);
const plain = java(search + "\nSystem.out.println(log);");
const dfs = java(
  graph + "\nwalk(roads,'A');\nSystem.out.println(log);",
  `  static boolean[] seen = new boolean[8];
  static StringJoiner log = new StringJoiner(",");
  static void walk(String[] roads,char u){
    seen[u-'A']=true;
    log.add(""+u);
    for(char v:roads[u-'A'].toCharArray())
      if(!seen[v-'A']) walk(roads,v);
  }`,
);
export default function build() {
  const r = new Recorder({ code, algorithm: { kind: "bfs", start: "A" } }),
    city = r.declareGraph(
      "City",
      { nodes, edges, directed: false },
      "Queue",
      "map",
    ),
    q = r.declareQueue("Queue");
  const dist = {},
    order = [],
    prev = {};
  record(r, "Queue<Character>", "start", "The vault alarm starts the clock.");
  record(
    r,
    "q.offer('A')",
    "enqueue",
    "Vault enters the queue at distance zero.",
    () => {
      q.enqueue("A");
      city.setState("A", "frontier");
      dist.A = 0;
      r.vars = { dist };
    },
  );
  while (q.length) {
    let u;
    record(
      r,
      "q.remove",
      "dequeue",
      "Check the oldest location in the queue.",
      () => {
        u = q.dequeue();
        city.setState(u, "visiting");
        order.push(u);
        r.vars = { u, dist, order: order.join(",") };
      },
    );
    for (const v of map[u])
      if (dist[v] === undefined) {
        record(
          r,
          "q.offer(v)",
          "enqueue",
          "Road " + u + " to " + v + " sets distance " + (dist[u] + 1) + ".",
          () => {
            dist[v] = dist[u] + 1;
            prev[v] = u;
            q.enqueue(v);
            city.setState(v, "frontier", [u, v]);
          },
          v === "H",
        );
      }
    record(
      r,
      "for(char v",
      "mark",
      "All roads from " + u + " are checked.",
      () => city.setState(u, "visited"),
    );
  }
  const path = [];
  for (let p = "H"; p; p = prev[p]) path.unshift(p);
  record(
    r,
    "println",
    "print",
    "The only three-hop escape through Dock ends at Hangar.",
    () => {
      city.path(path);
      r.print(
        "order:" +
          order.join(",") +
          "|dist:" +
          nodes.map((n) => n.id + "=" + dist[n.id]).join(","),
      );
    },
  );
  const claims = java(
    search +
      `
System.out.println("q1="+dist[3]);
System.out.println("q2="+dist[5]);
System.out.println("q3="+dist[7]);`,
  );
  return file(
    9,
    "The Getaway Route",
    "Graph",
    "A courier left Vault (A), crossed Dock (F) on the second hop and stopped at a private hideout on hop three. Each hideout admits only its owner. Roads are bidirectional. A to H index the roads array from zero. Each string lists the adjacent letters in inspection order.",
    "South Basin · 02:10",
    "Three hops from the vault. A single gate opened.",
    [
      ["Enid Holt", "Loft D", "My shortest route takes two hops."],
      ["Finn Gray", "Dock F", "My gate is two hops from A."],
      ["Gia Banks", "Hotel G", "My shortest route takes three hops."],
      ["Hal West", "Hangar H", "My shortest route takes two hops."],
    ],
    "The courier took A, C, F, H. Only H can follow F on a third hop to a private hideout. Hal alone controls H and lied about its distance.",
    "BFS serves a queue in discovery order. Marking neighbors on enqueue gives shortest hop counts on an unweighted map.",
    r.build(),
    [
      [
        "Dispatch tape",
        "In what order are the locations removed?",
        "Read each neighbor string from left to right.",
        "The first layer contains B and C. The second includes Dock.",
        predict(
          plain,
          ["A,B,D,E,G,C,F,H", order.join(","), "A,C,B,F,E,D,H,G"],
          1,
        ),
      ],
      [
        "Night watch",
        "Which order does this recursive patrol print?",
        "Finish one branch before trying another.",
        "DFS prints a patrol order, not the escape route.",
        predict(
          dfs,
          ["A,B,C,D,E,F,G,H", "A,B,D,E,G,C,F,H", "A,C,F,H,B,D,E,G"],
          1,
        ),
      ],
      [
        "Broken radio",
        "Restore FIFO processing. Which line and replacement fix the next location?",
        "Remove the head of the deque.",
        "The repaired search reaches Hangar only after Dock.",
        bug(
          plain.replace("Queue<Character>", "Deque<Character>"),
          "char u=q.remove();",
          "char u=q.removeLast();",
          "char u=q.peekLast();",
          order.join(","),
        ),
      ],
      [
        "Radio witness",
        "Compare each claim with the printed distances.",
        "D, F and H use indices 3, 5 and 7.",
        "Hangar is three hops away. Dock is two.",
        interview(claims, "s4", [
          ["Loft D is two hops away.", 2, 2],
          ["Dock F is two hops away.", 2, 2],
          ["Hangar H is two hops away.", 2, 3],
        ]),
      ],
      [
        "Gate records",
        "Whose shortest-route claim is false?",
        "Only one private hideout can follow F on the third hop.",
        "Hal owns the only gate matching the route.",
        alibi(claims),
      ],
    ],
  );
}
