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

    // Step 1: フォーム生データをSlackに投稿
    Logger.log("Step 1: フォーム生データをSlack投稿");
    var rawMessageTs = SlackNotifier.postRawFormData(formData);

    // Step 2: Claude API で情報を濃くする
    Logger.log("Step 2: 情報のエンリッチ開始");
    var enrichedData = ClaudeApi.enrichAppointmentData(formData);

    // Step 3: Slackスレッドにエンリッチ概要を投稿
    Logger.log("Step 3: エンリッチ概要をSlackスレッドに投稿");
    SlackNotifier.postAppointmentSummary(enrichedData, rawMessageTs);

    // Step 4: Web検索で企業情報を調査
    Logger.log("Step 4: Web調査開始 - " + companyName);
    var searchResults = WebResearcher.searchCompany(companyName);

    // Step 5: Claude API で調査レポートを生成
    Logger.log("Step 5: 調査レポート生成開始");
    var reportContent = ClaudeApi.generateCompanyReport(
      companyName,
      searchResults,
      formData
    );

    // Step 6: Googleドキュメントにレポートを作成
    Logger.log("Step 6: Googleドキュメント作成開始");
    var docUrl = DocCreator.createReport(companyName, reportContent, formData);

    // Step 7: Slackスレッドにレポートとドキュメントリンクを投稿
    Logger.log("Step 7: Slackスレッド返信投稿開始");
    var reportSummary = createThreadSummary(reportContent);
    SlackNotifier.postCompanyReportThread(rawMessageTs, reportSummary, docUrl);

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
      アポインターID: ["AP-001"],
      企業名: ["株式会社テスト"],
      アポ取得日: ["2026-03-09"],
      商談日: ["2026-03-15"],
      担当者名: ["山田太郎"],
      メールアドレス: ["yamada@test-corp.co.jp"],
      電話番号: ["03-1234-5678"],
      部署: ["人事部"],
      役職: ["採用担当マネージャー"],
      決裁権有無: ["あり"],
      採用予定人数: ["5名"],
      対象卒年: ["27,28"],
      他社利用状況: ["マイナビ、リクナビを利用中"],
      課題感: ["母集団形成に苦戦しており、理系学生の応募が少ない"],
      ヒアリング内容: [
        "来期の採用計画を策定中。特に理系エンジニア職の採用を強化したい意向。現状の採用チャネルでは目標充足率が60%程度にとどまっている。",
      ],
    },
  };

  onFormSubmit(testEvent);
}
