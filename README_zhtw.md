[English](README.md) | [简体中文](README_zhcn.md) | *繁体中文*

# 每日 EDS 任務排程

一個 DSH Host 外掛，每次 DSH 啟動時掃描所有標題以 `[EDS]` 開頭的活動 Schedule 任務，把它們的排程時間統一改成 2099 年 1 月 1 日 00:00:00，並在當天還沒有執行過時立即補跑一次。`EDS` 是 `Every Day Start` 的縮寫。

## 功能

- 啟動時呼叫 `ctx.schedule.catalog()` 讀取全部任務，只處理 `title` 以 `[EDS]` 開頭且 `status` 為 `active` 的任務。
- 任務目前時間規則不是 `DTSTART;TZID=<timeZone>:20990101T000000` 加 `RRULE:FREQ=YEARLY` 時，用 `ctx.schedule.edit` 改成該規則。
- 若任務的 `lastDelivery.deliveredAt` 按 `timeZone` 換算後不是今天，則呼叫 `ctx.schedule.run` 立即執行一次；今天已經執行過就跳過。
- 暫停或已結束的任務不會更動也不會補跑。
- 單一任務處理失敗只記錄日誌，不影響其他任務；啟動後首次同步會延遲幾秒，有任務失敗或異常時自動重試，重試仍失敗會寫入 `~/.dsh/logs/eds-cron-tool.log`。
- 不需要額外標記檔案，判斷是否執行過直接讀 Schedule 自己儲存的投遞回執。

## 前置條件

- DSH 0.3.0-rc.4 或 0.3.x 更新版本。
- 一個標題以 `[EDS]` 開頭的 Schedule 任務，例如 `[EDS] 檢查 DSH 外掛更新`。

## 用法

在**外掛**頁面安裝本 bundle 並啟用。下次 DSH 啟動時，所有標題以 `[EDS]` 開頭的活動 Schedule 任務會被改到 2099 年 1 月 1 日 00:00，當天還沒執行過的會補跑一次。

## 設定

在 bundle 的 `cordis.patch.yml` 裡設定外掛列設定：

```yaml
config:
  titlePrefix: '[EDS]'
  timeZone: Asia/Shanghai
```

- `titlePrefix`：任務標題前綴，預設 `[EDS]`。
- `timeZone`：判定「今天」以及 2099 年錨點使用的 IANA 時區，預設 `Asia/Shanghai`。

## 從原始碼安裝

把倉庫放到本機目錄，例如 `D:\00FOL\dsh-daily-eds-tool`，然後在 DSH 的 desktop profile 用 plugin_manager 以 link 方式安裝：

```text
install_bundle target=link:D:/00FOL/dsh-daily-eds-tool
```

也可以把倉庫直接克隆到任意目錄後用絕對路徑或 `link:` 安裝。

## 開發

執行單元測試：

```console
npm test
```
