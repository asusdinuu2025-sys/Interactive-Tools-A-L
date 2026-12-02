import { copyFile, mkdir } from "node:fs/promises";

const shared = new URL("./payhere/shared/", import.meta.url);
await mkdir(shared, { recursive: true });

for (const [source, name] of [
  ["../assets/js/studylab-checkout.mjs", "checkout.mjs"],
  ["../assets/icon/studylab-192.png", "icon-192.png"],
  ["../assets/icon/studylab-512.png", "icon-512.png"],
]) {
  await copyFile(new URL(source, import.meta.url), new URL(name, shared));
}
