# dsh-daily-eds-tool

DSH Host 插件：每次 DSH 启动时扫描所有标题以 `[EDS]` 开头的活动 Schedule 任务，把它们的计划时间统一改成 2099 年 1 月 1 日 00:00:00，并在当天还没有运行过时立即补跑一次。

`EDS` 是 `Every Day Start` 的缩写，表示需要在每天首次启动时自动执行的任务。

## 行为

- 启动时调用 `ctx.schedule.catalog()` 读取全部任务，只处理 `title` 以 `[EDS]` 开头且 `status` 为 `active` 的任务。
- 任务当前时间规则不是 `DTSTART;TZID=<timeZone>:20990101T000000` + `RRULE:FREQ=YEARLY` 时，用 `ctx.schedule.edit` 改成该规则。
- 若任务的 `lastDelivery.deliveredAt` 按 `timeZone` 换算后不是今天，则调用 `ctx.schedule.run` 立即执行一次；今天已经运行过就跳过。
- 单个任务处理失败只记录日志，不影响其它任务。
- 不需要额外标记文件，判断是否跑过直接读 Schedule 自己保存的投递回执。

## 配置

在 bundle 的 `cordis.patch.yml` 里设置插件行配置：

```yaml
config:
  titlePrefix: '[EDS]'
  timeZone: Asia/Shanghai
```

- `titlePrefix`：任务标题前缀，默认 `[EDS]`。
- `timeZone`：判定「今天」以及 2099 年锚点使用的 IANA 时区，默认 `Asia/Shanghai`。

## 安装

把仓库放到本地目录，例如 `D:\00FOL\dsh-daily-eds-tool`，然后在 DSH 的 desktop profile 用 plugin_manager 按 link 安装：

```text
install_bundle target=link:D:/00FOL/dsh-daily-eds-tool
```

也可以把仓库直接克隆到任意目录后用绝对路径或 `link:` 安装。

## 使用约定

- 需要每日首次启动自动执行的 Schedule 任务，把标题改成 `[EDS] ` 开头即可，例如 `[EDS] 检查 DSH 插件更新`。
- 任务保持 `active` 状态才会被处理；暂停或已结束的任务不会改动也不会补跑。
- 该插件只负责调整 Schedule 任务，不创建新任务。

## 测试

```console
npm test
```
