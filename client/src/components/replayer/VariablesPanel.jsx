import { memo } from "react";
function VariablesPanel({ vars, previous = {} }) {
  return (
    <section className="film-panel">
      <h4>Variables</h4>
      <table>
        <tbody>
          {Object.entries(vars).map(([name, value]) => {
            const current = JSON.stringify(value),
              prior = JSON.stringify(previous[name]);
            return (
              <tr key={name}>
                <th>{name}</th>
                <td key={current} className={current !== prior ? "change" : ""}>
                  {current !== prior && prior !== undefined && (
                    <del>{prior}</del>
                  )}{" "}
                  {current}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!Object.keys(vars).length && <small>No local values yet</small>}
    </section>
  );
}

export default memo(VariablesPanel);
