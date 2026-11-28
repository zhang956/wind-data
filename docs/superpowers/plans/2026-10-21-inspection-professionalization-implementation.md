# 巡检证据链实施计划

**Goal:** 实施已确认的专业化方案A。
**Architecture:** model.ts负责有限补拍；records.ts负责复核与导出；ReviewPanel.tsx负责人工操作。现有场景复用。
**Tech Stack:** React / TypeScript / Three.js / Node test / jsdom。

## 约束
不提交、不改业务数据库、不接入真实飞控或AI；参数和结果标明模拟。当前目录没有可用Git元数据，原地增量修改。

## 执行（executing-plans，当前会话）
- [x] 在tests/simulation.test.ts增加曝光补拍、重试上限、独立复核和25台导出测试；npm run test:simulation验证失败。
- [x] model.ts增加qualityReason、attempt、replacesId、missingWindows；每窗口最多3次，失败后保留原因。records.ts实现reviewCapture和exportSimulation。
- [x] tests/simulation-ui.test.mjs覆盖复核保存、导出下载和重播确认；npm run test:simulation-ui验证失败。
- [x] ReviewPanel.tsx提供受控复核表单，Simulation.tsx接入导出和重播确认；InspectionPanels.tsx显示拒收/未完成与新增来源。
- [x] 运行npm run test:simulation、npm run test:simulation-ui、npm run test:ui、npm test及npm run build。
- [x] 核验18775进程与HTTP静态资源，尝试浏览器验收；更新README及验证记录。

验收：拒收不计覆盖；补拍关联；3次失败终止窗口；8秒自动播放不代替人工判断；导出25台且未采集不写正常；重播清空复核；已有流程回归通过。
