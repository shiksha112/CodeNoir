import Lane from "./structures/Lane";
export default function SceneView({ structure, suspects, step }) {
  if (!structure) return null;
  return (
    <section
      data-type={structure.type}
      className={"scene " + (step.keyMoment ? "alert-scene" : "")}
    >
      <h4>
        {structure.label}
        <small>CAM 0{structure.type === "stack" ? 1 : 2}</small>
      </h4>
      <div className="lamps">
        <i />
        <i />
        <i />
      </div>
      <div className="gate">{structure.type === "stack" ? "EXIT →" : "09"}</div>
      <Lane structure={structure} suspects={suspects} scene />
      <div className="floor" />
      <small>● REC · Frame {step.step}</small>
    </section>
  );
}
