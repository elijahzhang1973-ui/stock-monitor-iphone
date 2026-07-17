# FAST-TRACK-01｜Baseline Run Report

> 执行时间：2026-07-17 00:55-01:06（Asia/Shanghai）
> 任务：Run Existing App and Prepare MVP
> 最终结论：**CONDITIONAL PASS**
> 业务源码：未修改
> Phase 0：未重跑
> POST-RECOVERY 治理加固：未执行

## 1. 结论

现有 App 可以正常启动并形成可使用的交易驾驶舱 Web MVP：页面、腾讯行情、股票卡片、手动刷新、1/3/5 秒轮询、暂停与继续、精简与详细视图、股票管理、排序和 localStorage 持久化均通过实际浏览器验证。

当前没有阻塞下一步 MVP 开发的问题。

本次结论为 CONDITIONAL PASS，而不是完整 PASS，原因仅为以下边界未在本轮授权中完成：

- localhost 使用 HTTP，现有代码只在 HTTPS 下注册 Service Worker，因此未验证活动中的 Service Worker；
- 使用 Edge 移动模拟验证了 390×844 布局，但没有在真实 iPhone Safari 上安装和运行；
- 执行时间不在 A 股交易时段，确认了行情接口和最新可用数据返回，但尚未完成交易时段内的时效性观察。

这些条件不阻塞 Web MVP 继续开发，但在声明“iPhone PWA 完整可用”或投入盘中依赖前需要补充验证。

## 2. 实际运行路径

稳定项目绝对路径：

`D:\Documents\Projects\stock-monitor-iphone`

本地访问地址：

`http://127.0.0.1:18766/`

验证结束后，本地服务器和隔离浏览器均已关闭，端口 `18766` 和 `19333` 不再监听。

## 3. 启动与验证方式

静态服务器使用项目外的 Python 运行时启动：

```text
python -m http.server 18766 --bind 127.0.0.1 --directory D:\Documents\Projects\stock-monitor-iphone
```

浏览器环境：

- Microsoft Edge `150.0.4078.65`；
- 独立临时浏览器数据目录；
- Incognito 会话；
- 使用原生 Chrome DevTools Protocol 查看 DOM、Network、Console、Manifest、Service Worker 和移动视口；
- 未添加 Playwright、Selenium、测试框架、fixture、依赖或 CI；
- localStorage 验证只发生在隔离的 localhost 会话，没有访问或修改用户日常浏览器数据。

## 4. 页面打开结果

| 检查项 | 结果 |
| --- | --- |
| HTTP 首页 | `200 text/html` |
| 页面标题 | `股票监控` |
| 页面语言 | `zh-CN` |
| DOM 状态 | `complete` |
| CSS | 正常加载 |
| `app.js` | 正常加载 |
| `touch-fix.js` | 正常加载 |
| 当前时间 | 正常显示，格式符合 `2026年7月17日 00:55:59` |
| 初始监控数 | `监控 8/20` |
| 初始连接状态 | `已更新 8 只` |

结论：**PASS**。页面正常打开，无空白、脚本初始化失败或样式缺失。

## 5. 腾讯行情接口

实际请求：

`https://qt.gtimg.cn/q=...`

验证结果：

- 初始 8 只股票请求成功；
- 添加测试股票后，9 只股票请求成功；
- 已完成的行情响应状态均为 HTTP 200；
- 协议为 HTTP/2；
- 响应包含 `Access-Control-Allow-Origin: *`；
- 页面成功解析名称、最新价、涨跌额、涨跌幅、行情时间和详细指标；
- 手动刷新产生 1 次新请求，并显示“已更新 8 只股票”；
- 干净复核中为 1 次请求、1 次 HTTP 200、0 网络失败、0 控制台错误。

初始卡片价格样本：

| 股票 | 价格 | 行情时间 |
| --- | ---: | --- |
| `600745` *ST闻泰 | `18.81` | `16:14:52` |
| `588200` 科创芯片ETF嘉实 | `3.93` | `16:14:36` |
| `688256` 寒武纪 | `1279.22` | `16:14:37` |

