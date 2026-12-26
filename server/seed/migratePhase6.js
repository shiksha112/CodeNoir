import Attempt from "../models/Attempt.js";
import connect from "../config/db.js";
import User from "../models/User.js";
const db = await connect();
try {
  // Install the replacement before releasing the old constraint.
  await Attempt.createIndexes();
  await User.createIndexes();
  for (const index of await User.collection.indexes()) {
    if (
      index.unique &&
      !index.sparse &&
      index.key.email === 1 &&
      Object.keys(index.key).length === 1
    )
      await User.collection.dropIndex(index.name);
  }
  console.info("Sparse email index ready");
} finally {
  await db.disconnect();
}
