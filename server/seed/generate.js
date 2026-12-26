import { build } from "./build.js";
await build(process.argv.includes("--check"));