结论：**PASS**。接口可访问、CORS 可用、返回内容可解析。由于验证发生在非交易时段，本报告不将返回数据时间等同于盘中实时性验收。

## 6. 八项核心功能

| 核心功能 | 实际验证 | 结果 |
| --- | --- | --- |
| 1. 腾讯行情 | 8 只和 9 只股票均收到 HTTP 200，页面状态为 live | PASS |
| 2. 股票卡片 | 初始 8 张卡片全部有价格；添加后 9 张卡片全部有价格 | PASS |
| 3. 1/3/5 秒刷新 | 实测请求间隔 `0.987s`、`3.008s`、`5.001s`，保存值分别正确 | PASS |
| 4. 暂停与继续 | 暂停 2.4 秒期间新增请求为 0；继续后立即出现新请求 | PASS |
| 5. 精简与详细视图 | 精简隐藏详细指标，详细显示网格；按钮状态和保存值正确 | PASS |
| 6. 股票管理 | 打开、添加、填写、桌面拖动、手机触控拖动、保存和重载均成功 | PASS |
| 7. localStorage | 保存后重载字符串完全一致，股票、间隔、视图和运行状态全部恢复 | PASS |
| 8. Manifest / Service Worker | Manifest、图标和 `sw.js` 可读取；HTTP 下按现有逻辑不注册 SW | CONDITIONAL PASS |

### 6.1 刷新间隔

| 设置 | 观察请求数 | 观察间隔 | 保存值 |
| ---: | ---: | ---: | ---: |
| 1 秒 | 2 | `0.987s` | 1 |
| 3 秒 | 2 | `3.008s` | 3 |
| 5 秒 | 2 | `5.001s` | 5 |

### 6.2 暂停与继续

- 暂停按钮变为“继续”；
- 状态变为“监控已暂停”；
- localStorage 中 `running=false`；
- 暂停窗口内没有行情请求；
- 继续后按钮恢复“暂停”；
- localStorage 中 `running=true`；
- 继续后立即刷新并恢复 live 状态。

### 6.3 精简与详细视图

- 精简模式：`body[data-view=compact]`，详细网格 `display:none`；
- 详细模式：`body[data-view=detail]`，详细网格 `display:grid`；
- 对应按钮 `aria-pressed` 状态正确；
- 详细模式写入 localStorage，并在页面重载后恢复。

### 6.4 股票管理

实际完成：

- 管理面板从 `8/20` 正常打开；
- 新增 `000001` 测试股票，面板变为 `9/20`；
- 股票编号和名称输入正常；
- 桌面指针将第二只股票拖到第一位成功；
- 390×844 触控模拟下完成同样排序成功；
- 点击完成后显示“股票列表已保存”；
- 主页面显示 `监控 9/20`；
- 新增股票在页面重载后仍存在并获得行情数据。

测试发生在隔离 Incognito localStorage 中，没有写入用户日常股票列表。

### 6.5 localStorage

存储键保持不变：

`stock-monitor-ios-v1`

根字段保持现有结构：

```text
intervalSeconds
running
stocks
view
```

单只股票字段保持现有结构：

```text
code
enabled
id
name
targetPrice
```

保存前后字符串完全一致，重载后恢复为 9 只股票、5 秒、详细模式、运行中。没有修改 localStorage schema。

## 7. Console 与网络错误

正常、不打断请求的复核结果：

- Console errors：0；
- Runtime exceptions：0；
- Network failures：0；
- 腾讯行情响应：HTTP 200。

首次诊断曾记录 1 次 `TypeError: Failed to fetch` 和 `net::ERR_ABORTED`。时间线确认该请求由诊断脚本在保存股票后立即执行页面重载而被浏览器主动中止；重载后的同一 9 股票请求随即成功，后续不打断请求的复核没有复现。因此它不判定为正常 App 运行故障。

