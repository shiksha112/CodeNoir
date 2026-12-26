import { Router } from "express";
import wrap from "../utils/asyncHandler.js";
import Case from "../models/Case.js";
import User from "../models/User.js";
const invalidate = [];
export const clearPublic = () => invalidate.forEach((f) => f());
function cached(load) {
  let data,
    until = 0;
  invalidate.push(() => {
    until = 0;
  });
  return wrap(async (req, res) => {
    if (Date.now() >= until) {
      data = await load();
      until = Date.now() + 300000;
    }
    res
      .set(
        "Cache-Control",
        "public, max-age=" +
          Math.max(0, Math.floor((until - Date.now()) / 1000)),
      )
      .json({ success: true, data });
  });
}
export default Router()
  .get(
    "/cases-preview",
    cached(async () => {
      const rows = await Case.find(
        { isPublished: true, isTutorial: { $ne: true } },
        "title tagline topic difficulty -_id",
      )
        .sort({ order: -1 })
        .limit(100)
        .lean();
      const first = new Map();
      for (const row of rows)
        if (!first.has(row.topic)) first.set(row.topic, row);
      return [...new Set([...first.values(), ...rows])].slice(0, 6).reverse();
    }),
  )
  .get(
    "/stats",
    cached(async () => {
      const [publishedCases, [stats]] = await Promise.all([
        Case.countDocuments({ isPublished: true, isTutorial: { $ne: true } }),
        User.aggregate([
          { $match: { isGuest: { $ne: true } } },
          {
            $group: {
              _id: null,
              detectives: { $sum: 1 },
              casesSolved: {
                $sum: { $size: { $ifNull: ["$solvedCases", []] } },
              },
            },
          },
        ]),
      ]);
      return {
        publishedCases,
        detectives: stats?.detectives ?? 0,
        casesSolved: stats?.casesSolved ?? 0,
      };
    }),
  );
