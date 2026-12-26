import Lane from "./Lane";
export default function QueueView(props) {
  return (
    <div className="rail">
      <div className="flex justify-between">
        <small>FRONT</small>
        <small>BACK</small>
      </div>
      <Lane {...props} />
    </div>
  );
}
