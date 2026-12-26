import mongoose from "mongoose";
import env from "./env.js";
export default () => mongoose.connect(env.MONGO_URI);
