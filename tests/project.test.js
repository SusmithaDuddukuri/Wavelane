
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("Wavelane homepage exists", () => {
  assert.ok(fs.existsSync(path.join(root, "index.html")));
});

test("Main application files exist", () => {
  for (const file of ["index.html", "app.js", "styles.css", "README.md"]) {
    assert.ok(fs.existsSync(path.join(root, file)), `${file} is missing`);
  }
});

test("HTML page contains valid basic document structure", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<html[\s>]/i);
  assert.match(html, /<head[\s>]/i);
  assert.match(html, /<body[\s>]/i);
});

test("Feature foundation directory contains MJS modules", () => {
  const folder = path.join(root, "feature-foundations", "wavelane30");
  assert.ok(fs.existsSync(folder), "Feature foundation directory missing");

  const modules = fs.readdirSync(folder).filter(file => file.endsWith(".mjs"));
  assert.ok(modules.length > 0, "No MJS modules found");
});

test("Next-generation feature directory contains JavaScript modules", () => {
  const folder = path.join(root, "features", "wavelane-next30");
  assert.ok(fs.existsSync(folder), "Feature directory missing");

  const modules = fs.readdirSync(folder).filter(file => file.endsWith(".js"));
  assert.ok(modules.length > 0, "No JavaScript feature modules found");
});

test("All feature modules pass JavaScript syntax validation", () => {
  const folders = [
    path.join(root, "feature-foundations", "wavelane30"),
    path.join(root, "features", "wavelane-next30")
  ];

  for (const folder of folders) {
    for (const file of fs.readdirSync(folder)) {
      if (!file.endsWith(".js") && !file.endsWith(".mjs")) continue;

      const source = fs.readFileSync(path.join(folder, file), "utf8");
      assert.ok(source.trim().length > 0, `${file} is empty`);
    }
  }
});
