import { createAvatar } from "@dicebear/core";
import * as style from "@dicebear/notionists";
const portraits = new Map();
export function portrait(person) {
  if (!person) return;
  const key = person.avatarSeed;
  if (!portraits.has(key)) {
    if (portraits.size >= 64) portraits.clear();
    portraits.set(key, createAvatar(style, { seed: key }).toDataUri());
  }
  return portraits.get(key);
}
export default function Item({ item, suspects }) {
  const person = suspects.find((p) => p.id === item.suspectId);
  const src = portrait(person);
  return (
    <span className="ticket">
      {src && <img alt="" src={src} />}
      {person?.name || String(item.value)}
    </span>
  );
}
