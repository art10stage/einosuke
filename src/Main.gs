/**
 * メインエントリーポイント
 * Googleフォームの送信トリガーから呼び出される
 *
 * セットアップ手順:
 * 1. このスクリプトをGoogleフォームにバインドする
 * 2. onFormSubmit をフォーム送信トリガーとして設定する
 * 3. Script Properties に必要な値を設定する（Config.gs 参照）
 */

/**
 * フォーム送信時のトリガー関数
 * @param {Object} e - フォーム送信イベントオブジェクト
 */
function onFormSubmit(e) {
  try {
    // フォームの回答データを取得
    var formData = extractFormData(e);
    Logger.log("フォームデータ取得完了: " + JSON.stringify(formData));

    // 企業名を取得（フォームの項目名に「企業名」「会社名」が含まれるものを探す）
    var companyName = findCompanyName(formData);
    if (!companyName) {
      companyName = "不明企業";
      Logger.log("企業名が特定できませんでした");
    }

    // Step 1: Claude API で情報を濃くする
    Logger.log("Step 1: 情報のエンリッチ開始");
    var enrichedData = ClaudeApi.enrichAppointmentData(formData);

    // Step 2: Slackに概要を投稿
    Logger.log("Step 2: Slack投稿開始");
    var messageTs = SlackNotifier.postAppointmentSummary(enrichedData, formData, companyName);

    // Step 3: Web検索で企業情報を調査
    Logger.log("Step 3: Web調査開始 - " + companyName);
    var searchResults = WebResearcher.searchCompany(companyName);

    // Step 4: Claude API で調査レポートを生成
    Logger.log("Step 4: 調査レポート生成開始");
    var reportContent = ClaudeApi.generateCompanyReport(
      companyName,
      searchResults,
      formData
    );

    // Step 5: Googleドキュメントにレポートを作成
    Logger.log("Step 5: Googleドキュメント作成開始");
    var docUrl = DocCreator.createReport(companyName, reportContent, formData);

    // Step 6: Slackスレッドにレポートとドキュメントリンクを投稿
    Logger.log("Step 6: Slackスレッド返信投稿開始");
    var reportSummary = createThreadSummary(reportContent);
    SlackNotifier.postCompanyReportThread(messageTs, reportSummary, docUrl);

    Logger.log("全処理完了");
  } catch (error) {
    Logger.log("エラー発生: " + error.message + "\n" + error.stack);
    SlackNotifier.postError(error.message);
  }
}

/**
 * フォームイベントからデータを抽出する
 * @param {Object} e - フォーム送信イベント
 * @return {Object} キー・バリュー形式のフォームデータ
 */
function extractFormData(e) {
  var formData = {};

  if (e && e.namedValues) {
    // namedValues 形式 (スプレッドシート連携時)
    var keys = Object.keys(e.namedValues);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var values = e.namedValues[key];
      if (key === "タイムスタンプ" || key === "Timestamp") continue;
      formData[key] = Array.isArray(values) ? values.join(", ") : values;
    }
  } else if (e && e.response) {
    // FormResponse 形式 (フォーム直接トリガー時)
    var itemResponses = e.response.getItemResponses();
    for (var j = 0; j < itemResponses.length; j++) {
      var item = itemResponses[j];
      formData[item.getItem().getTitle()] = item.getResponse();
    }
  } else {
    throw new Error("フォームデータを取得できませんでした");
  }

  return formData;
}

/**
 * フォームデータから企業名を探す
 * @param {Object} formData - フォームデータ
 * @return {string|null} 企業名
 */
function findCompanyName(formData) {
  var companyKeywords = [
    "企業名",
    "会社名",
    "社名",
    "クライアント名",
    "アポ先企業",
    "アポ先",
    "Company",
  ];

  var keys = Object.keys(formData);
  for (var i = 0; i < keys.length; i++) {
    for (var j = 0; j < companyKeywords.length; j++) {
      if (keys[i].indexOf(companyKeywords[j]) !== -1) {
        return formData[keys[i]];
      }
    }
  }

  return null;
}

/**
 * レポート本文からスレッド用の要約を作成する
 * 全文が長い場合は先頭部分のみ表示する
 * @param {string} reportContent - レポート全文
 * @return {string} 要約テキスト
 */
function createThreadSummary(reportContent) {
  var maxLength = 2000;
  if (reportContent.length <= maxLength) {
    return reportContent;
  }
  return reportContent.substring(0, maxLength) + "\n\n(...続きはGoogleドキュメントをご確認ください)";
}

/**
 * 手動テスト用関数
 * GASエディタから直接実行して動作確認できる
 */
function testRun() {
  var testEvent = {
    namedValues: {
      企業名: ["株式会社テスト"],
      担当者名: ["山田太郎"],
      電話番号: ["03-1234-5678"],
      アポ日時: ["2026-03-15 14:00"],
      備考: ["Webサイトのリニューアルに興味あり"],
    },
  };

  onFormSubmit(testEvent);
}
