# 课时流转统一契约

本文件定义小程序、Flutter、backend 共享的课时流转口径。当前仓库仅包含 Taro 小程序实现，因此这里作为三端对齐的事实依据。

## 班级模型

- `totalHours`: 总课时包。
- `historicalUsedHours`: 仅用于班级初始化时录入的历史消耗课时。
- `usedHours`: 当前累计已消耗课时。
- `remainingHours`: 当前剩余课时。
- `startTime` + `recurringRule`: 固定排课规则。
- `status = paused`: 暂停只影响未来日程展示和提醒入口，不删除、不取消未来课次，也不改变历史课次与课时消耗。

## 课次模型

- `status`: 兼容旧接口的组合状态。
- `attendanceStatus`: `pending | checked_in | missed_needs_makeup_checkin`。
- `changeStatus`: `normal | leave | rescheduled | cancelled | postponed`。
- `sourceType`: `generated | manual_makeup`。
- `originLessonId`: 请假补课、调课替代或顺延补课时关联原课次。
- `changeBatchId`: 固定排课规则重排时的批次号。

前端展示必须优先读取 `attendanceStatus` 和 `changeStatus`；仅在后端尚未返回新字段时，允许根据旧 `status` 做兼容推导。

## 首页与课表

- 首页仅展示两组数据：
  - `todayLessons`: 今日仍需正常上课/正常打卡的课次。
  - `needsBackfillLessons`: 已经过了上课时间但尚未打卡，需要补打卡的课次。
- 课表页展示未来 3 天课程，包含今天、明天、后天，不展示已请假/已取消/已顺延/已完成课程。
- 暂停班级不进入首页今日课程、未来 3 天、课表日期点、课表列表和提醒订阅入口；恢复后按原课次数据重新显示。
- 今日课程需要区分展示态：
  - 今日未结束课程：正常高亮。
  - 今日已结束但尚未打卡课程：置灰展示，可继续进入详情处理。
  - 明后天课程：按正常待上课态展示。

建议 backend 提供：

- `GET /api/lessons/home`
  - 返回 `{ todayLessons, needsBackfillLessons }`
- `GET /api/lessons/upcoming?days=3`
  - 返回未来若干天待上课课次；前端课表页组合今日课程与后续 2 天课程，形成“未来 3 天（含今天）”

## 状态流转

- 正常打卡：课次变为 `checked_in`，班级 `usedHours +1`，`remainingHours -1`
- 补打卡：与正常打卡扣时规则一致
- 请假：原课次 `changeStatus = leave`，不扣时，同时生成 1 条 `manual_makeup` 补课课次
- 调课：只处理单次课，不修改固定排课规则
- 顺延：原课次 `changeStatus = postponed`，不扣时，backend 按班级 `recurringRule` 在同班级最后一个未取消课次之后自动追加 1 条 `manual_makeup` 补课课次；该补课可超过班级原 `endTime`
- 固定排课规则变更：保留历史课次，仅重排剩余未来课次

建议 backend 提供：

- `POST /api/lessons/{lessonId}/postpone`
  - 请求 `{ reason?: string | null, description?: string | null }`
  - 返回 `LessonChangeRecord`，其中 `type = postpone`，并包含原时间、新时间、`makeupLessonId` 或 `newLessonId`
  - 仅允许未打卡、未请假、未调课、未取消、未顺延课次操作

## 页面职责

- 编辑班级：只负责固定排课规则和基础信息维护
- 课次变更页：只处理单次课请假/调课/顺延
- 班级详情页：展示下次课、待补打卡、变更记录、剩余课时

## Flutter / Backend 待同步

- Flutter 使用与小程序完全相同的字段和状态文案
- Backend 提供新的 `attendanceStatus` / `changeStatus` 字段，并逐步淘汰仅靠 `status` 推导的模式
- Backend 在固定排课规则变更后返回新的课次列表和重排批次号，前端据此全量刷新
