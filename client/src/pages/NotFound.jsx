import Button from "../components/ui/Button";
export default function NotFound() {
  return (
    <section className="wrap py-24">
      <div className="kicker">404 · File missing</div>
      <h1>Case not found</h1>
      <Button to="/">Return home</Button>
    </section>
  );
}
