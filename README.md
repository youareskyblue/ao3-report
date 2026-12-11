# AO3 Annual Report｜AO3 年度报告

在 [Archive of Our Own (AO3)](https://archiveofourown.org/) 上一键生成你的个人年度报告：写了多少读了多少、收获了多少Kudos和评论，还有关键词云图、高光作品和一段随机"彩蛋"。支持导出图片分享。

支持 **macbook /Windows /iPhone /iPad** 浏览器使用（安卓见下方说明）。

> 本报告仅供参考和娱乐，请勿作为严谨数据使用。

---

## ✨ 功能

- 选择年份生成报告（可选年份取决于你的账号数据）
- 分页展示：欢迎页 / 做饭记录（写作）/ 收获记录 / 高光作品 / 云图 等
- 云图可切换「全部」与「只看写作」，高光作品可切换排序方式
- 每次从你当年的作品中随机抽取一段作为"彩蛋"，可点击"换一段"
- 导出图片：分享单页，或导出完整长图
- 中文 / English 一键切换（报告右上角按钮）（其实还是以中文为主，主要面向中国用户）
- 抓取完成后自动缓存 3 天，同一年份再次打开可秒出
- 所有数据只在你的浏览器本地处理，**不会上传到任何服务器**

---

## 📥 安装教程

安装分两步：**① 安装脚本管理器 → ② 安装本脚本**。

### 👉 **脚本安装链接（先看下面的教程，按提示安装）：**
[AO3-annual-report.user.js](https://raw.githubusercontent.com/youareskyblue/ao3-report/main/AO3-annual-report.user.js)

###  Windows电脑（Chrome / Edge）
**（看不懂的可以滑下去看示意图）**
1. 在浏览器的扩展商店里搜索 **Tampermonkey（篡改猴）**，点击「添加 / 获取」安装
   - [Chrome 应用商店](https://chromewebstore.google.com/) · [Edge](https://microsoftedge.microsoft.com/addons) 
2. **必做！不然脚本不会运行**
   - 在地址栏输入 `chrome://extensions`，找到 Tampermonkey，点「详情」，打开 **「允许用户脚本」** 开关
   - 在 `chrome://extensions`（Edge 是 `edge://extensions`）页面打开 **「开发者模式」**
3. 点击上方的 **脚本安装链接**，会跳出 Tampermonkey 的安装页面，点 **「安装」**
4. 打开 [AO3](https://archiveofourown.org/) 并**登录账号**，页面右上角会出现 **📊 Annual Report** 按钮

   **Windows示意图：**
<img width="2000" height="18342" alt="Windows系统" src="https://github.com/user-attachments/assets/a2302fc6-a27a-404b-9ec6-0fca48b4e90a" />

###  iPhone / iPad / MacBook（Safari）

1. [点击在 App Store 下载 Userscripts](https://apps.apple.com/cn/app/userscripts/id1463298887)
2. 打开 **设置 → Safari → extension（扩展）**，打开 **Userscripts**，权限选择「允许扩展」（对所有网站，或至少对 archiveofourown.org）
3. 用 **Safari** 打开上方的脚本安装链接（谷歌不行），点地址栏旁边的 **菜单 / "aA" /拼图 图标(看iOS版本吧 不太记得了）**，点击 **Userscripts**，会出现安装提示：**点击安装** or **Tap to install**，点它！
4. 打开 [AO3](https://archiveofourown.org/) 并**登录账号**，也可看到右上角的 **📊 Annual Report** 按钮

> 💡 也可以使用 Tampermonkey（3刀或15r），但Userscripts 免费且兼容性更好。

  **iOS示意图：**
<img width="2000" height="24249" alt="iOS系统" src="https://github.com/user-attachments/assets/2bf38928-6f17-4680-9443-183b7da6ce91" />

###  安卓

Chrome 手机版不支持扩展，可以选择以下任一方式：

- **Via 浏览器**：下载via浏览器，用 Via 打开脚本安装链接，按提示安装脚本
- **Firefox 手机版**：安装 Tampermonkey 或 Violentmonkey 扩展，再用 Firefox 打开安装链接（我也不确定，安卓的朋友可以试试）

> ⚠️ 安卓端未测试，如遇问题欢迎到 [Issues](https://github.com/youareskyblue/ao3-report/issues) 反馈，或者也可以在社交平台上找我（最下面有我微博红薯的主页链接）。

---

## 使用方法

1. 打开 AO3登录
2. 点击页面右上角的 **📊 Annual Report** 按钮（或顶部导航栏的 **Annual Report**）
3. 阅读弹出的说明，选择要生成的年份，点击确定
4. 等待抓取完成（约 **1～5 分钟**，取决于作品数量和网络），**请不要关闭或刷新页面**
5. 翻页查看报告；点击「分享本页」或「分享长图」生成图片，点击按钮保存或长按图片（手机）或右键（电脑）保存

---

## 🔒 隐私说明

- 脚本只会读取你**已登录账号**在 AO3 上可见的统计、作品列表、阅读历史等页面，用来生成报告
- 所有数据**仅在你本地浏览器中处理**，缓存保存在浏览器的 localStorage 中，不会上传到任何服务器，也不会读取你的密码
- 导出图片功能会从公共 CDN（jsDelivr / unpkg / cdnjs）加载 html2canvas 库
- 脚本源码完全公开，欢迎检查

---

## ❓ 常见问题

**点了安装链接，只显示一堆代码，没有弹出安装页面？**
说明脚本管理器没装好或没开启。电脑端请确认 Tampermonkey 已安装，并完成上面第 2 步的「允许用户脚本 / 开发者模式」。

**装好了但 AO3 上没有按钮？**
请确认：① 已登录 AO3；② 脚本管理器里本脚本是开启状态；③ 刷新一下网页。

**抓取到一半卡住 / 数据缺失 / 年份选项不全？**
AO3 近期经过维修，内陆地区使用非常考验梯子稳定性。若梯子不稳定，可能出现数据缺漏（包括可选年份不全），这一点无法避免。可刷新页面重试，或更换梯子/网络环境后重新抓取。AO3 偶尔也会限制访问频率，等几分钟再试即可。

**为什么 Comments 数是 0 或偏少？**
评论数据来自你的 inbox，如果清理过 inbox，则可能抓取不到。

**Hits / Kudos 为什么不是"年内"的数据？**
这两项是 AO3 统计页的累计值，是作品发布至今的总数。

**跨年连载的作品算哪一年？**
以"首次发布日期"归属年份。

**选择以往年份，数据为什么偏少？**
「食用记录」的访问次数基于 AO3 记录的"最后一次访问日期"，所以以往年份的数据会偏少。

**怎么清除缓存重新抓取？**
再次选择同一年份时，会提示"发现缓存"，选择「重新抓取」即可。

---

## 🔄 更新

脚本带有自动更新功能：作者发布新版本后，脚本管理器会定期检查并更新（也可以手动在管理器里点"检查更新"）。

**更新日志**

- **1.0.1**：当前版本

---

## 🐛 反馈与建议

遇到问题或有建议，欢迎到 [Issues](https://github.com/youareskyblue/ao3-report/issues) 留言，也可以通过下方的社交平台私信我。反馈时请说明：设备和浏览器、脚本管理器名称、出现问题的步骤，如果有报错截图更好。

---

## 👤 作者

youareskyblue
微博：[@用點心妳說不是用來吃的点心](https://weibo.com/u/5553803506)　小红书：[@人有奇情六瑜](https://xhslink.cn/o/4iX3kxsCVzt)

## 📄 许可证

[MIT License](LICENSE)
