import test from "node:test";
import assert from "node:assert/strict";
import { avatarSource, accountRoute, avatarApi, maxAvatarBytes, minimumPasswordLength, maximumPasswordLength } from "../src/features/identity/account-routes.ts";
import { readFile } from "node:fs/promises";

test("account links and avatar URLs use self-service routes", async () => {
  assert.equal(accountRoute, "/account");
  assert.equal(avatarSource(null), undefined);
  assert.equal(avatarSource("new photo"), `${avatarApi}?v=new%20photo`);
  assert.equal(maxAvatarBytes, 2097152);
  const page = await readFile(new URL("../src/app/(workspace)/account/page.tsx", import.meta.url), "utf8");
  assert.match(page, /await requireEmployee\(\)/);
  assert.doesNotMatch(page, /requirePermission/);
});

test("employee and account password forms share an eight-character minimum", async () => {
  assert.equal(minimumPasswordLength, 8);
  assert.equal(maximumPasswordLength, 128);
  const [account, employee] = await Promise.all([
    readFile(new URL("../src/features/identity/account-form.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/features/identity/employee-manager.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(account, /minLength=\{name === "currentPassword" \? undefined : minimumPasswordLength\}/);
  assert.match(employee, /minLength=\{minimumPasswordLength\}/);
});
test("account layout keeps photo management separate from password security", async () => {
  const source = await readFile(new URL("../src/features/identity/account-form.tsx", import.meta.url), "utf8");
  assert.match(source, /id="profile" aria-labelledby="profile-title"/);
  assert.match(source, /id="password" aria-labelledby="password-title"/);
  assert.match(source, /passwordFields\.map/);
  assert.match(source, /aria-controls=\{name\}/);
  assert.match(source, /setVisiblePasswords\(previous => visible/);
  assert.match(source, /void savePhoto\(\)/);
});