import Lane from "./Lane";
export default function StackView(props) {
  return (
    <div className="shaft">
      <Lane {...props} />
    </div>
  );
}
