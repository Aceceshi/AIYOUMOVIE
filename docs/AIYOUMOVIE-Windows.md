# AIYOUMOVIE 0.1.27 Windows x64

项目列表和剪辑台的设置齿轮都可打开应用设置。可退出 AIYOU 账号、更新官方 Skills、配置存入 Windows 凭证保护的 DeepSeek Key 或改用自定义模型服务，以及检查和下载应用更新。签名与文件校验通过后，可从设置打开 Windows 安装向导。云端更新保留已有自定义 Skills。

## 模型服务

默认使用 DeepSeek。在「设置 → Agent」勾选 **改用自定义模型服务** 后，Agent 改为连接任意 OpenAI 兼容接口，配置项如下：

| 字段 | 说明 |
| --- | --- |
| 显示名称 | 在模型选择界面显示的名字 |
| 路由名 | 小写字母、数字和连字符，需以字母开头，例如 `my-gateway` |
| 接口地址 | 服务的 base URL，例如 `https://gateway.example.com/v1` |
| 接口协议 | OpenAI Chat Completions / OpenAI Responses / Anthropic Messages / Google Generative AI |
| 密钥环境变量名 | 保存的 Key 注入到运行时所用的变量名；留空时按路由名推导，如 `my_gateway` → `MY_GATEWAY_API_KEY` |
| 模型名称 | 逗号分隔，按原样传给接口 |
| API Key | 与 DeepSeek Key 一样由 Windows 凭证加密保存；留空则沿用已保存的 Key |

启用后 Agent 不再使用 DeepSeek Key。保存会重启当前工作台，新配置在下一次请求生效。Key 只经环境变量进入 DSH 运行时，不会写进工程或配置里的明文，生成给 DSH 的 provider 文件也只含路由和接口信息。

填完后可以先点 **测试连接**：它用当前表单内容向接口发一次最小请求（只请求 1 个 token），确认地址、协议、密钥和模型名都能通过，并且会直接显示服务端返回的错误。测试不会保存配置，改了任一输入就会清掉上一次的结果。

在 Windows 10 或 11 x64 运行 `AIYOUMOVIE-0.1.27-windows-x64-setup.exe`，从开始菜单打开 AIYOUMOVIE。在软件内登录 AIYOU 账号。新用户点「注册」，扫码关注公众号「Glimmer光波」并发送 `AIYOUMOVIE`，打开回复链接，用手机号注册并设置密码。回软件用同一手机号和密码直接登录。启动时需要联网验证会话，进入剪辑台后基础剪辑和导出可在会话内离线使用。工程由当前 Windows 用户保存，升级继续使用原有工程。安装包不预置 API 凭证、个人 Agent 配置或 Skill 文件。此构建未进行 Windows 代码签名。 [注册与登录](AIYOUMOVIE-Activation.md)

DeepSeek 登录会打开系统默认浏览器。对话输入栏的「Skills」可按名称或描述搜索当前会话可用的 Skill，选中后插入草稿。在应用的「设置 → Agent」管理模型连接和工程 Skills。Agent 自动跟随当前剪辑工程，拖动抽屉左侧分隔线即可调宽。

## 使用

