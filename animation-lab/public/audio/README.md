# 普通话旁白

音轨根据 src/model.ts 内的十段教学脚本生成，使用 sherpa-onnx 转换版 [MeloTTS 中文模型](https://huggingface.co/myshell-ai/MeloTTS-Chinese)（MIT），模型不部署至浏览器。构建脚本仅在 CI 中运行。MP3 总长 118 秒，每段与原动画时间点对齐。
