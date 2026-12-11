import { execSync } from "node:child_process";

function run(cmd) {
  execSync(cmd, { stdio: "inherit" });
}

run("npx prisma generate");

if (
  process.env.VERCEL &&
  process.env.DATABASE_URL &&
  /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL)
) {
  console.log("Vercel Postgres detected — syncing Prisma schema...");
  run("npx prisma db push --skip-generate");
}

run("npx next build");
