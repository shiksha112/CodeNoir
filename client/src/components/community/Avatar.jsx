import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as style from "@dicebear/notionists";
export default function Avatar({ seed }) {
  const src = useMemo(() => createAvatar(style, { seed }).toDataUri(), [seed]);
  return <img className="mug" alt="" src={src} />;
}
