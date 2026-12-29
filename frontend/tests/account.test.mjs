import test from "node:test";
import assert from "node:assert/strict";
import { avatarSource, accountRoute, avatarApi, maxAvatarBytes } from "../src/features/identity/account-routes.ts";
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
