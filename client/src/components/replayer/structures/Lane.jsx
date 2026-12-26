import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useFx } from "../../FxProvider";
import Item from "./Item";
export default function Lane({ structure: s, suspects, scene = false }) {
  const stack = s.type === "stack",
    os = useReducedMotion(),
    reduce = useFx().fxLevel !== "full" || os;
  if (!scene && stack)
    return (
      <div className="stack-lane">
        {s.items.map((item, i) => (
          <div
            key={item.suspectId ?? i}
            className={s.highlight?.index === i ? "lit" : ""}
          >
            <Item item={item} suspects={suspects} />
            {i === s.items.length - 1 && <b>TOP</b>}
          </div>
        ))}
        {!s.items.length && <small>Empty</small>}
      </div>
    );
  const offset = stack && !scene ? { y: -40 } : { x: 44 };
  return (
    <div className={scene ? "actors" : stack ? "stack-lane" : "queue-lane"}>
      <AnimatePresence initial={false}>
        {s.items.map((item, i) => (
          <motion.div
            layout={!reduce && !stack}
            transition={{ duration: reduce ? 0 : 0.34 }}
            key={
              item.suspectId ??
              String(item.value) +
                "-" +
                s.items.slice(0, i).filter((v) => v.value === item.value).length
            }
            initial={reduce ? false : { opacity: 0, ...offset }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, ...(stack ? offset : { x: -48 }) }
            }
            className={s.highlight?.index === i ? "lit" : ""}
          >
            <Item item={item} suspects={suspects} />
            {!scene && stack && i === s.items.length - 1 && <b>TOP</b>}
          </motion.div>
        ))}
      </AnimatePresence>
      {!s.items.length && !scene && <small>Empty</small>}
    </div>
  );
}
