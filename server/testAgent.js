import request from "supertest";
export async function agentFor(app) {
  const agent = request.agent(app);
  const response = await agent.get("/api/auth/me?probe=1").expect(200);
  agent.set(
    "X-CSRF-Token",
    response.headers["set-cookie"]
      .find((c) => c.startsWith("csrf="))
      .split(";")[0]
      .slice(5),
  );
  return agent;
}
