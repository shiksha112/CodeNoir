const pages = {
  privacy: [
    "Privacy",
    "We store your detective name, a local avatar seed, preferences, case attempts, board notes, XP and badges. Registered accounts also store your email and a password hash. Guest records expire after 24 hours and are removed during startup or hourly cleanup. Upgrading keeps your record.",
    "Session and request protection cookies keep you signed in and protect changes. Your browser remembers display and sound preferences. We use no advertising trackers. Optional monitoring samples technical errors without account fields.",
    "Your profile and scores can be public. Hiding your ranking leaves a limited public identity. Use Settings to export or delete your account. Avoid personal information in board notes.",
  ],
  terms: [
    "Terms",
    "Use CodeNoir to practise reading code. Keep your credentials private and use a fictional detective name. Do not disrupt the service, automate scores or impersonate another player.",
    "Guest files are temporary. Save progress by creating an account before expiry. The game is provided as available. Rankings and case content can change.",
  ],
  credits: [
    "Credits",
    "Notionists by Zoish via DiceBear, CC0 1.0. DiceBear software is MIT licensed. Lucide icons use the ISC license with Feather contributions under MIT.",
    "Inter, Bebas Neue, JetBrains Mono and Courier Prime are distributed under the SIL Open Font License 1.1.",
    "Built with React, React Router, Zustand, Framer Motion, Tailwind CSS, Mongoose, Express and Vite (MIT). Prism uses MIT. Sound effects are synthesized in your browser.",
  ],
};
export default function Info({ page }) {
  const [title, ...body] = pages[page];
  return (
    <section className="wrap py-16 max-w-3xl">
      <h1>{title}</h1>
      {body.map((p) => (
        <p key={p} className="my-6">
          {p}
        </p>
      ))}
      {page === "credits" && (
        <a
          className="underline"
          href="https://www.dicebear.com/styles/notionists/"
        >
          Avatar source and license
        </a>
      )}
    </section>
  );
}
