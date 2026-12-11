#!/usr/bin/env node
// Offline structural lint for firestore.rules. It is NOT a replacement for the Firebase compiler/emulator, but it catches the typo classes
// that would block a deployment: unbalanced brackets/quotes, dangling operators, missing semicolons, undefined helper functions.
import fs from "fs";
const raw = fs.readFileSync(process.argv[2] || new URL("../firestore.rules", import.meta.url), "utf8");
// String-aware comment stripping: a "//" inside a quoted string (for example a URL pattern) is NOT a comment.
function stripComments(src) {
  let out = "", q = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { out += c; if (c === "\\") { out += src[++i] ?? ""; } else if (c === q) q = null; continue; }
    if (c === "'" || c === '"') { q = c; out += c; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; out += "\n"; continue; }
    out += c;
  }
  return out;
}
const text = stripComments(raw);
const problems = [];
const bad = (line, msg) => problems.push(`line ~${line}: ${msg}`);
const lineOf = idx => text.slice(0, idx).split("\n").length;

// 1. whole-file bracket balance, ignoring string contents
const stripped = text.replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""');
const pairs = { "{": "}", "(": ")", "[": "]" };
const stack = [];
for (let i = 0; i < stripped.length; i++) {
  const c = stripped[i];
  if (pairs[c]) stack.push([c, i]);
  else if (Object.values(pairs).includes(c)) { const top = stack.pop(); if (!top || pairs[top[0]] !== c) { bad(lineOf(i), `unexpected '${c}'`); break; } }
}
if (stack.length) bad(lineOf(stack[stack.length - 1][1]), `unclosed '${stack[stack.length - 1][0]}'`);
// 2. quotes balanced per line
text.split("\n").forEach((l, n) => { const q = (l.replace(/\\'/g, "").match(/'/g) || []).length; if (q % 2) bad(n + 1, "odd number of single quotes"); });
// 3. allow statements: each must be `allow <ops>: if <expr>;` with a balanced, well-formed expression
const allowRe = /allow\s+([a-z, ]+?)\s*:\s*if\s+([\s\S]*?);\s*(?=\s*(?:allow|match|function|\}|$))/g;
let m, count = 0;
while ((m = allowRe.exec(stripped))) {
  count++; const expr = m[2], ln = lineOf(m.index);
  const depth = { "(": 0, "[": 0 };
  for (const c of expr) { if (c === "(") depth["("]++; if (c === ")") depth["("]--; if (c === "[") depth["["]++; if (c === "]") depth["["]--; if (depth["("] < 0 || depth["["] < 0) { bad(ln, "closing bracket without opener in: " + expr.slice(0, 60).replace(/\s+/g, " ")); break; } }
  if (depth["("] || depth["["]) bad(ln, "unbalanced brackets in allow statement: " + expr.slice(0, 60).replace(/\s+/g, " "));
  if (/(&&|\|\|)\s*(\)|;|$)/.test(expr.trim()) || /(&&|\|\|)\s*(&&|\|\|)/.test(expr)) bad(ln, "dangling/duplicated operator: " + expr.slice(-60).replace(/\s+/g, " "));
  if (/^\s*(&&|\|\|)/.test(expr)) bad(ln, "expression starts with an operator");
}
// 4. every allow keyword is matched by the parser above (catches a missing semicolon swallowing the next rule)
const allowKeywords = (stripped.match(/\ballow\s+[a-z, ]+:/g) || []).length;
if (allowKeywords !== count) bad(0, `found ${allowKeywords} allow statements but only ${count} parsed cleanly (missing semicolon?)`);
// 5. functions: declared once, return a value, and every called helper exists
const fnNames = [...stripped.matchAll(/function\s+(\w+)\s*\(/g)].map(x => x[1]);
fnNames.forEach(n => { if (fnNames.filter(x => x === n).length > 1) bad(0, `function '${n}' declared twice`); });
for (const fm of stripped.matchAll(/function\s+(\w+)\s*\([^)]*\)\s*\{([\s\S]*?)\n\s*\}/g)) if (!/\breturn\b/.test(fm[2])) bad(lineOf(fm.index), `function '${fm[1]}' has no return`);
const builtin = new Set(["get", "getAfter", "exists", "existsAfter", "string", "int", "float", "bool", "hasOnly", "hasAll", "hasAny", "keys", "diff", "affectedKeys", "size", "matches", "toMillis", "abs", "debug", "in", "is", "path", "data", "join", "concat", "hasValue", "format", "values", "addedKeys", "removedKeys", "changedKeys", "unchangedKeys", "ceil", "floor", "round", "sqrt", "pow", "date", "timestamp", "duration", "latlng", "toString", "split", "lower", "upper", "trim", "replace", "hasPrefix", "hasSuffix", "contains", "map", "list", "bytes", "toUtf8", "toBase64", "toHexString", "year", "month", "day", "hours", "minutes", "seconds", "nanos", "toMicros", "toMillis", "seconds", "if", "match", "allow", "function", "return", "database", "request", "resource", "auth", "token", "time"]);
const called = new Set([...stripped.matchAll(/(?<![.\w])([A-Za-z_]\w*)\s*\(/g)].map(x => x[1]));
called.forEach(n => { if (!fnNames.includes(n) && !builtin.has(n)) bad(0, `call to undefined function '${n}'`); });
// 6. a single catch-all deny must remain
if (!/match\s+\/\{[A-Za-z]+=\*\*\}/.test(stripped)) bad(0, "no catch-all deny rule found");
if (problems.length) { console.error("RULES LINT FAILED:\n - " + problems.join("\n - ")); process.exit(1); }
console.log(`Rules lint passed: balanced brackets/quotes, ${count} allow statements well-formed, ${fnNames.length} helper functions defined once with returns, no undefined calls, catch-all deny present.`);
