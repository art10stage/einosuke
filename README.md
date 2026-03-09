# アポ取得 → Slack通知 & 企業調査自動化システム

Googleフォームでアポ取得情報を入力すると、自動的にSlackに通知し、企業調査レポートを作成するGoogle Apps Scriptプロジェクトです。

## 処理フロー

```
Googleフォーム送信
  ↓
① Slackチャンネルにフォーム入力データ（生データ）を投稿
  ↓
② Claude API で入力情報をリッチ化 → Slackスレッドに投稿
  ↓
③ Google Custom Search API で企業をWeb調査（採用情報含む）
  ↓
④ Claude API で調査レポートを生成
  ↓
⑤ Googleドキュメントにレポートを保存
  ↓
⑥ Slackスレッドにレポート要約 + ドキュメントリンクを投稿
```

## ファイル構成

```
src/
├── Main.gs           # メインエントリーポイント（フォーム送信トリガー）
├── Config.gs         # 設定・定数管理
├── FormCreator.gs    # Googleフォーム自動作成
├── ClaudeApi.gs      # Claude API連携（情報エンリッチ・レポート生成）
├── SlackNotifier.gs  # Slack通知（チャンネル投稿・スレッド返信）
├── WebResearcher.gs  # Web調査（Google Custom Search API）
└── DocCreator.gs     # Googleドキュメント作成
```

## セットアップ手順

### 1. Googleフォームの準備

`FormCreator.gs` の `createAppointmentForm()` 関数をGASエディタから実行すると、以下の項目を持つフォームが自動作成されます。
手動で作成する場合は、以下の項目名を正確に設定してください：

| 項目名 | 入力形式 | 必須 |
|---|---|---|
| アポインターID | テキスト | ○ |
| 企業名 | テキスト | ○ |
| アポ取得日 | 日付 | ○ |
| 商談日 | 日付 | ○ |
| 担当者名 | テキスト | ○ |
| メールアドレス | テキスト（メール検証付き） | ○ |
| 電話番号 | テキスト | ○ |
| 部署 | テキスト | |
| 役職 | テキスト | |
| 決裁権有無 | 選択式（あり/なし/不明） | ○ |
| 採用予定人数 | テキスト | |
| 対象卒年 | テキスト（例: 27,28） | ○ |
| 他社利用状況 | 段落 | |
| 課題感 | 段落 | |
| ヒアリング内容 | 段落 | |

> **重要**: 項目名に「企業名」「会社名」「社名」のいずれかを含めてください。システムが自動で企業名を判別します。

### 2. Google Apps Script プロジェクトの作成

1. Googleフォームを開く
2. メニューの `︙`（三点リーダー）→「スクリプトエディタ」をクリック
3. `src/` 内の各 `.gs` ファイルの内容をスクリプトエディタにコピー
   - ファイルごとに「+」ボタンで新しいスクリプトファイルを追加
   - ファイル名は `.gs` を除いた名前で作成（例: `Config`, `Main` など）

### 3. 外部サービスの設定

#### Slack Bot の作成

1. [Slack API](https://api.slack.com/apps) にアクセス
2. 「Create New App」→「From scratch」を選択
3. アプリ名と対象ワークスペースを設定
4. 「OAuth & Permissions」で以下のBot Token Scopesを追加：
   - `chat:write` - メッセージ投稿
   - `chat:write.public` - パブリックチャンネルへの投稿（任意）
5. 「Install to Workspace」でインストール
6. **Bot User OAuth Token** (`xoxb-...`) をコピー
7. 通知先チャンネルにBotを招待（チャンネルで `/invite @ボット名`）
8. チャンネルIDを取得（チャンネル名を右クリック →「リンクをコピー」→ URLの末尾がID）

#### Claude API キーの取得

1. [Anthropic Console](https://console.anthropic.com/) にアクセス
2. API Keysページでキーを作成
3. APIキーをコピー

#### Google Custom Search API の設定

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成
2. 「Custom Search API」を有効化
3. 認証情報からAPIキーを作成
4. [Programmable Search Engine](https://programmablesearchengine.google.com/) でカスタム検索エンジンを作成
   - 「ウェブ全体を検索」をON
   - 検索エンジンID（cx）をコピー

### 4. Script Properties の設定

GASエディタで「プロジェクトの設定」→「スクリプト プロパティ」に以下を追加：

| プロパティ名 | 値 |
|---|---|
| `SLACK_BOT_TOKEN` | Slack Bot User OAuth Token (`xoxb-...`) |
| `SLACK_CHANNEL_ID` | 通知先SlackチャンネルのID |
| `CLAUDE_API_KEY` | Anthropic API Key |
| `GOOGLE_CUSTOM_SEARCH_API_KEY` | Google Custom Search API Key |
| `GOOGLE_CUSTOM_SEARCH_ENGINE_ID` | カスタム検索エンジンID (cx) |

### 5. トリガーの設定

1. GASエディタで「トリガー」（時計アイコン）をクリック
2. 「トリガーを追加」をクリック
3. 以下を設定：
   - 実行する関数: `onFormSubmit`
   - イベントソース: 「フォームから」
   - イベントの種類: 「フォーム送信時」
4. 保存して権限を承認

### 6. テスト実行

GASエディタで `testRun` 関数を選択して実行し、動作を確認してください。

## 注意事項

- **APIコスト**: Claude API と Google Custom Search API は従量課金です。利用量にご注意ください。
- **GAS実行時間制限**: Google Apps Script は1回の実行が最大6分です。通常この処理は1〜2分で完了します。
- **Googleドキュメント**: 作成されたドキュメントはスクリプト実行者のGoogleドライブに保存されます。
- **エラー通知**: 処理中にエラーが発生した場合、Slackチャンネルにエラー内容が通知されます。
