import Recorder from "../recorder/ReplayRecorder.js";
import {
  java,
  record,
  predict,
  interview,
  bug,
  file,
  alibi,
  reconstruct,
} from "./shared.js";
const weights = [1, 2, 3, 4],
  values = [3, 5, 7, 8],
  names = ["Ring", "Watch", "Vase", "Statue"],
  capacity = 7;
const fill = `int[] w={1,2,3,4}, v={3,5,7,8};
String[] names={"Ring","Watch","Vase","Statue"};
int[][] dp=new int[5][8];
for(int i=1;i<=4;i++){
  for(int c=1;c<=7;c++){
    dp[i][c]=dp[i-1][c];
    if(c>=w[i-1])
      dp[i][c]=Math.max(dp[i][c],v[i-1]+dp[i-1][c-w[i-1]]);
  }
}`;
const trace = `
int c=7;
for(int i=4;i>0 && c>0;i--){
  if(dp[i][c]!=dp[i-1][c]){
    System.out.println(names[i-1]);
    c-=w[i-1];
  }
}`;
const code = java(
  fill +
    trace.replace("System.out.println(names[i-1]);", "// Take item i.") +
    `
StringJoiner rows=new StringJoiner("|");
for(int[] row:dp){
  StringJoiner cells=new StringJoiner(" ");
  for(int x:row) cells.add(""+x);
  rows.add(cells.toString());
}
System.out.println("table:"+rows+"|best:"+dp[4][7]);`,
);
const plain = java(fill + "\nSystem.out.println(dp[4][7]);");
export default function build() {
  const r = new Recorder({ code, algorithm: { kind: "knapsack01" } });
  const colLabels = Array.from({ length: 8 }, (_, i) => String(i)),
    rowLabels = ["No items", ...names];
  const dp = r.declareDP(
    "Haul",
    {
      recurrence: "knapsack01",
      params: { weights, values, capacity },
      rowLabels,
      colLabels,
    },
    "table",
  );
  record(r, "int[][]", "start", "No items or no capacity gives zero.");
  for (let i = 1; i <= 4; i++)
    for (let c = 1; c <= 7; c++) {
      const w = weights[i - 1],
        v = values[i - 1],
        skip = dp.read(i - 1, c),
        deps = [[i - 1, c]];
      let formula = "dp[" + (i - 1) + "][" + c + "] = " + skip,
        best = skip;
      if (c >= w) {
        deps.push([i - 1, c - w]);
        const prior = dp.read(i - 1, c - w);
        best = Math.max(skip, v + prior);
        formula = "max(" + skip + ", " + v + " + " + prior + ") = " + best;
      }
      record(
        r,
        c >= w ? "Math.max" : "dp[i][c]=dp",
        "fill",
        names[i - 1] +
          " at capacity " +
          c +
          (best > skip ? " improves the haul." : " stays out."),
        () => {
          r.vars = { i, c, best };
          dp.fill(i, c, best, { deps, formula });
        },
        i === 4 && c === 7,
      );
    }
  let c = 7;
  const path = [[4, c]],
    chosen = [];
  for (let i = 4; i && c; i--) {
    const take = dp.read(i, c) !== dp.read(i - 1, c),
      note = (take ? "Take " : "Skip ") + names[i - 1];
    if (take) {
      chosen.push(names[i - 1]);
      c -= weights[i - 1];
    }
    path.push([i - 1, c]);
    record(r, take ? "c-=" : "if(dp", "backtrack", note, () => {
      r.vars = { i, c, best: dp.read(4, 7) };
      dp.backtrack(path, note + " → capacity " + c);
    });
  }
  record(r, "println", "print", "The optimal bag is accounted for.", () =>
    r.print(
      "table:" +
        rowLabels
          .map((_, i) => colLabels.map((_, j) => dp.read(i, j)).join(" "))
          .join("|") +
        "|best:" +
        dp.read(4, 7),
    ),
  );
  const claims = java(
    fill +
      `
System.out.println("q1="+dp[1][2]);
System.out.println("q2="+dp[2][3]);
System.out.println("q3="+dp[4][7]);`,
  );
  const correct = "dp[i][c]=Math.max(dp[i][c],v[i-1]+dp[i-1][c-w[i-1]]);",
    wrong = correct.replace("dp[i-1]", "dp[i]");
  return file(
    10,
    "The Smuggler's Optimal Haul",
    "DP",
    "Customs scanned four sealed bags. The statements list their verified contents. The smuggler packed the unique highest-value set fitting seven units, with one copy of each object available. Ring, Watch, Vase and Statue weigh 1, 2, 3 and 4 and are worth 3, 5, 7 and 8 respectively.",
    "Bonded warehouse",
    "One bag took the maximum possible value.",
    [
      ["Ivy Reed", "Collector", "Vase and Statue."],
      ["Jon Lake", "Dealer", "Watch and Vase."],
      ["Kit Bell", "Agent", "Ring, Watch and Vase."],
      ["Liv Moon", "Broker", "Statue, Watch and Ring."],
    ],
    "Statue leaves three units for Watch and Ring. Their combined value is 16. Only Liv carried those three objects.",
    "Each row admits one new object. Reading both alternatives from the preceding row prevents reuse.",
    r.build(),
    [
      [
        "Manifest",
        "What is the maximum value?",
        "Compare taking and skipping each item.",
        "The highest legal total is 16.",
        predict(plain, ["15", "16", "21"], 1),
      ],
      [
        "Replica shop",
        "What does this separate shop print with unlimited rings?",
        "Rings cost one weight unit.",
        "Replicas can repeat. The stolen objects cannot.",
        predict(java("System.out.println(7*3);"), ["16", "21", "7"], 1),
      ],
      [
        "Double entry",
        "Repair the line allowing an object twice.",
        "Both choices need the previous row.",
        "A second copy would exceed the legal optimum.",
        bug(plain, correct, wrong, "dp[i][c]=0;", "16"),
      ],
      [
        "Unpack",
        "Arrange the items in printed order.",
        "Start at row four and work upward.",
        "Statue, Watch and Ring fill all seven units.",
        reconstruct(java(fill + trace), chosen),
      ],
      [
        "Appraisal",
        "Check the broker’s valuation claims.",
        "Row one has only one ring.",
        "Two units still allow just one ring in row one.",
        interview(claims, "s4", [
          ["One item type at capacity two yields six.", 6, 3],
          ["Two types at capacity three yield eight.", 8, 8],
          ["The full bag yields sixteen.", 16, 16],
        ]),
      ],
      [
        "Bag scan",
        "Whose bag matches the optimal set?",
        "Match the objects from the reverse walk.",
        "Only Liv carried the optimal set.",
        alibi(java(fill + trace)),
      ],
    ],
  );
}
