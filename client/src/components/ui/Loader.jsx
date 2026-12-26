export default function Loader({ full }) {
  return (
    <div
      role="status"
      className={
        full
          ? "min-h-screen grid place-items-center text-amber"
          : "grid gap-5 md:grid-cols-2"
      }
    >
      {full ? (
        <div className="wrap">
          <span className="sr-only">Opening files</span>
          <div className="skeleton" />
        </div>
      ) : (
        <>
          <span className="sr-only">Loading files</span>
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}
    </div>
  );
}
