import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "tests", "fixtures");
const to = join(root, "dist", "tests", "fixtures");
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
