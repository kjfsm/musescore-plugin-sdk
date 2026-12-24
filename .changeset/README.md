# Changesets

このディレクトリは [changesets](https://github.com/changesets/changesets) で管理しています。

## changeset の追加

リリースに含めたい変更を作ったら、changeset を追加してください。

```sh
pnpm changeset
```

対象パッケージを選び、`patch` / `minor` / `major` を指定し、要約を書きます。
生成された `.changeset/*.md` を変更と一緒にコミットします。

private パッケージ(`@kjfsm/musescore-plugin-sdk-types-generator`、`@kjfsm/musescore-plugin-sdk-hello-world` 等の examples)は
publish 対象から自動的に除外されます。

## リリースフロー

GitHub Actions の `Release`(`.github/workflows/release.yml`)が行います。

1. `main` への push をトリガに `changesets/action` が動き、未消化の changeset があれば
   `chore: Version Packages` という PR を自動作成します。これがリリース対象のバージョン bump と
   `CHANGELOG.md` 更新を含みます。

2. その PR を merge すると、`Release` が `ci.yml` を呼んで検証します。PR は `GITHUB_TOKEN` で作るので、
   PR の段階では CI が起動しません。落ちたときは、changeset を付けずに直して `main` へ merge すると、
   同じ版をもう一度検証して出します。

3. 検証が通ると、`pnpm -r publish --dry-run` のあと `changeset publish` で npm に公開されます。
   認証は npmjs.com に登録した Trusted Publisher(OIDC)で、トークンは持ちません
   (登録する値はルートの README)。npm provenance(`NPM_CONFIG_PROVENANCE=true`)を有効にしているので、
   GitHub Actions の OIDC によるサプライチェーン署名が付きます。
