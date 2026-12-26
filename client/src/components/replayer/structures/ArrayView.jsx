import { motion, LayoutGroup } from "framer-motion";
import { useId } from "react";
import Item from "./Item";
export default function ArrayView({ structure: s, suspects }) {
  return (
    <LayoutGroup id={useId()}>
      <div className="cells">
        {s.items.map((item, i) => (
          <div key={i} className={s.highlight?.index === i ? "lit" : ""}>
            <Item item={item} suspects={suspects} />
            <small>[{i}]</small>
            {Object.entries(s.pointers || {}).map(
              ([name, n]) =>
                n === i && (
                  <motion.b layoutId={name} key={name}>
                    ↑ {name}
                  </motion.b>
                ),
            )}
          </div>
        ))}
      </div>
    </LayoutGroup>
  );
}
