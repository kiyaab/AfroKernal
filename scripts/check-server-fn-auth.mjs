import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const LIB = "src/lib";
const PUBLIC_FILES = new Set(["auth.functions.ts", "otp.functions.ts"]);
const PUBLIC_FNS = new Set(["listCommands", "getCommand"]);

const files = readdirSync(LIB).filter((f) => f.endsWith(".functions.ts"));
const problems = [];
let checked = 0;

for (const file of files) {
  const src = readFileSync(join(LIB, file), "utf8");
  const matches = [...src.matchAll(/export const (\w+)\s*=\s*createServerFn\(/g)];
  matches.forEach((m, i) => {
    const name = m[1];
    const end = i + 1 < matches.length ? matches[i + 1].index : src.length;
    const chunk = src.slice(m.index, end);
    const h = chunk.indexOf(".handler(");
    const chain = h === -1 ? chunk : chunk.slice(0, h);
    const hasAdmin = /\.middleware\(\s*\[[^\]]*\brequirePrismaAdmin\b/.test(chain);
    const hasAuth = hasAdmin || /\.middleware\(\s*\[[^\]]*\brequirePrismaAuth\b/.test(chain);
    const needsAdmin = file === "admin.functions.ts" || /^admin/i.test(name);
    const isPublic = PUBLIC_FILES.has(file) || PUBLIC_FNS.has(name);
    checked++;
    if (needsAdmin && !hasAdmin) problems.push(`${file}: ${name} -> needs requirePrismaAdmin`);
    else if (!needsAdmin && !hasAuth && !isPublic) problems.push(`${file}: ${name} -> needs requirePrismaAuth`);
  });
}

console.log(`Checked ${checked} server functions in ${files.length} files`);
if (problems.length) {
  console.error(`FAIL: ${problems.length} unprotected:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("PASS: all server functions are protected");
