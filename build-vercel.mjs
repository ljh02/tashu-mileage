import { cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const outputDirectory = "dist";
const staticEntries = [
  "index.html",
  "style.css",
  "app.js",
  "courses.js",
  "notices.js",
  "rental.js",
  "stations.js",
  "assets",
  "vendor",
];

mkdirSync(outputDirectory, { recursive: true });
for (const entry of staticEntries) {
  cpSync(entry, join(outputDirectory, entry), { recursive: true });
}
