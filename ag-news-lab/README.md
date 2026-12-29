# 新闻分类训练台

一个可部署到 GitHub Pages 的机器学习实践网站。读取 [AG News 数据集](https://huggingface.co/datasets/fancyzhx/ag_news)，在浏览器里训练英文新闻四分类模型，查看独立测试集准确率、混淆矩阵、错分样本，并输入自己的新闻测试模型。

## 快速使用

打开网站，选择训练和测试样本量，点击“读取 AG News 数据”；调整轮数、学习率与正则强度，点击“开始训练”。可重复训练对比参数。浏览器需要能访问 `datasets-server.huggingface.co`。

本地运行：

```bash
python3 -m http.server 8000
```

访问 `http://localhost:8000/`。ES Modules 需要 HTTP 环境，请不要直接双击 `index.html`。

## 实验方法

- 数据：通过 Hugging Face Dataset Viewer `/rows` API 按批读取 `fancyzhx/ag_news` 的 `train` 与 `test` 分区；四类等量抽样，固定随机种子，可重复运行。网站不托管新闻原文。
- 特征：英文单词和相邻词对，经散列映射到 8192 维，用词频进行 L2 归一化。
- 模型：四类 softmax 线性分类器；随机梯度下降，每次完整遍历训练集算一轮；轻度 L2 正则。每次点击训练都重新初始化权重。
- 评估：训练准确率和独立测试准确率、混淆矩阵、部分错分样本。测试集不参与权重更新。页面中的 softmax 数值只是模型分数。

这是轻量教学实验，训练规模、特征和调参范围都偏小；结果不代表整个 AG News 基准上的模型成绩。数据集页面当前显示许可证 `unknown`，数据版权及其他使用条件请以原数据集及来源为准。仓库仅保存网页代码。

## 项目结构

| 文件 | 用途 |
| --- | --- |
| `index.html` / `style.css` | 页面结构与样式 |
| `data.js` | 官方数据接口与平衡抽样 |
| `model.js` | 特征、训练、评估 |
| `app.js` | 交互和结果展示 |

## 部署

当前放在 `ML-Learning-Preview/ag-news-lab/`，由该仓库现有的 GitHub Pages 发布，入口：

https://lovesky514514-cmd.github.io/ML-Learning-Preview/ag-news-lab/

页面是纯静态文件，无需构建步骤或 API 密钥。若迁移为独立仓库，可在 Settings → Pages 选择 `main` 和 `/(root)`。
