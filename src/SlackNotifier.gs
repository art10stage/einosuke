/**
 * Slack通知モジュール
 * Slack Bot API を使ってチャンネルへの投稿とスレッド返信を行う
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
   * チャンネルにアポ取得概要を投稿する
   * @param {Object} enrichedData - Claude で濃くした情報
   * @return {string} メッセージのタイムスタンプ (ts) - スレッド返信用
   */
  postAppointmentSummary: function (enrichedData) {
    var channelId = Config.get(Config.SLACK_CHANNEL_ID);

    var text =
      ":handshake: *新規アポ取得通知*\n\n" + enrichedData.summary;

    var payload = {
      channel: channelId,
      text: text,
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

    var text =
      ":mag: *企業調査レポート*\n\n" +
      reportSummary +
      "\n\n" +
      ":page_facing_up: *詳細レポート（Googleドキュメント）*\n" +
      docUrl;

    var payload = {
      channel: channelId,
      text: text,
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
      var payload = {
        channel: channelId,
        text:
          ":warning: *アポ取得通知処理エラー*\n```" + errorMessage + "```",
      };
      this.apiCall("chat.postMessage", payload);
    } catch (e) {
      Logger.log("エラー通知の送信にも失敗: " + e.message);
    }
  },
};
