import { useEffect, useState } from "react";
import { useFx } from "../FxProvider";
import { play } from "../../services/audioService";
export default function Typewriter({ text, hero }) {
  const reduced = useFx().fxLevel !== "full",
    [n, set] = useState(reduced ? text.length : 0);
  useEffect(() => {
    if (reduced) {
      set(text.length);
      return;
    }
    if (n >= text.length) return;
    const timer = setTimeout(
      () => {
        play("typeTick");
        set(n + 1);
      },
      hero ? 44 : 16,
    );
    return () => clearTimeout(timer);
  }, [n, text, hero, reduced]);
  const value = text.slice(0, n);
  return (
    <>
      <span role="group" aria-label={text}>
        <span aria-hidden>
          {hero ? (
            <>
              {value.slice(0, 12)}
              <br />
              <em>{value.slice(13)}</em>
            </>
          ) : (
            value
          )}
          <i className="cursor" />
        </span>
      </span>
      {n < text.length && (
        <button
          className={
            hero ? "sr-only focus:not-sr-only" : "block underline mt-3 text-sm"
          }
          onClick={() => set(text.length)}
        >
          Skip typing
        </button>
      )}
    </>
  );
}
