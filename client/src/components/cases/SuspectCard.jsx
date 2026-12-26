import { Paperclip } from "lucide-react";
import { createAvatar } from "@dicebear/core";
import * as style from "@dicebear/notionists";
export default function SuspectCard({ person }) {
  return (
    <article className="photo">
      <Paperclip className="absolute -top-2 right-2" />
      <img
        alt=""
        src={createAvatar(style, { seed: person.avatarSeed }).toDataUri()}
      />
      <b>{person.name}</b>
      <small className="block">{person.role}</small>
      {person.statement && (
        <blockquote className="mt-3 text-sm">“{person.statement}”</blockquote>
      )}
    </article>
  );
}
