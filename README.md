<p align="center"><img src="assets/brand-icon.png" alt="机器学习" width="96"></p>

<h1 align="center">机器学习｜互动教学平台</h1>

<p align="center">V3.6.0 Beta · 中文机器学习课程与可视化实验</p>

<p align="center">
  <a href="https://ml-learning-classroom-demo.lovesky514514.workers.dev/">统一课堂</a> ·
  <a href="https://lovesky514514-cmd.github.io/ML-Learning-Preview/?preview=1">离线访客体验</a> ·
  <a href="https://lovesky514514-cmd.github.io/ML-Learning-Preview/#lab">算法实验室</a> ·
  <a href="docs/VALIDATION_3.1.4.md">代码审查与验证记录</a>
</p>

面向大学零基础学生的交互式机器学习教学平台。将理论学习、分段练习、错题复习和科学计算实验组织为一条学习路径，无需安装额外软件即可在浏览器体验。

GitHub Pages 默认跳转到 Cloudflare Workers + D1 统一课堂，学生与教师共用同一入口，账号数据在同源服务器管理。原 GitHub Pages 本机学习记录可通过显式访客体验访问，不会跨域自动迁移。真实账号名单通过 Worker Secret 配置，不随源码发布。正式考核题库及课程原始实验包不公开。

## 课程与功能

- **学习路径**：已开放机器学习第 1–6 章，共 32 个关卡、192 道中文练习，每关 2–3 道核心题，其余保留为拓展练习。
- **互动练习**：单选、多选、计算、填空、排序和配对；题干与作答纵向分区、选项随机排列、先学后练、三级提示、草稿续答、首次作答与重答分开记录；查看答案独立计为学习行为。
- **错题本**：答错自动收录，正确订正不移除，支持手动添加、删除、错误答案回看和同知识点练习。
- **算法实验**：实时调整参数、观察模型变化，提供逐步引导、自动演示与自由探索三种模式，并提供操作后的理解检查。
- **学习档案**：本机学习进度、练习正确率、错题记录和个人数据导出。

## 章节与推导动画

