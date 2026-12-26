import { useReducer, useEffect, useCallback } from "react";
export const initial = { index: 0, speed: 1, playing: false };
export function reducePlayer(state, action, steps) {
  const last = steps.length - 1;
  const seek = (n, play = false) => ({
    ...state,
    index: Math.min(last, Math.max(n, 0)),
    playing: play && n < last,
  });
  switch (action.type) {
    case "NEXT":
      return seek(state.index + 1, state.playing);
    case "PREV":
      return seek(state.index - 1);
    case "GOTO":
      return seek(action.index);
    case "RESTART":
      return seek(0);
    case "TOGGLE":
      return seek(state.index === last ? 0 : state.index, !state.playing);
    case "SET_SPEED":
      return [0.5, 1, 2].includes(action.speed)
        ? { ...state, speed: action.speed }
        : state;
    case "NEXT_KEY": {
      const next = steps.findIndex((s, i) => i > state.index && s.keyMoment);
      return seek(next < 0 ? steps.findIndex((s) => s.keyMoment) : next);
    }
    default:
      return state;
  }
}
export default function useTracePlayer(steps, onAdvance) {
  const [state, dispatch] = useReducer(
    (s, a) => reducePlayer(s, a, steps),
    initial,
  );
  const send = useCallback(
    (type, props = {}) => dispatch({ type, ...props }),
    [],
  );
  const next = useCallback(() => {
    if (onAdvance?.(state.index + 1)) {
      send("GOTO", { index: state.index });
      return;
    }
    send("NEXT");
  }, [onAdvance, state.index, send]);
  useEffect(() => {
    if (!state.playing) return;
    const timer = setTimeout(next, 1200 / state.speed);
    return () => clearTimeout(timer);
  }, [next, state.playing, state.speed]);
  return { ...state, send, next };
}
