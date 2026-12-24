import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// souko を npm の上位集合にする。npm の版を写してから、手元の版(正式版か `next` の先行版)を出す。
// souko は同じ名前を自分で持つと上流(npm)を見なくなるので、写し漏れた版は souko から消えて見える。

// publishConfig.registry に書くと `changeset publish` まで souko へ向く。
const SOUKO = "https://pkg.souko.kjfsm.net/npm-private/";
const NPM = "https://registry.npmjs.org/";

const token = process.env.SOUKO_TOKEN;
if (!token) {
  throw new Error("SOUKO_TOKEN に @kjfsm/* を読める read のトークンを入れる");
}

interface Packument {
  "dist-tags": Record<string, string>;
  versions: Record<string, { dist: { tarball: string } }>;
}

async function packument(registry: string, name: string): Promise<Packument | null> {
  const response = await fetch(new URL(name.replace("/", "%2f"), registry), {
    headers: registry === SOUKO ? { authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 404) {
    return null;
  }
  // 401 や 403 を未公開扱いにすると、原因が publish の失敗の陰に隠れる。
  if (!response.ok) {
    throw new Error(`${name} の packument を ${registry} から読めない: ${response.status}`);
  }
  return (await response.json()) as Packument;
}

const isStable = (version: string) => !version.includes("-");
function compareStable(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) {
      return x[i] - y[i];
    }
  }
  return 0;
}

const workdir = mkdtempSync(join(tmpdir(), "publish-souko-"));
const userconfig = join(workdir, ".npmrc");
const { host, pathname } = new URL(SOUKO);
// 値はファイルに書かず、npm に環境変数から展開させる。OIDC の交換に失敗すると npm はこの read の
// トークンで続け、souko が 403 で断る。
writeFileSync(userconfig, `//${host}${pathname}:_authToken=\${SOUKO_TOKEN}\n`);

function publish(tarball: string, tag: string) {
  // pnpm にも OIDC の交換はあるが、souko 自身のリリースが通しているのは npm(11.5.1 以上)の交換なので、それに合わせる。
  // setup-node が job に NPM_CONFIG_USERCONFIG を入れるので、環境変数ではなく引数で上書きする。
  // npm は送る前に packument の版を見て断る。souko が上流の npm の packument を返すあいだは写す版が
  // 全部そこにあるので、--force で外す。上書きは souko が 403 で断る。
  execFileSync(
    "npm",
    ["publish", tarball, "--registry", SOUKO, "--userconfig", userconfig, "--tag", tag, "--force"],
    { stdio: "inherit" },
  );
}

const pendingChangesets = readdirSync(".changeset").some(
  (f) => f.endsWith(".md") && f !== "README.md",
);

for (const directory of readdirSync("packages")) {
  const cwd = resolve("packages", directory);
  const manifest = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as {
    name: string;
    version: string;
    private?: boolean;
  };
  if (manifest.private) {
    continue;
  }
  const { name, version } = manifest;
  // changeset が残るまま正式版の番号で出すと、版を上げる前の中身がその番号で souko に残る。
  if (pendingChangesets && isStable(version)) {
    throw new Error(
      `${name}@${version}: changeset が残っている。先行版は changeset version --snapshot で番号を振る`,
    );
  }

  const souko = await packument(SOUKO, name);
  // souko がまだその名前を持たないときは npm の packument を上流として返すので、tarball の置き場で見分ける。
  const hosted = new Set(
    Object.entries(souko?.versions ?? {})
      .filter(([, v]) => v.dist.tarball.startsWith(SOUKO))
      .map(([v]) => v),
  );
  let latest = [...hosted].filter(isStable).sort(compareStable).at(-1);
  // 古い版を後から出すと latest が巻き戻るので、souko の latest より古い版には別の dist-tag を付ける。
  const tagFor = (v: string) => {
    if (!isStable(v)) {
      return "next";
    }
    if (latest && compareStable(v, latest) < 0) {
      return "backport";
    }
    latest = v;
    return "latest";
  };

  const npm = await packument(NPM, name);
  const upstream = npm?.versions ?? {};
  const missing = Object.keys(upstream)
    .filter((v) => !hosted.has(v) && isStable(v))
    .sort(compareStable);
  // 最初の1版を出した時点で souko は上流を見なくなるので、取れない版があれば souko に触る前に止める。
  const files = new Map<string, string>();
  for (const v of missing) {
    // 手元で作り直さず npm の tarball を写す。中身が npm と同じバイト列になる。
    const response = await fetch(upstream[v].dist.tarball);
    if (!response.ok) {
      throw new Error(`${name}@${v} の tarball を npm から取れない: ${response.status}`);
    }
    const file = join(workdir, `${directory}-${v}.tgz`);
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    files.set(v, file);
  }
  for (const [v, file] of files) {
    console.log(`${name}@${v} を npm から写す`);
    publish(file, tagFor(v));
    hosted.add(v);
  }

  if (hosted.has(version)) {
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
  if (!tarball) {
    throw new Error(`${name} の tarball を作れない`);
  }
  publish(resolve(workdir, tarball), tagFor(version));
}
