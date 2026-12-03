#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import path from "node:path";

/**
 * Builds deterministic Docker backup and restore commands for MySQL 8.4.
 * Credentials are read from environment variables inside the container or caller env.
 * @param {{ container: string, database: string, user: string, backupFile: string }} cfg
 */
export function buildMysqlBackupRestorePlan(cfg) {
  if (!cfg.container || !cfg.database || !cfg.user) {
    throw new Error("MySQL backup plan requires container, database, and user");
  }
  return {
    backupCmd: [
      "docker",
      ["exec", cfg.container, "sh", "-c", `mysqldump --no-tablespaces -u "${cfg.user}" -p"$MYSQL_PASSWORD" "${cfg.database}" > "${cfg.backupFile}"`],
    ],
    restoreCmd: [
      "docker",
      ["exec", cfg.container, "sh", "-c", `mysql -u "${cfg.user}" -p"$MYSQL_PASSWORD" "${cfg.database}" < "${cfg.backupFile}"`],
    ],
    verifyCmd: [
      "docker",
      ["exec", cfg.container, "sh", "-c", `mysql -N -B -u "${cfg.user}" -p"$MYSQL_PASSWORD" -e "SHOW TABLES;" "${cfg.database}" | wc -l`],
    ],
  };
}

/**
 * Verifies MySQL backup and restore by executing the plan via an injectable runner.
 * @param {{ container: string, database: string, user: string, backupFile?: string, dryRun?: boolean, execFn?: Function }} opts
 */
export function verifyMysqlBackupRestore({
  container,
  database,
  user,
  backupFile = "/tmp/espacio_qa_backup.sql",
  dryRun = false,
  execFn = execFileSync,
}) {
  const plan = buildMysqlBackupRestorePlan({ container, database, user, backupFile });
  if (dryRun) {
    return {
      id: "BACKUP-RESTORE-MYSQL",
      status: "DRY_RUN",
      detail: `Plan ready for container '${container}' database '${database}' (${backupFile}).`,
      plan,
    };
  }

  const beforeCount = Number(String(execFn(plan.verifyCmd[0], plan.verifyCmd[1], { encoding: "utf8" })).trim());
  execFn(plan.backupCmd[0], plan.backupCmd[1], { encoding: "utf8" });
  execFn(plan.restoreCmd[0], plan.restoreCmd[1], { encoding: "utf8" });
  const afterCount = Number(String(execFn(plan.verifyCmd[0], plan.verifyCmd[1], { encoding: "utf8" })).trim());

  const ok = Number.isFinite(beforeCount) && beforeCount === afterCount;
  return {
    id: "BACKUP-RESTORE-MYSQL",
    status: ok ? "PASS" : "FAIL",
    detail: ok
      ? `MySQL backup/restore verified for '${database}': table count remained ${afterCount}.`
      : `MySQL table count mismatch after restore: before=${beforeCount}, after=${afterCount}.`,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isMain) {
  const dryRun = process.argv.includes("--dry-run");
  const result = verifyMysqlBackupRestore({
    container: process.env.MYSQL_CONTAINER || "espacio-mysql",
    database: process.env.MYSQL_DATABASE || "espacio_qa",
    user: process.env.MYSQL_USER || "espacio_app",
    dryRun,
  });
  console.log(`[${result.status}] ${result.id}: ${result.detail}`);
  if (result.status === "FAIL") process.exitCode = 1;
}
