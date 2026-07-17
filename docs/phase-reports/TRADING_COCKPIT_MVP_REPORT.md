# TRADING_COCKPIT_MVP_REPORT

> 任务：FAST-TRACK-02｜Trading Cockpit MVP
> 执行范围：FTM-00 至 FTM-07
> 执行日期：2026-07-17（Asia/Shanghai）
> 稳定项目：`D:\Documents\Projects\stock-monitor-iphone`
> 结论：**CONDITIONAL PASS**

## 1. 结论

人工录入型交易驾驶舱 MVP 已按批准范围完成，本地验收 46/46 项通过。

已确认：

- 原行情 App 八项核心能力未退化；
- 新旧 localStorage 严格隔离；
- 顶部六项摘要和每只股票十项人工字段可保存、重载；
- 自动内容仅包含当前市值、浮动盈亏金额、浮动盈亏比例和中性 T+1 核对提示；
- 损坏或不支持的驾驶舱数据不会阻止原行情 App 启动；
- 保存失败时编辑器保持打开，且新旧存储均不改变；
- 390×844 主页面、驾驶舱编辑器和股票管理页无横向溢出或控件越界；
- 未生成自动买入、卖出、加减仓、目标仓位或收益建议；
- 未提交、未推送、未发布。

结论为 CONDITIONAL PASS，而不是 PASS，原因仅为本授权明确保留的验证边界：

1. localhost 只完成 `sw.js` 与缓存清单静态检查，未完成 HTTPS Service Worker 运行时验证；
2. 未在真实 iPhone 上执行安装、触控和安全区复核；
3. 腾讯实时请求和页面刷新已通过，但本轮不把单次时段结果扩展为全天交易时段可靠性结论。

## 2. 执行阶段

| 阶段 | 结果 | 说明 |
| --- | --- | --- |
| FTM-00 | PASS | 稳定路径、Git、分支门禁、HEAD、origin 和 11 项基线文件全部核验 |
| 本地分支门禁 | PASS | 从基线 HEAD 新建 `feature/trading-cockpit-mvp`，无 upstream |
| FTM-01 | PASS | 新增独立驾驶舱模型、校验、存储和纯计算模块 |
| FTM-02 | PASS | 新增顶部摘要、卡片折叠区域、管理入口和复用编辑器 |
| FTM-03 | PASS | 接入现有行情渲染和编辑事件，旧存储写入路径保持原职责 |
| FTM-04 | PASS | 增加桌面及 390px 移动样式，无计划外视觉重构 |
| FTM-05 | PASS | 缓存名升级，`cockpit.js` 加入清单，腾讯行情继续绕过缓存 |
| FTM-06 | PASS | 禁用扩展的隔离 Edge 中完成 46/46 项本地浏览器验收 |
| FTM-07 | PASS | 文件范围、Git、哈希、语法、换行和报告复核完成 |

## 3. 实际修改和新增文件

### 3.1 修改

- `index.html`
- `styles.css`
- `app.js`
- `sw.js`

### 3.2 新增

- `cockpit.js`
- `docs/phase-reports/TRADING_COCKPIT_MVP_REPORT.md`

### 3.3 明确未修改

- `touch-fix.js`
- `manifest.webmanifest`
- `icons/apple-touch-icon.png`
- `icons/icon-192.png`
- `icons/icon-512.png`
- `README-苹果手机使用说明.txt`
- `.nojekyll`
- 既有治理文件和 Change Plan
- GitHub Pages、远程仓库和线上版本

未新增测试框架、fixture、依赖、CI、workflow 或远程 Preview。

## 4. 当前 Git 状态

- 当前分支：`feature/trading-cockpit-mvp`
- 当前 HEAD：`5f1a6f3913058c355aecd95f50dfbb9c4ca96b0a`
- 本地 `main`：`5f1a6f3913058c355aecd95f50dfbb9c4ca96b0a`
- 本地 `origin/main` 引用：`5f1a6f3913058c355aecd95f50dfbb9c4ca96b0a`
- origin：`https://github.com/elijahzhang1973-ui/stock-monitor-iphone.git`
- 功能分支 upstream：未设置
- Git index：空
- commit：未创建
- push / tag / fetch / pull：未执行
- GitHub Pages / Preview / 发布：未执行

本次源码改动仍为未提交工作树内容。本地 `main` 未修改。

## 5. 原八项功能回归

| 核心功能 | 结果 | 证据 |
| --- | --- | --- |
| 腾讯行情请求 | PASS | 17 次请求、17 次 HTTP 200 |
| 股票卡片显示 | PASS | 初始 8 张卡片均显示价格；隔离测试新增后为 9 张 |
| 手动及 1/3/5 秒刷新 | PASS | 手动刷新成功；实测间隔 992ms / 3007ms / 5005ms |
| 暂停与继续 | PASS | 暂停窗口请求数不增加；继续后立即发起请求 |
| 精简与详细视图 | PASS | 精简模式价格优先且驾驶舱默认折叠；详细模式指标和驾驶舱展开 |
| 股票管理和排序 | PASS | 原生 TouchEvent 拖动排序、新增、保存和重载通过 |
| 原 localStorage | PASS | `stock-monitor-ios-v1` 保存和重载通过 |
| Manifest / SW 基本状态 | PASS（静态） | Manifest HTTP 200；`sw.js` HTTP 200，运行时见第 11 节边界 |

