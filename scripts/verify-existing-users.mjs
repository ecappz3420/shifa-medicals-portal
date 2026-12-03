// One-time migration: mark existing Firebase accounts as email-verified.
//
//   1. node scripts/verify-existing-users.mjs list  <file>   (changes nothing)
//   2. Edit <file> and delete every account you do not recognise.
//   3. node scripts/verify-existing-users.mjs apply <file>
//
// Set GOOGLE_APPLICATION_CREDENTIALS to the path of a Firebase service account
// key. Keep the key and the list outside the repository.
import { readFileSync, writeFileSync } from "node:fs";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const [command, file] = process.argv.slice(2);
if (!["list", "apply"].includes(command) || !file) {
  console.error("Usage: node scripts/verify-existing-users.mjs <list|apply> <file>");
  process.exit(1);
}

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error("Set GOOGLE_APPLICATION_CREDENTIALS to your service account key file.");
  process.exit(1);
}
if (keyPath) {
  console.log(`Firebase project: ${JSON.parse(readFileSync(keyPath, "utf8")).project_id}`);
}

initializeApp();
const auth = getAuth();

async function list() {
  const lines = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const user of page.users) {
      if (!user.email || user.emailVerified) continue;
      const { creationTime, lastSignInTime } = user.metadata;
      lines.push(`${user.email}  # created: ${creationTime}, last sign-in: ${lastSignInTime || "never"}`);
    }
    pageToken = page.pageToken;
  } while (pageToken);

  // "wx" refuses to overwrite a list you may already have edited.
  writeFileSync(file, lines.join("\n") + "\n", { flag: "wx" });
  console.log(`${lines.length} unverified account(s) written to ${file}. Nothing was changed.`);
}

async function apply() {
  const emails = readFileSync(file, "utf8")
    .split("\n")
    .map((line) => line.split("#")[0].trim())
    .filter(Boolean);

  let failed = 0;
  for (const email of emails) {
    try {
      const user = await auth.getUserByEmail(email);
      await auth.updateUser(user.uid, { emailVerified: true });
      console.log(`verified  ${email}`);
    } catch (error) {
      failed += 1;
      console.error(`FAILED    ${email}: ${error.code || error.message}`);
    }
  }
  console.log(`${emails.length - failed} verified, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}

await (command === "list" ? list() : apply());
