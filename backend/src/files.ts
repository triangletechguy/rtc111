import { existsSync } from "fs";
import path from "path";

export function findExistingPath(candidates: string[]) {
  return candidates.find((candidate) => existsSync(path.join(candidate, "index.html"))) ?? "";
}

export function findExistingFile(candidates: string[]) {
  return candidates.find((candidate) => existsSync(candidate)) ?? "";
}
