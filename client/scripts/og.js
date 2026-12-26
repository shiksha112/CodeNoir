import sharp from "sharp";
const art = Buffer.from(
  `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="rain" width="43" height="95" patternUnits="userSpaceOnUse" patternTransform="rotate(16)"><path d="M3 0v40 M25 40v17" stroke="#fff" opacity=".1"/></pattern><radialGradient id="light"><stop stop-color="#cb8728" stop-opacity=".7"/><stop offset="1" stop-color="#0b0b0f"/></radialGradient></defs><rect width="1200" height="630" fill="#0b0b0f"/><circle cx="910" cy="290" r="340" fill="url(#light)"/><circle cx="920" cy="250" r="117" fill="#f5a524"/><path d="M680 630V360h95V240h78v220h65V325h112V200h90v230h80v200" fill="#15151c"/><path stroke="#f5a524" stroke-width="13" stroke-dasharray="15 17" d="M801 262v95m24-95v160m145-65v133m104-260v157"/><rect width="1200" height="630" fill="url(#rain)"/><g font-family="sans-serif" font-weight="bold" fill="#ede6d6"><text x="72" y="115" fill="#f5a524" font-size="27" letter-spacing="6">CODE//NOIR</text><text x="72" y="300" font-size="90">Every bug is</text><text x="72" y="404" font-size="90" fill="#f5a524">a crime scene.</text><text x="75" y="530" font-size="25">Read the code. Break the alibi.</text></g></svg>`,
);
await sharp(art).png().toFile("public/og-image.png");
for (const n of [32, 180, 192, 512])
  await sharp("public/icon.svg")
    .resize(n)
    .png()
    .toFile("public/icon-" + n + ".png");
