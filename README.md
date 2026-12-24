*English* | [简体中文](README_zhcn.md) | [繁体中文](README_zhtw.md)

# Daily EDS task scheduler

A DSH Host plugin that scans active Schedule tasks whose title starts with `[EDS]` on every DSH start, moves their schedule to 2099-01-01 00:00:00, and runs each task once if it has not run yet today. `EDS` stands for `Every Day Start`.

## What it does

- Calls `ctx.schedule.catalog()` on startup and only handles active tasks whose `title` starts with `[EDS]`.
- Rewrites other timing through `ctx.schedule.edit` to `DTSTART;TZID=<timeZone>:20990101T000000` plus `RRULE:FREQ=YEARLY`.
- Converts `lastDelivery.deliveredAt` to the configured time zone. If the task has not run today, calls `ctx.schedule.run` to run it once now; tasks that already ran today are skipped.
- Paused and ended tasks are left untouched.
- A failure on one task is logged and does not block other tasks; the first sync runs a few seconds after startup and retries automatically when a task fails or throws, writing the last failure to `~/.dsh/logs/eds-cron-tool.log`.
- No extra marker file is needed; whether a task ran today is read from the Schedule delivery receipt.

## Requirements

- DSH 0.3.0-rc.4 or newer in the 0.3.x line.
- A Schedule task whose title starts with `[EDS]`, for example `[EDS] 检查 DSH 插件更新`.

## Usage

Install the bundle from **Plugins** and enable it. On the next DSH start, every active Schedule task whose title starts with `[EDS]` is moved to 2099-01-01 00:00 and run once if it has not run yet that day.

## Configuration

In the bundle's `cordis.patch.yml`, set the plugin row config:

```yaml
config:
  titlePrefix: '[EDS]'
  timeZone: Asia/Shanghai
```

- `titlePrefix`: task title prefix to match. Defaults to `[EDS]`.
- `timeZone`: IANA time zone used to decide "today" and the 2099-01-01 00:00 anchor. Defaults to `Asia/Shanghai`.

## Install from source

Place the repository in a local directory, for example `D:\00FOL\dsh-daily-eds-tool`, then install it as a link in the DSH desktop profile with plugin_manager:

```text
install_bundle target=link:D:/00FOL/dsh-daily-eds-tool
```

You can also clone the repository to any directory and install it by absolute path or `link:` spec.

## Development

Run the unit tests with:

```console
npm test
```
