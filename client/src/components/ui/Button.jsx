import { Link } from "react-router-dom";
export default function Button({ to, className = "", ...props }) {
  const Tag = to ? Link : "button";
  return (
    <Tag {...(to ? { to } : {})} className={"btn " + className} {...props} />
  );
}
