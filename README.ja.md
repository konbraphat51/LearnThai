# LearnThai

[English](README.md)

LearnThai は、日本語を母語とする成人向けのタイ語学習アプリです。技能ごとに習熟度を推定し、それに合わせて出題を変えます。PCとスマートフォンのブラウザ（iOS Safari・Android Chrome）でオフライン対応の PWA として動きます。スマホはタッチ操作向けの画面、PC などの横長の画面はサイドバー付きの画面になり、キーボードでも操作できます（`1`〜`9` で回答、`Space` で再生、`Enter` で次へ）。

単語リストを順番にこなすのではなく、次の技能をそれぞれ別に推定します。

- 声調・子音の聞き分け：対立ごとのベータ事後分布
- 読みの声調規則：ベイズ知識追跡（BKT）
- 語彙：「聞いて分かる・読める・言える・チャンク」の方向別に FSRS

1日15〜30分のセッションは、この推定をもとに組み立てます。中身は次の4つです。

- 高変動音声訓練（HVPT）
- 間隔反復カード
- 段階的に説明する声調規則エンジン
- 段階別読み物（グレーデッドリーダー）

2週間ごとの組み込みテストと、すべての操作を記録するイベントログで、学習者1人での実験（単一事例実験）を行えます。

**公開版：** https://konbraphat51.github.io/LearnThai/ （スマホで開き、「ホーム画面に追加」で入れられます）

設計書：[Docs/DesignSpec.ja.md](Docs/DesignSpec.ja.md) · アーキテクチャ：[Docs/Architecture.ja.md](Docs/Architecture.ja.md) · 教材パイプライン：[Docs/ContentPipeline.ja.md](Docs/ContentPipeline.ja.md)

> 同梱の教材パックは **サンプル**（118語）です。自動照合は済んでいますが、**母語話者の確認はまだです**。音声は端末の読み上げ機能を使います（Azure TTS でパックを作った場合を除く）。

## リポジトリ構成

| パス              | 内容                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `Packages/Core`   | 学習ロジック（純粋な TypeScript で DOM 非依存）。学習者モデル、声調規則エンジン、スケジューラ、出題生成      |
| `Packages/Client` | Vue 3 の PWA（Vite）。UI は既定で英語、日本語にも対応                                                        |
| `Pipeline`        | Python（uv）のオフライン教材パイプライン。版付きの教材パックを `Packages/Client/public/ContentPacks/` に出力 |
| `Content/Seeds`   | 人手で整える元データ（語彙、ミニマルペア、文章、文法、話者）                                                 |
| `Docs`            | 設計書・アーキテクチャ文書                                                                                   |

## 初回セットアップ

必要なもの：

- Node.js 20以上（22推奨）
- pnpm 10
- Python 3.11以上と [uv](https://docs.astral.sh/uv/)（教材を作り直すときだけ）

```bash
git clone https://github.com/konbraphat51/LearnThai.git
cd LearnThai
pnpm install
pnpm dev            # http://localhost:5173
```

ビルド済みの教材パックがリポジトリに入っているので、Python がなくてもアプリは動きます。

教材を作り直すとき：

```bash
cd Pipeline
uv sync --all-extras
uv run learnthai build
```

クラウド TTS などの鍵を使う場合は、`.env.example` を `.env` にコピーして値を入れてください。

### スマートフォンで試す

```bash
pnpm dev:phone      # LAN 向け HTTPS 開発サーバ（自己署名証明書）
```

1. スマホで `https://<PCのIP>:5173` を開き、証明書の警告を許可します。マイクとサービスワーカーには HTTPS が必要です。
2. Windows では、ファイアウォールで Node.js をプライベートネットワークに許可します。
3. アプリとして入れるには「ホーム画面に追加」を使います（iOS は共有メニュー、Android はブラウザのメニュー）。
4. 音が出ない場合は、端末の読み上げ設定でタイ語音声を追加するか、Azure TTS でパックを作ってください。

## 2回目以降の起動

```bash
git pull
pnpm install        # 依存が変わったときだけ
pnpm dev            # または pnpm dev:phone
```

学習データは端末ごとにブラウザの IndexedDB に保存されます。別の端末へ移すときは、「設定 → ログの書き出し／読み込み」を使ってください。

## デプロイ

`main` に push すると `.github/workflows/DeployPages.yml` が実行されます。

1. lint・テスト・ビルド
2. `Packages/Client/dist` を GitHub Pages に公開

プルリクエストでは、同じ検査とビルドだけを行い、公開はしません。ビルドは相対パスとハッシュ方式のルーティングを使うので、`/<リポジトリ名>/` 以下でも動きます。前提として、リポジトリの Settings → Pages で **Source** を **GitHub Actions** にしてください。

## 主なコマンド

| コマンド                                                                   | 用途                                                                                                                 |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm dev:phone`                                              | 開発サーバ（ローカル／LAN 向け HTTPS）                                                                               |
| `pnpm build`                                                               | 全パッケージの型検査とビルド（クライアントは `Packages/Client/dist`）                                                |
| `pnpm test`                                                                | 単体・結合テスト（Vitest）                                                                                           |
| `pnpm typecheck` / `pnpm lint` / `pnpm format`                             | 静的検査と Prettier                                                                                                  |
| `pnpm e2e`                                                                 | Playwright による表示のスモークテスト（iPhone/Pixel はタップ、1366×768 の PC はキーボードで操作。先に `pnpm build`） |
| `uv run learnthai build [--version X] [--tts none\|azure]`                 | `Content/Seeds` から教材パックを作る（`Pipeline/` で実行）                                                           |
| `uv run learnthai check-tones`                                             | PyThaiNLP が綴りから求めた声調を確認用に表示                                                                         |
| `uv run learnthai segment "<タイ語>"`                                      | 単語分割（未知語は `?` 付き）                                                                                        |
| `uv run --extra analysis learnthai analyze <events.csv> --experiment <id>` | 書き出したログで実験条件を比較                                                                                       |
| `uv run pytest` / `uv run mypy Src` / `uv run ruff check`                  | パイプラインの検査                                                                                                   |

Windows の PowerShell でも上記のまま動きます。Playwright のブラウザが入っていない場合は、最初に一度 `pnpm --filter @learnthai/client exec playwright install chromium` を実行してください。
