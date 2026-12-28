# 反向传播讲解

Motion Canvas 3.17.2 场景树、信号、时间轴与 MathJax 公式；桌面横屏及手机竖屏独立布局。固定普通话音轨随同动画发布，无需设备预装中文语音，也不需要运行时调用在线语音服务。

脚本与动画使用相同的十段时间轴，音频生成及校验在 GitHub Actions 中运行。源码中不包含模型权重、真实账号或云端凭据。

## 本地开发

```bash
npm ci
npm run check
npm test
npm run dev
```

本地如需旁白，将已发布的 `../core/motion-sample/audio/narration.mp3` 复制至 `public/audio/`。完整构建流程见 `.github/workflows/narrated-classroom.yml`。模型来源见 `public/audio/README.md`。

切换、暂停、拖动与倍速由浏览器媒体元素和动画时间轴同步。第三方许可证见 THIRD_PARTY_NOTICES.md。
