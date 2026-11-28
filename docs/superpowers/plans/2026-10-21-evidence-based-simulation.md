# 旋转叶片同步采集仿真实施计划

**Goal:** 按已讨论的“悬停等待叶片经过、采集分析后切镜”方案完善页面，提供公开资料依据。
**Architecture:** TypeScript状态机统一旋转角、触发时刻、质量补拍和分析；Three.js按同一时间渲染现场与采集帧；React展示覆盖进度、疑似异常及资料。
**Tech Stack:** 沿用React / TypeScript / Three.js / Vite，业务API不变。

## 公开依据
- [LiDAR辅助运行风机巡检研究，2023](https://arxiv.org/abs/2306.14637)：定位叶轮，在叶片经过时触发相机。这里只模拟机制，不声称已实现LiDAR或飞控。
- [DJI风机巡检案例，2021](https://enterprise-insights.dji.com/user-stories/wind-turbine-inspection-ids)：停机叶片多表面采集、塔筒及机舱多角度观察。页面仅做四向观察示意，不声称全表面覆盖。
- [Measurement旋转叶片模糊研究，2023](https://www.research.ed.ac.uk/en/publications/a-motion-blurred-restoration-method-for-surface-damage-detection-/)：运动模糊影响表面识别。仿真增加模糊帧剔除/补拍，不宣称实现论文去模糊算法。

## 设计与边界
25台逐台执行：飞行、悬停定位、叶根/叶中/叶尖各A/B/C采集、塔筒四向、机舱四向、分析、疑似异常帧查看。F03首个叶根帧模拟模糊，下一周补拍；B叶片中段模拟裂纹。F08塔筒与F17机舱另设两处异常。事件必须关联已接受的帧，分析前不告警。异常查看冻结采集帧，现场叶轮继续旋转，无人机不追赶旋转叶片。17个观测窗口不代表全表面检查。无真实AI推理/置信度/故障定级；10rpm、时长、距离与路径均是演示参数。

## 执行清单
- [x] tests/simulation.test.ts：先覆盖触发时刻、九叶片窗口、补拍、分析前无告警、暂停倍速重播、手动查看不记完成、25台完整采集；确认旧实现失败。
- [x] model.ts：Capture/ScanStage、统一rotorAngle、按边界推进状态、事件关联帧、手动恢复采集。
- [x] scene.ts：旋转同步、定点悬停与外围观察、检测框/射线；按采集时刻重渲染离屏帧；释放GPU资源。
- [x] Simulation.tsx / simulation.css：阶段、窗口矩阵、质量提示、帧展示及资料说明；保留其他业务页。
- [x] 仿真/DOM回归、类型/构建、浏览器尝试与LAN资源验证；据实记录视觉限制并更新README。

不提交代码、不改内容.txt、不写入业务数据库。

## 本次验证

9项状态机测试、巡检界面交互测试（渲染适配器）、8项既有DOM/ASGI业务回归通过；TypeScript及Vite生产构建通过。代码复核提出的手动回看暂停文案问题已修复并添加回归。最终HTML、主包、仿真包、Three.js场景包和样式在18775端口均HTTP 200。Chromium因环境禁止setsockopt未能启动，未完成真实WebGL像素、布局与帧画面视觉验收。