- 学习地图按章节跳转，自动恢复本机上次学习章节；通过关卡可直接进入下一关。
- 实验按第 1–6 章组织，可从学习关卡直达实验，并返回对应知识点。
- 15 部原创中文讲解动画：连续绘制曲线、移动样本、计算图回传及公式推导；支持播放、暂停、重播、拖动时间轴、倍速、浏览器中文旁白和参数探索。采用 Canvas 2D / requestAnimationFrame，无额外动画依赖。
- **新版反向传播讲解**：[第 4 章反向传播](https://ml-learning-classroom-demo.lovesky514514.workers.dev/#lab/04/backprop)（Motion Canvas、MathJax、独立竖屏布局及固定普通话音轨）；参数实验保留。[动画源码](animation-lab/)
- 教学呈现参考 [StatQuest](https://www.youtube.com/@statquest) 的直观讲解方式，包括[反向传播示例](https://www.youtube.com/watch?v=IN2XmBhILt4)；脚本、示例与绘图为独立实现。
- [独立机器学习题库（私有）](https://github.com/lovesky514514-cmd/Machine-Learning-Question-Bank) 保存题库及中文个人学习笔记索引。

## 原有算法实验

| 实验 | 核心计算 |
| --- | --- |
| 散点与拟合 | 最小二乘、残差与半均方代价 |
| 代价曲面 | 参数空间采样与三维损失曲面 |
| 梯度下降 | 同步偏导更新、代价轨迹与学习率诊断 |
| 多特征回归 | 多变量预测、观测点和预测平面 |
| 非线性特征升维 | 二次特征映射与分离阈值 |
| 多维数据投影 | 坐标投影、标准化、PCA 与解释方差 |

所有公开实验使用教学示例数据，计算在浏览器本地执行；三维视图需要支持 WebGL 的浏览器。

## 技术架构

| 技术 | 用途 |
| --- | --- |
| HTML / CSS | 响应式布局、双侧栏、知识卡片与交互动效 |
| JavaScript（ES2020+） | 学习路由、答题状态、错题管理及引导逻辑 |
| Canvas 2D | 散点图、预测线、残差与迭代曲线 |
| Three.js r180 / WebGL | 三维代价曲面、回归平面与升维实验 |
| JavaScript 数值计算 | 最小二乘、梯度下降、标准化、对称协方差矩阵雅可比特征分解 |
| LocalStorage | 访客学习记录、草稿与个性化设置 |
| Node.js 内置测试模块 | 科学算法、答题状态、提示题库与异常数据回归 |
| GitHub Pages | 静态公开体验部署 |
| Cloudflare Workers + D1 | 测试账号会话、权限隔离、服务器判分、学习事件和教师统计 |

## 从源码运行

```bash
git clone https://github.com/lovesky514514-cmd/ML-Learning-Preview.git
cd ML-Learning-Preview
python -m http.server 8080
```

打开 `http://localhost:8080/`。网页无需 Node 构建或额外 npm 依赖；请使用本地 HTTP 服务，避免 `file://` 下 ES 模块加载限制。

使用 Node.js 24 或更新版本运行测试：

```bash
node --test tests/*.test.*
```

## 课堂测试版

学生填写学号和姓名，教师填写编号和姓名；只有名单中的匹配身份才可登录。教师可查看学生关卡完成情况、累计提交次数、练习正确率、首次独立答对、错题与查看答案记录。访客与登录账号数据独立存储。

姓名与编号不是保密凭证，仅适用于隔离的功能测试，不能用于真实班级或正式考核。上线前需更换为学校统一身份认证或独立凭证，并为教师账号启用更强验证。不要将真实名单填入源码、提交日志或 GitHub Actions 日志。

部署需 Node.js 24+ 和 Cloudflare 授权：

```bash
npx wrangler login
npx wrangler d1 create ml-learning-demo
# 将返回的数据库 ID 填入 wrangler.toml 的 database_id
npx wrangler d1 migrations apply ml-learning-demo --remote
node cloudflare/build.mjs
npx wrangler deploy
npx wrangler secret put DEMO_ROSTER
```

最后一个命令交互输入仅用于测试的 JSON 名单格式，例如：

```json
[{"role":"student","id":"123456","name":"示例学生"},{"role":"teacher","id":"999","name":"示例教师"}]
```

Worker 使用同源 API 与 HttpOnly 会话 Cookie；数据库保存服务端判分日志，客户端只缓存未同步记录及草稿。当前 D1 测试规模限制为 100 个账号。GitHub Pages 仍仅提供访客体验。

```bash
node --test tests/classroom.test.mjs
```

课堂接口测试使用 Node SQLite 适配 D1 接口，不替代真实 Cloudflare 部署后的端到端验收。

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| `index.html` / `styles.css` | 页面入口、布局与设计系统 |
| `app.js` | 路由、课程、学习概览与数据管理 |
| `quiz.js` / `exam.js` | 练习交互与考核体验 |
| `catalog.js` / `hints.js` | 公开题库与分级提示 |
| `lab.js` / `core/lab-model.js` | 实验交互、实验模型及参数诊断 |
| `core/science.js` / `core/scene3d.js` | 数值计算与三维渲染 |
| `core/state.js` / `core/quiz-state.js` / `core/guide.js` | 本地状态、答题会话与硬引导 |
| `assets/` | 项目图标 |
| `teacher.html` / `teacher.js` / `teacher.css` | 独立教师端与学习记录查询 |
| `cloudflare/` / `wrangler.toml` | 课堂 API、数据库迁移及发布配置 |
| `tests/` | 可独立运行的公开回归测试 |
| `design/` | 历史设计样例与隔离的错题本验收页 |
| `vendor/` | 第三方 Three.js 及许可证 |

## 验证与使用边界

公开版的练习答案随题库一起发布，仅用于学习反馈，不可作为防作弊考核系统。访客学习记录保存在当前浏览器，清除站点数据或更换设备可能丢失记录；体验卷不提交教师，不计入课堂成绩。

V3.2.0 修复参考答案与实际作答的统计混淆，统一残差符号，重构核心关卡、桌面答题与移动实验。旧版历史成绩无法完整反推出查看答案事件，保留原有记录。公开仓库不包含真实学生名单、学习数据或正式考核后端。课堂测试端的题库仍然公开，因此不用于正式评分。

## 第三方许可

Three.js r180 与 OrbitControls 沿用其 [MIT 许可证](vendor/THREE-LICENSE.txt)。第三方代码保持原样。本仓库未发布第一方源码的通用开源许可证；公开可访问不等同于授予任意再分发许可。

