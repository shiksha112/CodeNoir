export default function Input({ label, ...props }) {
  return (
    <label className="grid gap-2 text-sm">
      {label}
      <input {...props} />
    </label>
  );
}
