# ProjectLens 1.0

本地运行的代码仓库阅读工具。使用 Node.js 24、SQLite 和基于 Tree-sitter 的 ast-grep。可选 DeepSeek 问答。前端为原生 JavaScript，运行时不依赖 CDN。

## 启动

安装 Docker Desktop 后，在项目根目录执行：

    docker compose up -d --build

打开 http://127.0.0.1:4318 。使用 docker compose down 停止，索引保留在命名卷中。界面可在中文和英文之间切换，少量状态信息为中文。

也可以用 Node.js 24.5+（建议最新 24 LTS）：

    npm ci --ignore-scripts
    npm test
    npm start

打开 http://127.0.0.1:4317 。原生解析库需要当前平台有预编译包，已经验证 Windows x64 和 Linux 容器。不要把本地工具暴露给局域网或公网。两个启动方式使用独立数据库。首次启动预置 RealWorld 仓库快照。

## 探索与解读

首页可切换请求推演或文件依赖。点击节点查看来源，播放时按静态分析顺序高亮，最多展示六个关键节点。请求分支可能省略，推演不代表实际执行记录。文件模式沿尚未访问的引用选取一条路径，模块地图可拖拽、缩放和切换中心。

“值得追问的设计”由本地规则结合当前路径生成。生成架构解读或深入追问会先准备可编辑预览，确认发送后才调用 DeepSeek。回答可展开到正文中，切换项目会清除临时阅读内容，需要长期保留请保存到项目笔记。

## 试用路径

1. 点击技术拆解 → axios，对照依赖声明和 e2e 目录中的实际导入。清单不等于业务中调用过。
2. 打开接口追踪，筛选 POST /api/articles 。点击 createArticle 和 Prisma 的 create 跳转到对应源文件。匹配到唯一挂载路径时合并前缀，否则保留局部路径。
3. 打开数据模型，查看 Article 的 author、favoritedBy 等关联。SQL 迁移中的旧表和 Prisma 模型按声明分别计数。
4. 工程分析展示构建配置、测试、重复 await 和设计候选。所有项目使用同一份源码索引生成导读、技术引用、请求步骤和模型反向链接。旧 /guide 地址跳回当前工作台。
5. 通过 Ctrl K 进行项目内关键字搜索。双击代码行定位，或输入行号。项目管理中导出当前项目的 Markdown 报告。
6. 使用导入按钮输入公开 GitHub 仓库名（如 expressjs/express）及可选分支或提交，也可选本地目录。相同仓库与 ref 会刷新同一索引，本地目录每次建立新快照。私有项目请使用本地目录。对可复现分析建议固定提交哈希。

## DeepSeek

无需密钥可用本地功能。右上角齿轮输入自己的 API Key，服务端进程在内存中保存，重启失效。直接运行 Node 也可以通过环境变量 DEEPSEEK_API_KEY 或根目录 .env 配置。Docker 默认不复制 .env 和本机密钥。端点固定为 https://api.deepseek.com/chat/completions，模型可选 deepseek-flash 或 deepseek-v4-pro。

进入具体技术、接口、文件或工程线索，选择 DeepSeek → 预览上下文。检查并编辑全部用户消息，再点发送。系统提示要求区分证据与推测。通过预览可以带上前一条回答的节选；切换页面关闭面板。收藏回答后可在知识库里对比最近的笔记。不会自动批量上传或自动执行模型输出。最多 18000 输入字符和 2400 输出 token，按服务商计费，字符数并非实际费用。回答按模型和请求内容缓存。模型给出的文件、行号和解释需自行核对。

## 数据边界

- 本机单人环境，未提供用户认证。服务端仅接受本机域名、端口和同源 API 请求。不要共享机器上的数据目录。
- 导入仅分析源码，未运行仓库命令。单个文件超过 512 KiB 将跳过，最多 1200 个文件和 12 MiB 源码。公开仓库下载上限 32 MiB。本地文件夹预选上限 16 MiB。大型仓库可选择子目录。
- 根目录 .projectlensignore 支持 gitignore 风格路径。导入时内容先进入本地进程，再按规则过滤。默认跳过常用构建目录、.env、部分密钥文件。预览会尝试掩盖部分敏感行，无法识别所有凭证。请检查预览，不要发送未获授权的内容。导入和分析不需要把仓库发到 DeepSeek。
- 数据库、本地缓存和笔记以明文保存在 data/lens.db 或 Docker 卷。移除项目会删除关联笔记和共享分析缓存。Markdown 可能包含私有笔记，请在分享前检查。
- JS/TS、Python、Java 使用语法树提取符号和调用点。相对引用、模块路径、常见 HTTP 路由形式按规则匹配。跨文件同名唯一仅表示候选，未进行完整类型推导。JS/TS 的分析覆盖最完整。Python 与 Java 的动态路由、依赖注入、重载、别名与嵌套路由可能遗漏。Vue、Markdown、配置文件主要提供文本阅读。Prisma、SQL、JPA、部分 Python 模型采用规则识别。
- 按文件路径和内容哈希缓存解析结果。不是 Git 历史分析、运行时追踪或生产安全审计。项目笔记默认只读取当前项目，手动切换跨项目查看后，对比取自最近 8 条已存笔记，非全仓库比较。

## Development

Node.js 24.5+ or Docker Compose. Run npm ci --ignore-scripts, npm test and npm start. Use http://127.0.0.1:4317 for Node or http://127.0.0.1:4318 for Docker. Use EN in the header. The test suite uses a mock DeepSeek stream, never a paid API call.

- analyze.js — syntax trees, static imports and call candidates
- connect.js — inferred route, technology and data model links
- server.js — local HTTP, repository snapshots, SQLite cache and streaming gateway
- public/ — unified workspace and source reader
- test/ — parser fixtures, API and streaming tests

See THIRD_PARTY.md before redistribution. No license for original ProjectLens code has been selected by its owner.