## 6. 驾驶舱功能验收

### 6.1 顶部摘要

以下六项均已验证保存、显示和页面重载：

- 市场状态；
- 当前主线；
- 账户风险；
- 持仓数量；
- 观察数量；
- 更新时间。

空值显示 `--`，更新时间按中文本地时间显示。所有字段均为人工录入。

### 6.2 个股字段

以下十项均已验证保存、显示和页面重载：

- 持仓数量；
- 可卖数量；
- 持仓成本；
- 买入日期；
- 状态；
- 角色；
- 风险说明；
- 当前动作；
- 待验证事项；
- 用户备注。

状态、角色、风险、动作、待验证事项和备注只显示用户输入。程序没有生成交易判断或动作。

### 6.3 安全文本渲染

使用带 HTML 标签和事件属性的测试文本录入用户备注后：

- 页面按原始文字显示；
- 未生成图片或其他 HTML 节点；
- 未执行事件属性；
- `app.js` 和 `cockpit.js` 中未发现 `innerHTML`、`outerHTML`、`insertAdjacentHTML` 或 `document.write`。

结果：PASS。

## 7. 自动计算场景

| 场景 | 输入 | 实际结果 | 结果 |
| --- | --- | --- | --- |
| 空仓 | Q=0, C=10, P=11 | 市值 0.00；盈亏 0.00；比例 `--` | PASS |
| 盈利 | Q=100, C=10, P=11 | 市值 1,100.00；盈亏 +100.00；比例 +10.00% | PASS |
| 亏损 | Q=100, C=10, P=9 | 市值 900.00；盈亏 -100.00；比例 -10.00% | PASS |
| 成本缺失 | Q=100, C=空, P=11 | 市值 1,100.00；盈亏及比例 `--` | PASS |
| 行情缺失 | Q=100, C=10, P=空 | 三项派生行情字段均为 `--` | PASS |
| 当日买入 | Q>0，日期=当天 | 只显示中性 T+1 核对提示 | PASS |
| 非当日买入 | 日期不等于当天 | 不显示当日提示 | PASS |
| 行情变化 | P 更新为 11.00 | 市值、盈亏金额和比例同步更新 | PASS |

派生值只在渲染时计算，没有写入 localStorage。

## 8. 新旧 localStorage 隔离

- 原键：`stock-monitor-ios-v1`
- 新键：`stock-monitor-cockpit-v1`
- schemaVersion：`1`

验收结果：

1. 只保存顶部摘要前后，旧键原始字符串完全一致；
2. 只保存个股驾驶舱字段前后，旧键原始字符串完全一致；
3. 新键保存失败时，新旧键均不改变；
4. 新键可独立删除、损坏和恢复；
5. 驾驶舱模块只有新键写入入口；
6. 原 `app.js` 的旧键数据结构和保存字段未增加驾驶舱内容。

结果：PASS。

## 9. 损坏存储与保存失败

| 场景 | 结果 |
| --- | --- |
| 新键缺失 | 使用空白驾驶舱，原 9 张行情卡片正常 |
| 损坏 JSON | 空白降级，原损坏字符串不被自动覆盖，行情正常 |
| 未知 schemaVersion | 空白降级，未知版本原值不被自动覆盖，行情正常 |
| localStorage 写入异常 | 显示保存失败，编辑器保持打开，新旧键均不改变 |
| 有效数据恢复 | 恢复新键后摘要和个股数据正常重载 |

故障场景只产生预期的 `console.warn`，没有页面白屏、未处理异常或原行情功能中断。

结果：PASS。

## 10. 390×844 布局

实测指标：

- `window.innerWidth = 390`
- 页面 `scrollWidth = 390`
- body `scrollWidth = 390`
- 顶部摘要宽度：366px
- 股票卡片宽度：366px
- 驾驶舱编辑器面板：0 至 390px
- 编辑器最小控件宽度：362px
- 股票管理页两个底部按钮均在 16 至 374px 范围内
- 管理行、编辑器控件和主页面均未越过视口

截图人工复核未发现横向溢出、文字遮挡、按钮重叠或无法点击的控件。

结果：PASS。

## 11. Console、Network 和 Service Worker

### 11.1 Console

- Console error：0
- 未处理页面异常：0
- 预期 warning：3

三条 warning 分别来自主动注入的：

1. 损坏 JSON；
2. 未知 schemaVersion；
3. 强制 localStorage 写入失败。

正常路径没有 Console error。

### 11.2 Network

