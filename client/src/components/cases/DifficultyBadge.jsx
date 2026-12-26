import Badge from "../ui/Badge";
export default function DifficultyBadge({ file }) {
  return (
    <div className="flex items-center gap-3">
      <Badge>{file.difficulty}</Badge>
      <span className="text-teal text-sm">{file.topic}</span>
    </div>
  );
}
