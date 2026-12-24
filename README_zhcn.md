[English](README.md) | *简体中文* | [繁体中文](README_zhtw.md)

# 每日 EDS 任务调度

一个 DSH Host 插件，每次 DSH 启动时扫描所有标题以 `[EDS]` 开头的活动 Schedule 任务，把它们的计划时间统一改成 2099 年 1 月 1 日 00:00:00，并在当天还没有运行过时立即补跑一次。`EDS` 是 `Every Day Start` 的缩写。

## 功能

- 启动时调用 `ctx.schedule.catalog()` 读取全部任务，只处理 `title` 以 `[EDS]` 开头且 `status` 为 `active` 的任务。
- 任务当前时间规则不是 `DTSTART;TZID=<timeZone>:20990101T000000` 加 `RRULE:FREQ=YEARLY` 时，用 `ctx.schedule.edit` 改成该规则。
- 若任务的 `lastDelivery.deliveredAt` 按 `timeZone` 换算后不是今天，则调用 `ctx.schedule.run` 立即执行一次；今天已经运行过就跳过。
- 暂停或已结束的任务不会改动也不会补跑。
- 单个任务处理失败只记录日志，不影响其它任务；启动后首次同步会延迟几秒，有任务失败或异常时自动重试，重试仍失败会写入 `~/.dsh/logs/eds-cron-tool.log`。
- 不需要额外标记文件，判断是否跑过直接读 Schedule 自己保存的投递回执。

## 前置条件

- DSH 0.3.0-rc.4 或 0.3.x 更新版本。
- 一个标题以 `[EDS]` 开头的 Schedule 任务，例如 `[EDS] 检查 DSH 插件更新`。

## 用法

在**插件**页面安装本 bundle 并启用。下次 DSH 启动时，所有标题以 `[EDS]` 开头的活动 Schedule 任务会被改到 2099 年 1 月 1 日 00:00，当天还没运行过的会补跑一次。

## 配置

在 bundle 的 `cordis.patch.yml` 里设置插件行配置：

```yaml
config:
  titlePrefix: '[EDS]'
  timeZone: Asia/Shanghai
```

- `titlePrefix`：任务标题前缀，默认 `[EDS]`。
- `timeZone`：判定「今天」以及 2099 年锚点使用的 IANA 时区，默认 `Asia/Shanghai`。

## 从源码安装

把仓库放到本地目录，例如 `D:\00FOL\dsh-daily-eds-tool`，然后在 DSH 的 desktop profile 用 plugin_manager 按 link 安装：

```text
install_bundle target=link:D:/00FOL/dsh-daily-eds-tool
```

也可以把仓库直接克隆到任意目录后用绝对路径或 `link:` 安装。

## 开发

运行单元测试：

```console
npm test
```
