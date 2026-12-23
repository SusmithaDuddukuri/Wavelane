
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const appPath = path.join(root, "app.js");
const app = fs.readFileSync(appPath, "utf8");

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
  assert.ok(fs.existsSync(folder));

  assert.ok(
    fs.readdirSync(folder).some(file => file.endsWith(".mjs")),
    "No MJS modules found"
  );
});

test("Next-generation feature directory contains JavaScript modules", () => {
  const folder = path.join(root, "features", "wavelane-next30");
  assert.ok(fs.existsSync(folder));

  assert.ok(
    fs.readdirSync(folder).some(file => file.endsWith(".js")),
    "No JavaScript feature modules found"
  );
});

test("Application and feature modules pass syntax validation", () => {
  const files = [appPath];

  for (const folder of [
    path.join(root, "feature-foundations", "wavelane30"),
    path.join(root, "features", "wavelane-next30")
  ]) {
    for (const file of fs.readdirSync(folder)) {
      if (file.endsWith(".js") || file.endsWith(".mjs")) {
        files.push(path.join(folder, file));
      }
    }
  }

  for (const file of files) {
    const result = spawnSync(process.execPath, ["--check", file], {
      encoding: "utf8"
    });

    assert.equal(
      result.status,
      0,
      `${path.relative(root, file)} has a syntax error:\n${result.stderr}`
    );
  }
});

test("Adding media prevents duplicate IDs", () => {
  const match = app.match(/function add\(type,name,blob,id\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, "Media add function not found");

  const items = [];
  const revoked = [];

  const sandbox = {
    items,
    crypto: { randomUUID: () => "new-id" },
    URL: {
      createObjectURL: () => "blob:new",
      revokeObjectURL: url => revoked.push(url)
    }
  };

  vm.runInNewContext(match[0], sandbox);

  const first = sandbox.add("photo", "Sunrise", {}, "demo-p0");
  const second = sandbox.add("photo", "Sunrise", {}, "demo-p0");

  assert.equal(items.length, 1);
  assert.equal(first, second);
  assert.deepEqual(revoked, ["blob:new"]);
});

test("New media receives a unique ID", () => {
  const match = app.match(/function add\(type,name,blob,id\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match);

  const items = [];
  const sandbox = {
    items,
    crypto: { randomUUID: () => "unique-test-id" },
    URL: {
      createObjectURL: () => "blob:test",
      revokeObjectURL: () => {}
    }
  };

  vm.runInNewContext(match[0], sandbox);

  const result = sandbox.add("photo", "Test photo", {});

  assert.equal(result.id, "unique-test-id");
  assert.equal(items.length, 1);
});

test("Media names are escaped before HTML rendering", () => {
  assert.match(app, /const esc=s=>s\.replace/);
  assert.match(app, /&amp;/);
  assert.match(app, /&lt;/);
  assert.match(app, /&gt;/);
  assert.match(app, /&quot;/);
});

test("Favorite and delete controls are connected to media actions", () => {
  assert.match(app, /data-fav=/);
  assert.match(app, /data-del=/);
  assert.match(app, /save\(i\)/);
  assert.match(app, /del\(i\.id\)/);
});

test("Uploaded media is persisted and restored", () => {
  assert.match(app, /function save\(i\)/);
  assert.match(app, /const loadAll=/);
  assert.match(app, /loadAll\(\)/);
  assert.match(app, /saved\.forEach/);
});

test("Media collections accept valid records", async () => {
  const module = await import("../features/wavelane-next30/01-media-collections.js");
  const record = module.createRecord({
    collectionId: "col-1",
    name: "Travel",
    description: "Travel photos",
    createdAt: "2026-01-01T10:00:00Z",
    updatedAt: "2026-01-02T10:00:00Z"
  });
  assert.equal(module.validateRecord(record).valid, true);
});

test("Media collections reject empty names", async () => {
  const module = await import("../features/wavelane-next30/01-media-collections.js");
  const result = module.validateRecord({
    collectionId: "col-1",
    name: "",
    description: "Photos",
    createdAt: "2026-01-01T10:00:00Z",
    updatedAt: "2026-01-02T10:00:00Z"
  });
  assert.equal(result.valid, false);
});

test("Media collections reject an earlier update date", async () => {
  const module = await import("../features/wavelane-next30/01-media-collections.js");
  const result = module.validateRecord({
    collectionId: "col-1",
    name: "Travel",
    description: "Photos",
    createdAt: "2026-02-01T10:00:00Z",
    updatedAt: "2026-01-01T10:00:00Z"
  });
  assert.equal(result.valid, false);
});
