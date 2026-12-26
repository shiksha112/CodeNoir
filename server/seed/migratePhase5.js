import connect from "../config/db.js";
import Attempt from "../models/Attempt.js";
import { blank } from "../services/boardService.js";
const db = await connect();
try {
  for (const [path, value] of Object.entries({
    board: blank(),
    boardBonus: 0,
    "typeStats.reconstruct": { correct: 0, wrong: 0 },
    "typeStats.interrogation": { correct: 0, wrong: 0 },
  })) {
    const r = await Attempt.updateMany(
      { [path]: { $exists: false } },
      { $set: { [path]: value } },
    );
    console.info(path, r.modifiedCount);
  }
  await Attempt.createIndexes();
} finally {
  await db.disconnect();
}