1. 从「项目」新建工程，或打开 `.aiyoumovie`、`.room` 文件。点击卡片的「…」可重命名、设置封面、恢复自动封面或删除项目。删除需要再次确认，确认后将当前本地工程文件移入回收站，保留原始素材和已导出的文件。默认取素材库中首个可读取视频的第一帧，手动选图后优先显示自定义封面。已提交的修改自动保存。打开 Mac 工程会创建独立副本。素材迁移后可在检查器中重新链接。
2. 将视频、图片或音频拖入时间线。切割、移动和修剪后可导出 H.264/AAC MP4。字幕可在时间线上校正文字和调整字号、位置、高亮。
3. 「语音转写」在素材检查器中显示带时间码的文本。「语音转字幕」把已识别的话生成关联字幕，片段移动、修剪、分割或变速时会重新对齐字幕。可在设置中选自动识别、中文或英文。首次转写会下载多语种模型，后续可离线转写。 [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
4. 选择视觉片段，在「调色」中选择 8 个内置预设、载入 3D `.cube` LUT，或调整强度、曝光、饱和度、对比度、色温、色调及明暗区。项目保存导入的 LUT 数据，可携带调色重开。Mac 工程的自定义 LUT 需要能从原位置或工程所在目录读取。
5. 选择视频或音频片段，在「变速曲线」中设置前后倍率、中心倍率和源时间。曲线保留所选源区间，视频与对应声音同步改变时长。选择相邻的后一个视觉片段，在「转场」中选叠化、淡黑或擦除。叠化和擦除优先用源素材余量，缺少余量时使用入点定格。
6. 点击「Agent」，首次使用先安装运行环境。没有可用模型时，按弹窗提示登录 DeepSeek 或设置 API Key，再开始对话。从 DSH 对话栏的模型下拉在同一会话切换已配置的模型。DSH 工作台支持配置连接器和导入 Skill，模型可使用剪辑 MCP 规划、转写、加字幕、调色、变速、配置转场和导出。剪辑计划卡片在对话中显示。确认执行后按剪辑依赖并行显示光标，最后提交为一组可撤销的编辑。
7. 右上角设置支持简体中文和 English、1–16 个光标、1x/1.5x/2x/5x 与时间轴跟随。剪辑执行期间仍可播放、定位、缩放和调整查看高度。分隔线可拖动调整 Agent 宽度。

导入 Mac 工程时，新版 `.room` 中已生成的字幕和支持的倒放设置会迁入 Windows 副本。旧工程中缺少的字幕文本、Windows 尚未支持的属性以及损坏的 LUT 会在导入提示中列出。可在 Mac 重存带字幕的项目后重新导入，或在 Windows 通过原素材重新转写。

手动导出和 Agent 导出各自跟踪取消。Agent 提交剪辑后可边导出边继续编辑。自动字幕在后台准备转写结果，应用字幕前会重新检查工程和计划状态。DSH 启动异常时使用 **修复 DSH 组件**，已校验的下载和 npm 缓存可供重试复用。

素材区标题右侧可切换「BGM」和「音效」。支持关键词与分类、试听、多选批量下载、署名复制和复用已下载的音频。在线发现可搜索 Wikimedia Commons。Agent 可以查库，并把所选音频加入剪辑草案，走现有的确认与执行流程。

极端播放倍率受浏览器实时音频播放能力影响，导出使用 FFmpeg 的音频变速链。对于没有逐词时间或已手动换字的字幕，预览和导出保留整句及其时间。

## 本机开发

Windows 端是 Electron 应用，源码在 `Windows/`，可以在 Windows 上直接跑起来调试，不需要先打安装包。

```powershell
scripts\dev-windows.cmd                 # 首次会自动装依赖和 Electron，然后启动
scripts\dev-windows.cmd -Install        # 只准备依赖，不启动
scripts\dev-windows.cmd -Data D:\tmp\dev  # 换一个数据目录
```

脚本用仓库里 `AgentRuntime/` 作为资源目录，所以改 `AgentRuntime/movie-web.mjs` 等文件后重启即可生效。开发数据默认放在仓库根的 `.dev-data/`，工程、缓存和设置与已安装版本互不影响，删掉就能回到初始状态。Electron 版本和 SHA-256 与 `scripts/package-aiyoumovie-windows.sh` 保持一致，缺失时按同样的校验值下载。

`main.cjs` 里原有的开发变量仍然可用，脚本会替你设好常用项：

| 变量 | 作用 |
| --- | --- |
| `AIYOUMOVIE_DEV_DATA` | 工程、缓存、设置的存放目录 |
| `AIYOUMOVIE_DEV_RESOURCES` | DSH、语音模型、FFmpeg 所在的资源目录 |
| `AIYOUMOVIE_DEV_FFMPEG` / `AIYOUMOVIE_DEV_FFPROBE` | 用系统的 FFmpeg，而不是安装包内置的那份 |
| `AIYOUMOVIE_DEV_SPEECH` / `AIYOUMOVIE_DEV_WHISPER` / `AIYOUMOVIE_DEV_WHISPER_MODEL` | 指定语音运行时与模型 |
| `AIYOUMOVIE_DEV_SANDBOX` | 设为 `0` 时加 `--no-sandbox` |

有两点会和常见环境冲突，脚本已经处理：shell 里导出 `ELECTRON_RUN_AS_NODE` 时 Electron 会退化成纯 Node，`require('electron')` 解析成 npm 外壳，`app` 为 `undefined` 而在第一行崩溃；受限容器和远程会话里 Chromium 沙箱无法初始化，进程以 `0x80000003` 退出、窗口不出现，此时设 `AIYOUMOVIE_DEV_SANDBOX=0`。

改完代码先检查语法，再启动：

```powershell
Get-ChildItem Windows\*.cjs, Windows\renderer\*.js | ForEach-Object { node --check $_.FullName }
```

## 构建与验证

在 macOS 从仓库根目录运行 `scripts/package-aiyoumovie-windows.sh --output /absolute/path/AIYOUMOVIE-0.1.27-windows-x64-setup.exe`。脚本固定依赖和 SHA-256，使用 NSIS 打包，逐文件比对安装器解包结果与输入。安装目录的 `resources/BUILD-INFO.json` 记录源码提交，`resources/THIRD-PARTY-NOTICES.txt` 记录媒体工具、转写引擎、模型及字体来源。

0.1.11 安装包为 188,344,086 字节，较 0.1.10 缩小 64.4%，126 个解包文件通过哈希比对和内容审计。Wine 验证了全新安装、升级、保留工程与已有设置、迁移旧语音模型，以及首次下载 DSH 和 Whisper 模型后重启复用。Windows 二进制完成 H.264 编码解码，下载的 Whisper 模型完成带时码转写。安装包的 SHA-256 为 `885ed8c3b5e25b59a9884a6a528bca933360bc0d75bcb68b5a0e32b3aa294bf9`。

0.1.10 的隔离 Electron 回归覆盖取消、确认、拒绝过期的删除请求、保留同目录的原始素材和导出成片，以及删除后重启。Wine 验证了从 0.1.9 升级、保留工程和在默认沙箱中打开项目页，升级后应用与最终安装包的文件内容一致。42,635 个解包文件通过哈希比对和凭证、Skill 内容审计。安装包的 SHA-256 为 `f8c14852ce62581aad47695b3782a079f72e1c88faebc81c3a41fe70801530db`。

0.1.8 安装包为 528,831,228 字节，解包后 42,686 个应用文件通过逐一哈希校验。0.1.8 安装包 SHA-256 为 `332d445682b0c56c8b3c2a536f18476bd2a780db27dc4538391b05868dfb9052`。

0.1.8 使用同版本 Electron 验证了手动转写、选取并应用 LUT、变速曲线、转场与撤销。在隔离的官方 DSH 中，用回环模型调用剪辑 MCP，真实完成转写、送审、点击执行、保存及重开。合成样片为 640 × 360、30 fps、6.93 秒的 H.264/AAC MP4，通过完整解码和 LUT 像素检查。独立媒体测试还验证了三种转场的像素、曲线时序、保音高音频以及中文字幕逐词高亮。中文与英文实际离线转写、偏移对齐和缓存均已验证。

Wine 的 Windows x64 环境验证了从 0.1.7 静默升级、保留工程目录、在默认沙箱下打开新版界面，以及用安装目录中的 Node、FFmpeg 和 Whisper 生成带时间戳的中英文文本。实际 Windows 10/11 硬件和驱动兼容性仍待实机验收。

0.1.9 的 Electron 项目页验证覆盖中英文菜单、跳过离线视频取首帧、图片原件移走后的封面保留、恢复自动封面、重启、便携工程重开及重命名后的剪辑撤销。38 个工程中仅为首屏附近生成了 8 个缩略图。Wine 验证了从 0.1.8 升级、项目保留和默认沙箱下打开项目页。安装包大小为 528,836,149 字节，42,686 个解包文件逐项校验通过，SHA-256 为 `3c0c02a9fd82009115475773790387c50ae017e72d486cfbf0d4d9be241472c4`。