浏览器记录 1 类非阻塞 warning，页面重载后重复出现：

```text
apple-mobile-web-app-capable 已弃用，建议同时提供 mobile-web-app-capable
```

该 warning 不影响当前 iOS meta、Manifest 或页面运行，但可在后续 MVP 修订计划中登记。

## 8. Manifest 与 Service Worker

### 8.1 Manifest

- `manifest.webmanifest`：HTTP 200；
- DevTools Manifest 解析错误：0；
- DevTools installability errors：0；
- `display=standalone`；
- `start_url=./`；
- `scope=./`；
- 192×192 图标加载成功；
- 512×512 图标加载成功；
- 180×180 Apple touch icon 加载成功；
- Apple PWA title、viewport 和 capable meta 均存在。

Manifest 结论：**PASS**。

### 8.2 Service Worker

- 浏览器支持 Service Worker；
- localhost 被浏览器视为 secure context；
- `sw.js` 可读取，状态 HTTP 200；
- 当前注册数量为 0；
- 当前页面没有 Service Worker controller。

原因是现有 `app.js` 明确要求 `location.protocol === "https:"` 才执行注册，本地地址为 `http:`。本轮没有绕过该条件或手动注册，以保证验证的是实际现有 App。

Service Worker 结论：**CONDITIONAL PASS**。需要在 HTTPS 环境验证注册、缓存、更新和离线重开。

## 9. 手机与 PWA 可用性边界

390×844、设备像素比 2 的移动模拟结果：

- 页面文档宽度为 390；
- 无横向溢出；
- 9 张卡片全部在视口宽度内；
- 首张详细卡片宽度 366，左右各保留 12 像素；
- 管理面板宽度 390；
- 管理面板无横向溢出；
- 9 行股票输入和底部“添加股票”按钮可见；
- 桌面和手机截图中未发现控件重叠、文字遮挡或空白页面。

本轮不能证明：

- 真实 iPhone Safari 的安装提示、主屏幕图标和 standalone 启动；
- iOS 对 Service Worker 的缓存回收和更新行为；
- 弱网、断网重开和长期使用后的缓存一致性；
- 应用关闭后的后台监控。当前产品需求本身不要求关闭应用后继续提醒；
- A 股交易时段内连续长时间行情刷新稳定性。

## 10. MVP 阻塞判断

**未发现阻塞 MVP 开发的问题。**

以下为非阻塞边界和后续验证项：

1. 在 HTTPS 或现有 GitHub Pages 只读环境验证 Service Worker 实际注册；
2. 在真实 iPhone Safari 验证安装、启动、刷新、管理和触控排序；
3. 在 A 股交易时段观察行情时间与价格连续更新；
4. 登记现代 `mobile-web-app-capable` meta warning；
5. 外部腾讯行情接口没有超时和供应商降级策略，网络中断时只能显示更新失败；
6. localStorage 仍是现有 V1 结构，没有 schemaVersion。本轮按禁止项未修改。

## 11. 源码、Git 与授权边界检查

验证结束后：

- 11 项业务/PWA文件 SHA-256：11/11 MATCH；
- 当前分支：`main`；
- HEAD：`5f1a6f3913058c355aecd95f50dfbb9c4ca96b0a`；
- 跟踪工作树：CLEAN；
- 索引：CLEAN；
- 未修改任何业务源码；
- 未修改 localStorage 结构；
- 未执行 POST_RECOVERY 治理加固；
- 未添加测试框架、fixture、依赖、tools、CI 或 Playwright；
- 未重跑 Phase 0；
- 未启动 Phase 1-6；
- 未 commit、push、tag、创建 Preview 或发布 GitHub Pages。

## 12. 最终判定

现有 App 的核心 Web MVP 运行结果为 PASS；手机 PWA 的 HTTPS Service Worker 和真实 iPhone 边界尚待后续独立验证。

**FAST-TRACK-01：CONDITIONAL PASS**

执行到此停止，等待下一步授权。
