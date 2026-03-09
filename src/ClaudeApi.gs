/**
 * Claude API 連携モジュール
 * フォームデータの情報を濃くする処理と企業調査を担当
 */

var ClaudeApi = {
  /**
   * Claude API を呼び出す共通関数
   * @param {string} systemPrompt - システムプロンプト
   * @param {string} userMessage - ユーザーメッセージ
   * @return {string} Claude の応答テキスト
   */
  call: function (systemPrompt, userMessage) {
    var apiKey = Config.get(Config.CLAUDE_API_KEY);
    var url = "https://api.anthropic.com/v1/messages";

    var payload = {
      model: Config.CLAUDE_MODEL,
      max_tokens: Config.CLAUDE_MAX_TOKENS,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    };

    var options = {
      method: "post",
      contentType: "application/json",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    };

    var response = UrlFetchApp.fetch(url, options);
    var statusCode = response.getResponseCode();

    if (statusCode !== 200) {
      Logger.log("Claude API Error: " + response.getContentText());
      throw new Error("Claude API エラー (HTTP " + statusCode + ")");
    }

    var result = JSON.parse(response.getContentText());
    return result.content[0].text;
  },

  /**
   * フォームから取得した薄い企業情報を濃い内容に変換する
   * @param {Object} formData - フォームの回答データ
   * @return {Object} enrichedData - 濃くした情報 { summary, details }
   */
  enrichAppointmentData: function (formData) {
    var systemPrompt =
      "あなたは新卒採用支援サービスのアポ取得代行事業のアシスタントです。" +
      "アポインターが記入した、採用担当者とのアポ取得情報を受け取り、" +
      "新卒採用・人材採用のビジネス文脈で重要な情報を補足し、より詳細で価値のある概要にまとめてください。" +
      "特に、採用予定人数・対象卒年・決裁権の有無・他社利用状況・課題感は商談の重要ポイントです。" +
      "推測で嘘の情報を追加しないでください。フォームに記載された情報を整理・補強するだけにしてください。" +
      "出力はMarkdown形式ではなく、Slackで読みやすいプレーンテキスト形式にしてください。";

    var userMessage =
      "以下のアポ取得情報を、より詳細で分かりやすい概要にまとめてください：\n\n";

    var keys = Object.keys(formData);
    for (var i = 0; i < keys.length; i++) {
      userMessage += "【" + keys[i] + "】" + formData[keys[i]] + "\n";
    }

    userMessage +=
      "\n上記の情報を整理し、以下の形式で出力してください：\n" +
      "1. 一行サマリー（企業名 - 採用ニーズの要点）\n" +
      "2. 基本情報（担当者・連絡先・決裁権の整理）\n" +
      "3. 採用ニーズ（対象卒年・採用予定人数・課題感の整理）\n" +
      "4. 競合状況（他社利用状況の分析）\n" +
      "5. 商談のポイント（ヒアリング内容を踏まえた提案の方向性）";

    var response = this.call(systemPrompt, userMessage);

    return {
      summary: response,
      rawData: formData,
    };
  },

  /**
   * Web検索結果をもとに企業の詳細調査レポートを生成する
   * @param {string} companyName - 企業名
   * @param {Array} searchResults - Google検索結果の配列
   * @param {Object} formData - 元のフォームデータ
   * @return {string} 調査レポートのテキスト
   */
  generateCompanyReport: function (companyName, searchResults, formData) {
    var systemPrompt =
      "あなたは企業調査の専門家です。" +
      "Web検索結果とフォーム入力情報をもとに、商談準備に役立つ企業調査レポートを作成してください。" +
      "検索結果に含まれる情報のみを使い、推測で嘘の情報を書かないでください。" +
      "情報が見つからない項目は「情報なし」と記載してください。";

    var userMessage = "企業名: " + companyName + "\n\n";
    userMessage += "--- フォーム入力情報 ---\n";
    var keys = Object.keys(formData);
    for (var i = 0; i < keys.length; i++) {
      userMessage += keys[i] + ": " + formData[keys[i]] + "\n";
    }

    userMessage += "\n--- Web検索結果 ---\n";
    for (var j = 0; j < searchResults.length; j++) {
      var r = searchResults[j];
      userMessage +=
        "\n[" +
        (j + 1) +
        "] " +
        r.title +
        "\n" +
        "URL: " +
        r.link +
        "\n" +
        "概要: " +
        r.snippet +
        "\n";
    }

    userMessage +=
      "\n上記の情報をもとに、以下の構成で企業調査レポートを作成してください：\n\n" +
      "■ 企業概要\n" +
      "  - 企業名、所在地、設立年、従業員数、事業内容\n\n" +
      "■ 事業内容・サービス\n" +
      "  - 主要な事業やサービスの詳細\n\n" +
      "■ 最近のニュース・動向\n" +
      "  - 直近のプレスリリースやニュース\n\n" +
      "■ 採用活動の推定状況\n" +
      "  - 新卒採用ページの有無、採用実績、利用している採用媒体の推定\n\n" +
      "■ 商談に向けたポイント\n" +
      "  - 提案時に押さえるべきポイント\n" +
      "  - 想定される課題やニーズ\n\n" +
      "■ 参考URL\n" +
      "  - 検索で見つかった関連URL一覧";

    return this.call(systemPrompt, userMessage);
  },
};
