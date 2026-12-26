export default function Card({ className = "", ...props }) {
  return <article className={"panel " + className} {...props} />;
}
