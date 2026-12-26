import { useEffect, useRef } from "react";
export default function Dialog({ children, close, label, large = false }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className={large ? "warrant" : "prompt"}
    >
      {children}
    </dialog>
  );
}
