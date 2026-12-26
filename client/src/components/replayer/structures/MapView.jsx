import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Item from "./Item";
export default function MapView({ structure: s, suspects }) {
  const reduced = useReducedMotion();
  return (
    <table className="buckets">
      <thead>
        <tr>
          <th>Key</th>
          <th>Stored value</th>
        </tr>
      </thead>
      <tbody>
        <AnimatePresence initial={false}>
          {s.items.map((item) => (
            <motion.tr
              key={item.key}
              layout={!reduced}
              initial={{ opacity: 0, x: reduced ? 0 : 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.28 }}
              className={s.highlight?.key === item.key ? "lit" : ""}
            >
              <th>{item.key}</th>
              <td>
                <Item item={item} suspects={suspects} />
              </td>
            </motion.tr>
          ))}
        </AnimatePresence>
        {!s.items.length && (
          <tr>
            <td colSpan={2}>Empty register</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
