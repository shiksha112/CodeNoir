import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FolderOpen, ArrowRight } from "lucide-react";
import Button from "../components/ui/Button";
import Typewriter from "../components/ui/Typewriter";
import { GuestButton } from "../components/Guest";
import { useAuthStore } from "../store/useAuthStore";
import { useFx } from "../components/FxProvider";
const Story = lazy(() => import("../components/landing/Story"));
export default function Landing() {
  const user = useAuthStore((s) => s.user),
    { fxLevel, settings } = useFx(),
    hero = useRef(),
    below = useRef(),
    [load, set] = useState(false),
    [visible, show] = useState(true);
  useEffect(() => {
    if (!window.IntersectionObserver) {
      set(true);
      return;
    }
    const watch = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        if (e.target === hero.current) show(e.isIntersecting);
        else if (e.isIntersecting) set(true);
      }),
    );
    watch.observe(hero.current);
    watch.observe(below.current);
    return () => watch.disconnect();
  }, []);
  function light(e) {
    if (
      fxLevel !== "full" ||
      !matchMedia("(pointer:fine) and (min-width:900px)").matches
    )
      return;
    const el = e.currentTarget;
    el.style.setProperty("--x", e.clientX + "px");
    el.style.setProperty(
      "--y",
      e.clientY - el.getBoundingClientRect().top + "px",
    );
  }
  return (
    <>
      <section ref={hero} className="hero" onPointerMove={light}>
        {visible && fxLevel === "full" && <div className="rain" />}
        <div className="wrap relative">
          <div className="kicker">A coding detective game</div>
          <h1>
            <Typewriter hero text="Every bug is a crime scene." />
          </h1>
          <p>
            Read the logs. Break the alibis. Solve crimes with code in a city
            that never sleeps.
          </p>
          <div className="flex gap-4 items-center flex-wrap">
            <Button to={user ? "/cases" : "/register"}>
              <FolderOpen size={19} />
              {user ? "Resume Investigation" : "Open a Case"}
              <ArrowRight size={18} />
            </Button>
            {!user && <GuestButton />}
          </div>
          <small>Sound: {settings.sound.mute ? "off" : "on"}</small>
        </div>
      </section>
      <div ref={below} style={{ minHeight: "65vh" }}>
        {load && (
          <Suspense fallback={<div className="skeleton" />}>
            <Story />
          </Suspense>
        )}
      </div>
    </>
  );
}
