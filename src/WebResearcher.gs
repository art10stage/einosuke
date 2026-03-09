/**
 * Web調査モジュール
 * Google Custom Search API を使って企業情報を検索する
 */

var WebResearcher = {
  /**
   * Google Custom Search API で企業情報を検索する
   * @param {string} companyName - 検索する企業名
   * @return {Array} 検索結果の配列 [{ title, link, snippet }]
   */
  searchCompany: function (companyName) {
    var apiKey = Config.get(Config.GOOGLE_CUSTOM_SEARCH_API_KEY);
    var engineId = Config.get(Config.GOOGLE_CUSTOM_SEARCH_ENGINE_ID);
    var count = Config.SEARCH_RESULTS_COUNT;

    var queries = [
      companyName + " 企業情報 会社概要",
      companyName + " ニュース 最新",
      companyName + " 新卒採用 求人",
    ];

    var allResults = [];

    for (var q = 0; q < queries.length; q++) {
      var url =
        "https://www.googleapis.com/customsearch/v1" +
        "?key=" +
        encodeURIComponent(apiKey) +
        "&cx=" +
        encodeURIComponent(engineId) +
        "&q=" +
        encodeURIComponent(queries[q]) +
        "&num=" +
        count +
        "&lr=lang_ja";

      try {
        var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
        var statusCode = response.getResponseCode();

        if (statusCode !== 200) {
          Logger.log(
            "Google Search API Error (" +
              statusCode +
              "): " +
              response.getContentText()
          );
          continue;
        }

        var data = JSON.parse(response.getContentText());

        if (data.items) {
          for (var i = 0; i < data.items.length; i++) {
            var item = data.items[i];
            allResults.push({
              title: item.title || "",
              link: item.link || "",
              snippet: item.snippet || "",
            });
          }
        }
      } catch (e) {
        Logger.log("検索エラー (query: " + queries[q] + "): " + e.message);
      }
    }

    // 重複URLを除去
    var seen = {};
    var uniqueResults = [];
    for (var j = 0; j < allResults.length; j++) {
      if (!seen[allResults[j].link]) {
        seen[allResults[j].link] = true;
        uniqueResults.push(allResults[j]);
      }
    }

    Logger.log("検索結果: " + uniqueResults.length + "件取得");
    return uniqueResults;
  },
};