- 非预期网络失败：0
- 腾讯行情：17/17 响应为 HTTP 200
- `index.html`：200
- `styles.css`：200
- `cockpit.js`：200
- `app.js`：200
- `touch-fix.js`：200
- `manifest.webmanifest`：200

### 11.3 Service Worker静态边界

已静态确认：

- 缓存名从 `stock-monitor-ios-v2` 升级为 `stock-monitor-ios-v3`；
- `cockpit.js` 已加入 `APP_FILES`；
- `url.hostname === "qt.gtimg.cn"` 的绕过缓存规则保持不变；
- 本地 `sw.js` 返回 HTTP 200。

本地地址使用 `http:`，且 App 仅在 `https:` 下注册 Service Worker，因此本轮注册数为 0。该结果只证明静态清单正确，不描述为 Service Worker 运行时 PASS。HTTPS 安装、激活、升级和缓存更新仍待独立验证。

## 12. 文件完整性

### 12.1 按计划变化的原基线文件

| 文件 | 修改前 SHA-256 | 修改后 SHA-256 |
| --- | --- | --- |
| `index.html` | `F7818FA86279BD150821AB272CCBCEDD1E31472E3308530674C097ED891D4AB8` | `FD6A03F82E95FA43057A4808D5634678D422E7AF38CB8237685456D1CE0EAFF4` |
| `styles.css` | `3D61E5C68B0B4665219E206D15806AE6FF183CEAF936CD0D81410DDDBC3B9362` | `3071D2EC429D6D99E8684BB101DFE235DF5C7A45D1B85763434D0C05176474F0` |
| `app.js` | `A4CD3BA441B0C733F5DA8625458DC716E94D44008FB2847A5ED07985E4C7A9B2` | `857CF0CA63D5E16B800DE5BC226580FE41AE395F56917796AB0AF196AB2E688E` |
| `sw.js` | `073B296CCEBA5F0E8DB9C20B83A6F773A72CCD861D233DCB347A5028824E5B15` | `4A1AB97F5469FE821574D8D5173EE46B1C01F448A6815A815E1CBBE16578D657` |

新增模块：

- `cockpit.js`：`8D4129F07DABFAFF1844400189BAAA7763E3C6FC441574ACC201ADDCD215E40C`

### 12.2 保持基线哈希的禁止文件

| 文件 | SHA-256 | 结果 |
| --- | --- | --- |
| `.nojekyll` | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` | MATCH |
| `icons/apple-touch-icon.png` | `AEBD8B8FA0D67BE2B3F68B12357AF5B01147CAD1E9D66261E1121BB8B797D0C7` | MATCH |
| `icons/icon-192.png` | `8F7418DEB8875A57835DEB4A09C930C2A1C2C923A51C20E75FF3AA40FDD309B6` | MATCH |
| `icons/icon-512.png` | `4323D013CCE37FD1A9894F57FC0DC34ADEE4DEE6FB50D84DBA7A5A92B57E5E25` | MATCH |
| `manifest.webmanifest` | `5F5E213F8961B7F47F0B91D090F73E48859E08A667442F36DA1E0383E4E660A3` | MATCH |
| `README-苹果手机使用说明.txt` | `C1E7256372ADC20BB6C19D1FD5363A03961D38F3B0D0B80858373EAC3F3E6D25` | MATCH |
| `touch-fix.js` | `FC7A4CD3C9FE069F74339DBCA9CDE5EEC6D8824DBDD71ED74ADC265A7E0B6973` | MATCH |

五个实现文件均保持 LF；`git diff --check` 和 JavaScript 语法检查通过。

## 13. 已知但不阻塞的问题

1. HTTPS Service Worker 运行时尚未验证；
2. 未在真实 iPhone 上验证“添加到主屏幕”、安全区和物理触控；
3. 腾讯公开行情端点的长期稳定性、频率限制和策略变化不由本 App 控制；
4. 驾驶舱数据只保存在当前浏览器本地，不提供云同步或跨设备恢复；
5. 本 MVP 不读取券商账户，不核算费用、税费或复杂成本；
6. 顶部持仓数量和观察数量按批准范围为人工填写，不自动汇总；
7. 股票编号修改后按新股票处理，旧编号驾驶舱记录不会自动迁移；
8. 本轮未发布，因此未验证线上 Service Worker 从旧缓存版本升级到新缓存版本。

以上均在 MVP 已批准边界内，不阻塞本地继续试用。

## 14. 最终声明

- 结论：**CONDITIONAL PASS**
- 未执行 `git add`
- 未执行 `git commit`
- 未执行 `git push`
- 未创建 tag
- 未设置 upstream
- 未运行远程 CI
- 未创建远程 Preview
- 未修改或发布 GitHub Pages
- 未执行 POST_RECOVERY 治理加固
- 未重跑历史 Phase 0
- 未进入 V2.1-RA、V6.7.2、GlobalPulse、AI 或其他后续阶段

FTM-07 到此停止，等待下一步授权。
