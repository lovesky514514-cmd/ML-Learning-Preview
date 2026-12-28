# 反向传播讲解样片

用 Motion Canvas 3.17.2 的场景树、信号、时间轴与 MathJax 排版实现的原创中文动画。1 分 58 秒，桌面横屏与手机竖屏分别编排计算图，支持进度拖动、播放、暂停、倍速、重播与全屏。旁白由浏览器中文语音提供，无语音时仍可阅读同步字幕。

## 本地运行

```bash
npm ci
npm run dev
npm run check
npm test
npm run build
```

部署产物在 `dist/`；平台的公开静态副本在 `core/motion-sample/`。原有实验保持不变。

## 文件

- `src/model.ts`：样本、ReLU、半平方损失与梯度。
- `src/lesson.tsx`：桌面横屏动画。
- `src/portrait.tsx`：手机竖屏动画。
- `src/main.ts`：播放器与浏览器旁白。
- `tests/model.test.mjs`：解析梯度、数值差分与同步更新测试。

动作设计参考 Motion Canvas 官方示例、ManimML 和 StatQuest 的直观讲解方法。脚本、计算图、配色和场景独立设计，不复制视频或项目的教学素材。依赖许可证见 THIRD_PARTY_NOTICES.md。
