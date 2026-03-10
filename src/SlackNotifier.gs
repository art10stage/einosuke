/**
 * Slack通知モジュール
 * Slack Block Kit を使ってリッチなフォーマットでチャンネルへ投稿する
 */

var SlackNotifier = {
  /**
   * Slack API を呼び出す共通関数
   * @param {string} endpoint - APIエンドポイント名
   * @param {Object} payload - リクエストボディ
   * @return {Object} APIレスポンス
   */
  apiCall: function (endpoint, payload) {
    var token = Config.get(Config.SLACK_BOT_TOKEN);
    var url = "https://slack.com/api/" + endpoint;

    var options = {
      method: "post",
      contentType: "application/json; charset=utf-8",
      headers: {
        Authorization: "Bearer " + token,
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    };

    var response = UrlFetchApp.fetch(url, options);
    var result = JSON.parse(response.getContentText());

    if (!result.ok) {
      Logger.log(
        "Slack API Error [" + endpoint + "]: " + JSON.stringify(result)
      );
      throw new Error("Slack API エラー: " + (result.error || "unknown"));
    }

    return result;
  },

  /**
   * チャンネルにアポ取得概要を Block Kit 形式で投稿する
   * @param {Object} enrichedData - Claude で濃くした情報
   * @param {Object} formData - フォームの元データ
   * @param {string} companyName - 企業名
   * @return {string} メッセージのタイムスタンプ (ts) - スレッド返信用
   */
  postAppointmentSummary: function (enrichedData, formData, companyName) {
    var channelId = Config.get(Config.SLACK_CHANNEL_ID);
    var now = Utilities.formatDate(
      new Date(),
      "Asia/Tokyo",
      "yyyy/MM/dd HH:mm"
    );

    var blocks = [];

    // ヘッダー
    blocks.push({
      type: "header",
      text: {
        type: "plain_text",
        text: ":handshake: 新規アポ取得",
        emoji: true,
      },
    });

    // 企業名・日時のコンテキスト
    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: ":office: *" + companyName + "*　|　:clock3: " + now,
        },
      ],
    });

    blocks.push({ type: "divider" });

    // フォーム入力データをフィールドで表示
    var fields = [];
    var keys = Object.keys(formData);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var value = formData[key];
      if (!value || value.toString().trim() === "") continue;
      fields.push({
        type: "mrkdwn",
        text: "*" + key + "*\n" + value,
      });
    }

    // Slackのfieldsは1ブロックにつき最大10個
    while (fields.length > 0) {
      var chunk = fields.splice(0, 10);
      blocks.push({
        type: "section",
        fields: chunk,
      });
    }

    blocks.push({ type: "divider" });

    // Claude によるエンリッチ情報
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: ":bulb: *AI分析・補足情報*",
      },
    });

    // enrichedData.summary を適切な長さに分割して投稿
    var summaryChunks = this.splitText(enrichedData.summary, 3000);
    for (var j = 0; j < summaryChunks.length; j++) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: summaryChunks[j],
        },
      });
    }

    // フォールバック用のプレーンテキスト
    var fallbackText =
      "新規アポ取得: " + companyName + " (" + now + ")";

    var payload = {
      channel: channelId,
      text: fallbackText,
      blocks: blocks,
      unfurl_links: false,
    };

    var result = this.apiCall("chat.postMessage", payload);
    Logger.log("Slack投稿成功 - ts: " + result.ts);
    return result.ts;
  },

  /**
   * スレッドに企業調査レポートとGoogleドキュメントリンクを投稿する
   * @param {string} threadTs - 親メッセージのタイムスタンプ
   * @param {string} reportSummary - レポートの要約
   * @param {string} docUrl - Googleドキュメントの URL
   */
  postCompanyReportThread: function (threadTs, reportSummary, docUrl) {
    var channelId = Config.get(Config.SLACK_CHANNEL_ID);

    var blocks = [];

    // レポートヘッダー
    blocks.push({
      type: "header",
      text: {
        type: "plain_text",
        text: ":mag: 企業調査レポート",
        emoji: true,
      },
    });

    blocks.push({ type: "divider" });

    // レポート本文を分割して投稿
    var chunks = this.splitText(reportSummary, 3000);
    for (var i = 0; i < chunks.length; i++) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: chunks[i],
        },
      });
    }

    blocks.push({ type: "divider" });

    // Googleドキュメントリンク
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text:
          ":page_facing_up: *詳細レポート（Googleドキュメント）*\n" +
          "<" + docUrl + "|:link: レポートを開く>",
      },
    });

    var payload = {
      channel: channelId,
      text: "企業調査レポートが完成しました",
      blocks: blocks,
      thread_ts: threadTs,
      unfurl_links: true,
    };

    this.apiCall("chat.postMessage", payload);
    Logger.log("スレッド返信投稿成功");
  },

  /**
   * エラー通知を送信する
   * @param {string} errorMessage - エラーメッセージ
   */
  postError: function (errorMessage) {
    try {
      var channelId = Config.get(Config.SLACK_CHANNEL_ID);
      var blocks = [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: ":warning: アポ取得通知処理エラー",
            emoji: true,
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "```" + errorMessage + "```",
          },
        },
      ];

      var payload = {
        channel: channelId,
        text: "アポ取得通知処理エラー: " + errorMessage,
        blocks: blocks,
      };
      this.apiCall("chat.postMessage", payload);
    } catch (e) {
      Logger.log("エラー通知の送信にも失敗: " + e.message);
    }
  },

  /**
   * テキストを指定文字数で分割する（Slack Block Kit の文字数制限対策）
   * @param {string} text - 分割対象テキスト
   * @param {number} maxLength - 1チャンクの最大文字数
   * @return {Array<string>} 分割されたテキスト配列
   */
  splitText: function (text, maxLength) {
    if (!text || text.length <= maxLength) {
      return [text || ""];
    }

    var chunks = [];
    var remaining = text;

    while (remaining.length > 0) {
      if (remaining.length <= maxLength) {
        chunks.push(remaining);
        break;
      }

      // 改行位置で区切りを探す
      var cutPoint = remaining.lastIndexOf("\n", maxLength);
      if (cutPoint <= 0) {
        cutPoint = maxLength;
      }

      chunks.push(remaining.substring(0, cutPoint));
      remaining = remaining.substring(cutPoint).replace(/^\n/, "");
    }

    return chunks;
  },
};
