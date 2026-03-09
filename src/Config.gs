/**
 * 設定ファイル
 * Script Properties に設定する値のキー定義と取得ヘルパー
 *
 * 必要なScript Properties:
 * - SLACK_BOT_TOKEN: Slack Bot User OAuth Token (xoxb-...)
 * - SLACK_CHANNEL_ID: 通知先のSlackチャンネルID
 * - CLAUDE_API_KEY: Anthropic Claude API キー
 * - GOOGLE_CUSTOM_SEARCH_API_KEY: Google Custom Search API キー
 * - GOOGLE_CUSTOM_SEARCH_ENGINE_ID: カスタム検索エンジンID (cx)
 */

var Config = {
  get: function (key) {
    var value = PropertiesService.getScriptProperties().getProperty(key);
    if (!value) {
      throw new Error("Script Property '" + key + "' が設定されていません。");
    }
    return value;
  },

  getOptional: function (key, defaultValue) {
    var value = PropertiesService.getScriptProperties().getProperty(key);
    return value || defaultValue || "";
  },

  SLACK_BOT_TOKEN: "SLACK_BOT_TOKEN",
  SLACK_CHANNEL_ID: "SLACK_CHANNEL_ID",
  CLAUDE_API_KEY: "CLAUDE_API_KEY",
  GOOGLE_CUSTOM_SEARCH_API_KEY: "GOOGLE_CUSTOM_SEARCH_API_KEY",
  GOOGLE_CUSTOM_SEARCH_ENGINE_ID: "GOOGLE_CUSTOM_SEARCH_ENGINE_ID",

  // Claude API設定
  CLAUDE_MODEL: "claude-sonnet-4-20250514",
  CLAUDE_MAX_TOKENS: 4096,

  // Google検索結果の最大取得数
  SEARCH_RESULTS_COUNT: 5,
};
