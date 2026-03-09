/**
 * Googleドキュメント作成モジュール
 * 企業調査レポートをGoogleドキュメントとして作成する
 */

var DocCreator = {
  /**
   * 企業調査レポートのGoogleドキュメントを作成する
   * @param {string} companyName - 企業名
   * @param {string} reportContent - レポート本文
   * @param {Object} formData - 元のフォームデータ
   * @return {string} 作成したドキュメントの URL
   */
  createReport: function (companyName, reportContent, formData) {
    var today = Utilities.formatDate(
      new Date(),
      "Asia/Tokyo",
      "yyyy/MM/dd"
    );
    var title = "【企業調査】" + companyName + " - " + today;

    var doc = DocumentApp.create(title);
    var body = doc.getBody();

    // タイトル
    var titleParagraph = body.getParagraphs()[0];
    titleParagraph.setText(title);
    titleParagraph.setHeading(DocumentApp.ParagraphHeading.HEADING1);

    // 作成日時
    body
      .appendParagraph("作成日時: " + today)
      .setAttributes({ FONT_SIZE: 10, FOREGROUND_COLOR: "#666666" });

    body.appendHorizontalRule();

    // フォーム入力情報セクション
    body
      .appendParagraph("フォーム入力情報")
      .setHeading(DocumentApp.ParagraphHeading.HEADING2);

    var keys = Object.keys(formData);
    for (var i = 0; i < keys.length; i++) {
      var text = keys[i] + ": " + formData[keys[i]];
      body.appendParagraph(text);
    }

    body.appendHorizontalRule();

    // 調査レポートセクション
    body
      .appendParagraph("企業調査レポート")
      .setHeading(DocumentApp.ParagraphHeading.HEADING2);

    // レポートを段落ごとに追加
    var lines = reportContent.split("\n");
    for (var j = 0; j < lines.length; j++) {
      var line = lines[j];

      // ■ で始まるセクション見出し
      if (line.indexOf("■") === 0) {
        body
          .appendParagraph(line)
          .setHeading(DocumentApp.ParagraphHeading.HEADING3);
      } else if (line.trim() !== "") {
        body.appendParagraph(line);
      }
    }

    doc.saveAndClose();

    var docUrl = doc.getUrl();
    Logger.log("ドキュメント作成完了: " + docUrl);
    return docUrl;
  },
};
