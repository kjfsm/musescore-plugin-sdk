import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// publishConfig.registry に書くと `changeset publish` まで souko へ向く。
const REGISTRY = "https://pkg.souko.kjfsm.net/npm-private/";

const token = process.env.SOUKO_TOKEN;
if (!token) throw new Error("SOUKO_TOKEN に @kjfsm/* を読める read のトークンを入れる");

async function isPublished(name: string, version: string): Promise<boolean> {
  const response = await fetch(new URL(name.replace("/", "%2f"), REGISTRY), {
    headers: { authorization: `Bearer ${token}` },
  });
  if (response.status === 404) return false;
  // 401 や 403 を未公開扱いにすると、原因が publish の失敗の陰に隠れる。
  if (!response.ok) throw new Error(`${name} の packument を読めない: ${response.status}`);
  const { versions }: { versions: Record<string, unknown> } = await response.json();
  return Object.hasOwn(versions, version);
}

// changeset が残る push で出すと、版を上げる前の中身がその版番号で出る。
const pending = readdirSync(".changeset").filter((f) => f.endsWith(".md") && f !== "README.md");
if (pending.length > 0) {
  console.log(
    `changeset が残っている(${pending.join(", ")})。Version Packages PR のマージ後に出す`,
  );
  process.exit(0);
}

const workdir = mkdtempSync(join(tmpdir(), "publish-souko-"));
const userconfig = join(workdir, ".npmrc");
const { host, pathname } = new URL(REGISTRY);
// 値はファイルに書かず、npm に環境変数から展開させる。OIDC の交換に失敗すると npm はこの read の
// トークンで続け、souko が 403 で断る。
writeFileSync(userconfig, `//${host}${pathname}:_authToken=\${SOUKO_TOKEN}\n`);

for (const directory of readdirSync("packages")) {
  const cwd = resolve("packages", directory);
  const manifest: { name: string; version: string; private?: boolean } = JSON.parse(
    readFileSync(join(cwd, "package.json"), "utf8"),
  );
  if (manifest.private) continue;
  const { name, version } = manifest;

  if (await isPublished(name, version)) {
    console.log(`${name}@${version} は souko に publish 済み`);
    continue;
  }
  // `npm publish` はディレクトリから出すと `workspace:*` をそのまま載せる。npm へ出した版と同じく
  // pnpm に書き換えさせた tarball を出す。
  const tarball = execFileSync("pnpm", ["pack", "--pack-destination", workdir], {
    cwd,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .at(-1);
  if (!tarball) throw new Error(`${name} の tarball を作れない`);
  // pnpm にも OIDC の交換はあるが、souko 自身のリリースが通しているのは npm(11.5.1 以上)の交換なので、それに合わせる。
  // setup-node が job に NPM_CONFIG_USERCONFIG を入れるので、環境変数ではなく引数で上書きする。
  execFileSync(
    "npm",
    ["publish", resolve(workdir, tarball), "--registry", REGISTRY, "--userconfig", userconfig],
    { stdio: "inherit" },
  );
}
