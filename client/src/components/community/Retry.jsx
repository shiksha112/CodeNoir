export default function Retry({ error, retry }) {
  return (
    <div role="alert" className="panel">
      {error}{" "}
      <button className="underline" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
