/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");

it("every repo path named in docs/PLAN.md exists", () => {
  const plan = readFileSync(join(root, "docs/PLAN.md"), "utf8");
  const paths = [...plan.matchAll(/`((?:src|supabase|tests|scripts)\/[^`\s]+)`/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(10);
  expect(paths.filter((p) => !existsSync(join(root, p)))).toEqual([]);
});
