import MapView from "./MapView";
import StackView from "./StackView";
import QueueView from "./QueueView";
import ArrayView from "./ArrayView";
import { lazy, Suspense } from "react";
const views = {
  tree: lazy(() => import("./TreeView")),
  graph: lazy(() => import("./GraphView")),
  dp: lazy(() => import("./DPTable")),
  stack: StackView,
  queue: QueueView,
  array: ArrayView,
  map: MapView,
};
export default function StructureRenderer({ structures, suspects, replay }) {
  return structures.map((s) => {
    const View = views[s.type];
    return (
      <section key={s.id} className="film-panel">
        <h4>
          {s.label}
          <small>
            {s.type} {s.items?.length ? " · " + s.items.length : ""}
          </small>
        </h4>
        <Suspense fallback={<p>Developing frame…</p>}>
          <View
            structure={s}
            suspects={suspects}
            structures={structures}
            staticData={replay?.static}
            final={replay?.steps.at(-1).structures.find((t) => t.id === s.id)}
          />
        </Suspense>
      </section>
    );
  });
}
