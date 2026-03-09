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
   * フォーム生データを整形してチャンネルに投稿する
   * @param {Object} formData - フォームの回答データ
   * @return {string} メッセージのタイムスタンプ (ts) - スレッド返信用
   */
  postRawFormData: function (formData) {
    var channelId = Config.get(Config.SLACK_CHANNEL_ID);

    // 表示順序を定義
    var fieldGroups = [
      ["アポインターID"],
      ["企業名", "アポ取得日", "商談日"],
      ["担当者名", "メールアドレス", "電話番号", "部署", "役職"],
      ["決裁権有無", "採用予定人数", "対象卒年"],
      ["他社利用状況", "課題感", "ヒアリング内容"],
    ];

    var lines = [":memo: *アポ取得報告*\n"];
    var usedKeys = {};

    for (var g = 0; g < fieldGroups.length; g++) {
      var group = fieldGroups[g];
      for (var f = 0; f < group.length; f++) {
        var key = group[f];
        var value = formData[key] || "（未入力）";
        lines.push("*" + key + ":* " + value);
        usedKeys[key] = true;
      }
      lines.push(""); // グループ間に空行
    }

    // 定義外の項目があれば末尾に追加
    var keys = Object.keys(formData);
    for (var i = 0; i < keys.length; i++) {
      if (!usedKeys[keys[i]]) {
        lines.push("*" + keys[i] + ":* " + formData[keys[i]]);
      }
    }

    var payload = {
      channel: channelId,
      text: lines.join("\n"),
      unfurl_links: false,
    };

    var result = this.apiCall("chat.postMessage", payload);
    Logger.log("フォーム生データ投稿成功 - ts: " + result.ts);
    return result.ts;
  },

  /**
   * チャンネルまたはスレッドにアポ取得概要を投稿する
   * @param {Object} enrichedData - Claude で濃くした情報
   * @param {string} [threadTs] - スレッド返信にする場合の親メッセージts
   * @return {string} メッセージのタイムスタンプ (ts)
   */
  postAppointmentSummary: function (enrichedData, threadTs) {
    var channelId = Config.get(Config.SLACK_CHANNEL_ID);

    var text =
      ":handshake: *AI分析概要*\n\n" + enrichedData.summary;

    var payload = {
      channel: channelId,
      text: text,
      unfurl_links: false,
    };

    if (threadTs) {
      payload.thread_ts = threadTs;
    }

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
