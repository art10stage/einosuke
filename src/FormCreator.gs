/**
 * Googleフォーム自動作成モジュール
 * GASエディタから createAppointmentForm() を実行してフォームを作成する
 */

/**
 * アポ取得報告用のGoogleフォームを作成する
 * GASエディタから直接実行する
 */
function createAppointmentForm() {
  var form = FormApp.create("アポ取得報告フォーム");
  form.setDescription(
    "アポ取得情報を入力してください。送信後、自動的にSlackに通知されます。"
  );
  form.setConfirmationMessage("アポ取得報告を送信しました。");

  // --- アポインター情報 ---
  form.addTextItem().setTitle("アポインターID").setRequired(true);

  // --- 企業・商談情報 ---
  form.addTextItem().setTitle("企業名").setRequired(true);

  form.addDateItem().setTitle("アポ取得日").setRequired(true);

  form.addDateItem().setTitle("商談日").setRequired(true);

  // --- 担当者情報 ---
  form
    .addTextItem()
    .setTitle("担当者名")
    .setRequired(true);

  form
    .addTextItem()
    .setTitle("メールアドレス")
    .setRequired(true)
    .setValidation(
      FormApp.createTextValidation()
        .setHelpText("有効なメールアドレスを入力してください")
        .requireTextIsEmail()
        .build()
    );

  form.addTextItem().setTitle("電話番号").setRequired(true);

  form.addTextItem().setTitle("部署");

  form.addTextItem().setTitle("役職");

  // --- 採用関連情報 ---
  form
    .addMultipleChoiceItem()
    .setTitle("決裁権有無")
    .setChoiceValues(["あり", "なし", "不明"])
    .setRequired(true);

  form
    .addTextItem()
    .setTitle("採用予定人数")
    .setHelpText("例: 5名");

  form
    .addTextItem()
    .setTitle("対象卒年")
    .setHelpText(
      "27年卒→27、28年卒→28、両方→27,28の様な書き方でお願いします。"
    )
    .setRequired(true);

  form
    .addParagraphTextItem()
    .setTitle("他社利用状況")
    .setHelpText("利用中の採用媒体・サービスがあれば記載してください");

  form
    .addParagraphTextItem()
    .setTitle("課題感")
    .setHelpText("採用に関する課題や悩みがあれば記載してください");

  form
    .addParagraphTextItem()
    .setTitle("ヒアリング内容")
    .setHelpText("商談に向けてヒアリングした内容を記載してください");

  // 作成結果をログ出力
  Logger.log("フォーム作成完了");
  Logger.log("フォームURL（回答用）: " + form.getPublishedUrl());
  Logger.log("フォームURL（編集用）: " + form.getEditUrl());
  Logger.log(
    "次のステップ: フォームのスクリプトエディタでトリガーを設定してください"
  );

  return form;
}
