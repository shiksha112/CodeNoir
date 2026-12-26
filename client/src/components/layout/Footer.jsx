import { Link } from "react-router-dom";
export default function Footer() {
  return (
    <footer className="wrap flex flex-wrap items-center gap-4">
      <span className="mr-auto">CODE//NOIR © 2026</span>
      {["Privacy", "Terms", "Credits"].map((t) => (
        <Link key={t} to={"/" + t.toLowerCase()}>
          {t}
        </Link>
      ))}
      <a href={import.meta.env.VITE_GITHUB_URL || "https://github.com/"}>
        GitHub
      </a>
      <a href={import.meta.env.VITE_PORTFOLIO_URL || "/credits"}>Portfolio</a>
    </footer>
  );
}
