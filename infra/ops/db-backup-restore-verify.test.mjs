import test from "node:test";
import assert from "node:assert/strict";
import { buildMysqlBackupRestorePlan, verifyMysqlBackupRestore } from "./db-backup-restore-verify.mjs";

test("buildMysqlBackupRestorePlan validates required config and builds docker commands", () => {
  assert.throws(() => buildMysqlBackupRestorePlan({ container: "", database: "db", user: "u", backupFile: "/tmp/b.sql" }));
  const plan = buildMysqlBackupRestorePlan({
    container: "espacio-mysql",
    database: "espacio_qa",
    user: "espacio_app",
    backupFile: "/tmp/b.sql",
  });
  assert.equal(plan.backupCmd[0], "docker");
  assert.ok(plan.backupCmd[1].some((a) => a.includes("mysqldump")));
  assert.ok(plan.restoreCmd[1].some((a) => a.includes("mysql ")));
});

test("verifyMysqlBackupRestore returns DRY_RUN without executing docker", () => {
  const res = verifyMysqlBackupRestore({
    container: "espacio-mysql",
    database: "espacio_qa",
    user: "espacio_app",
    dryRun: true,
  });
  assert.equal(res.status, "DRY_RUN");
});

test("verifyMysqlBackupRestore passes when table count matches before and after restore", () => {
  const calls = [];
  const mockExec = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (args.some((a) => a.includes("SHOW TABLES"))) return "12\n";
    return "";
  };
  const res = verifyMysqlBackupRestore({
    container: "espacio-mysql",
    database: "espacio_qa",
    user: "espacio_app",
    execFn: mockExec,
  });
  assert.equal(res.status, "PASS");
  assert.equal(calls.length, 4);
});
