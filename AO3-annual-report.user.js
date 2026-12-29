// ==UserScript==
// @name         AO3 Annual Report
// @namespace    https://archiveofourown.org/
// @version      1.3.0
// @description  AO3 年度报告 选择年份 分页展示 云图 导出图片 缓存
// @author       youareskyblue / weibo@用點心妳說不是用來吃的点心 /rednote@人有奇情六瑜
// @homepageURL  https://github.com/youareskyblue/ao3-report
// @supportURL   https://github.com/youareskyblue/ao3-report/issues
// @downloadURL  https://raw.githubusercontent.com/youareskyblue/ao3-report/main/AO3-annual-report.user.js
// @updateURL    https://raw.githubusercontent.com/youareskyblue/ao3-report/main/AO3-annual-report.user.js
// @license      MIT
// @match        https://archiveofourown.org/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // 1.global constants 全局常量 工具函数

    const NOW = new Date();
    const NOW_YEAR = NOW.getFullYear();
    const NOW_MONTH = NOW.getMonth() + 1;
    const DEFAULT_YEAR = NOW_MONTH >= 9 ? NOW_YEAR : NOW_YEAR - 1;
    let TARGET_YEAR = DEFAULT_YEAR;

    const MY_ID = '@用點心妳說不是用來吃的点心';
    const SCRIPT_VERSION = '1.3.0';
    const MAX_LIST_PAGES = 2000;

    let cancelled = false;
    let currentPage = 0;
    let reportData = null;
    let reportUsername = '';
    let reportAvatar = '';
    let PAGE_RENDERERS = [];
    let hasEasterEgg = false;
    let CLOUD_MODE = 'all';
    let TOP_SORT = 'hits';
    let FANDOM_SORT = 'count';
    let CP_SORT = 'count';
    let LANG = 'zh';
    const REQUEST_BASE_DELAY = 1500;
    let REQUEST_DELAY = REQUEST_BASE_DELAY;
    let REQUEST_NEXT_ALLOWED = 0;
    let NETWORK_STATUS_UI = null;
    const COOLDOWN_KEY = 'ao3-report-cooldown-until';

    const I18N = {
        zh: {
            reportTitle: 'AO3 年度报告',
            prev: '上一页',
            next: '下一页',
            sharePage: '分享本页',
            shareLong: '分享长图',
            readingYear: '正在读取年份',
            preparing: '正在准备',
            readingStats: '正在读取账号统计',
            readingProfile: '正在读取个人资料',
            readingWorks: '正在读取作品列表',
            collectingWorks: '正在收集作品数据',
            collectingComments: '正在收集评论数据',
            readingHistory: '正在读取阅读历史',
            doneGenerating: '整理完毕 正在生成报告',
            fetchingAborted: '抓取已中止',
            cloudGenerating: '正在生成云图...',
            noLogin: '未检测到登录用户 请先登录 AO3',
            chooseYear: '请选择要生成的年度报告',
            onlyYear: '你只有',
            onlyYearTail: '年的报告',
            confirmBtn: '确  定',
            confirmAsk: '是否开启你的',
            confirmTail: '年度报告？',
            yearRange: '（可选年份：',
            yearRangeTail: '）',
            imgGenerated: '图片已生成 以下为预览效果',
            saveImg: '保存图片',
            close: '关闭',
            saveHint: '若保存无效 请长按图片或右键单击选择保存',
            loadingShot: '正在加载截图',
            generatingImg: '正在生成图片',
            fallbackImg: '正在用备用方案生成',
            genFailed: '生成失败 请稍后重试',
            fullReport: '完整报告',
            refreshConfirm: '确定要重新抓取数据吗？当前报告将丢失。',
            cloudAll: '全部',
            cloudWrite: '只看写作',
            cloudRead: '只看阅读',
            cloudEmpty: '这一年还没有可统计的标签。',
            topSortHits: '按 Hits',
            topSortKudos: '按 Kudos',
            topSortWords: '按字数',
            topSortComments: '按评论',
            noticeTitle: '❕使用提示❕',
            noticeSource: '数据来源',
            noticeAccuracy: '准确性',
            noticePrivacy: '隐私',
            noticeOther: '其他',
            noticeOk: '知道了',
            noticeSourceList: [
                '· 本报告通过抓取你 AO3 主页的公开数据生成，<b>不代表 AO3 官方</b>。',
                '· 抓取自：works 列表、阅读 history、评论 inbox、Kudos 列表。',
            ],
            noticeAccuracyList: [
                '· <b>AO3 近期经过维修，内陆地区使用非常考验梯子稳定性。若梯子不稳定，可能出现数据缺漏（包括可选年份不全），这一点无法避免。</b>发现数据异常可刷新网页或更换梯子后重试。',
                '· 数据抓取依赖 AO3 页面结构，若官方改版或者使用了皮肤可能影响准确性。',
                '·「食用记录」里的「访问次数」由 AO3 记录，<b>只统计它认定的"最后一次访问日期"</b>，因此可能与实际有出入，若是选择以往年份，数据会偏少。',
                '·「Comments」「Kudos」分别从你的 inbox 和 works 抓取，<b>若是清理过 inbox，则大概率抓取不到 Comments</b>。',
                '·「Hits」「Kudos」为 AO3 统计页数值，<b>是作品发布至今的累计值</b>，并非纯粹的"年内"数值。',
                '· 年度作品按 AO3 统计页口径：<b>该年发布过新章节的作品</b>。例如 2025 年开坑、2026 年更新，会同时计入 2025 和 2026；年度字数只统计该年发布的章节。',
            ],
            noticePrivacyList: [
                '· 所有数据只在你本地处理，不会上传到任何服务器，脚本不会读取你的密码或敏感信息。',
            ],
            noticeOtherList: [
                '· 抓取大约需要 1~5 分钟，取决于你的作品数和网络状态。',
                '· 抓取时会<b>自动保存临时进度（7 天内可继续）</b>；不小心关掉页面后，下次可以接着上次的进度继续读取。',
                '· 重新抓取时<b>不会提前删除旧报告</b>；只有新数据完整成功后才会替换旧缓存，失败时仍可继续查看上次的完整报告。',
                '· 触发 AO3 请求限制后，等待时间会被保存；短时间内重新打开也会先等冷却结束，避免反复触发 429。',
                '· 抓取完成后会<b>自动保存缓存（3 天有效）</b>，下次选同一年份时可以直接使用缓存，立刻出报告。',
                '· 使用缓存时会跳过 works / history / 评论等数据的重新抓取，但<b>彩蛋每次都会重新随机生成，仍需联网</b>。',
                '· 本报告<b>仅供参考和娱乐</b>，请勿作为严谨数据使用。',
            ],
            cacheFound: '发现缓存',
            cacheInfo: '抓取于',
            cacheUse: '使用缓存',
            cacheRefetch: '重新抓取',
            cacheRefetchConfirm: '确定要重新抓取吗？新数据完整成功前，上次的报告和缓存仍会保留。',
            eggChange: '换一段',
            eggChangeLoading: '正在抽取新的一段…',
            eggChangeFail: '抽取失败，请稍后重试',
            eggFromAnyWork: '每次从你今年的作品中随机抽取一段',
            incompleteTitle: '报告已生成，但以下可选数据未能完整获取：',
            incompleteCacheSkipped: '为避免缓存不完整数据，本次结果不会写入缓存。请稍后刷新重试。',
            optionalStats: '账号统计（statistics）',
            optionalProfile: '入站年份（profile）',
            optionalWorkDetails: '部分作品详情（发布日期 / Kudos）',
            optionalComments: '评论收件箱',
            optionalCollected: '作品集 / 匿名作品列表',
        },
        en: {
            reportTitle: 'AO3 Annual Report',
            prev: 'Prev',
            next: 'Next',
            sharePage: 'Share',
            shareLong: 'Share',
            readingYear: 'Reading years...',
            preparing: 'Preparing...',
            readingStats: 'Reading account stats...',
            readingProfile: 'Reading profile...',
            readingWorks: 'Reading works list...',
            collectingWorks: 'Collecting work data...',
            collectingComments: 'Collecting comment data...',
            readingHistory: 'Reading history...',
            doneGenerating: 'Done. Generating report...',
            fetchingAborted: 'Fetch aborted',
            cloudGenerating: 'Generating word cloud...',
            noLogin: 'Not logged in. Please log in to AO3 first.',
            chooseYear: 'Choose a year for your report',
            onlyYear: 'Only',
            onlyYearTail: 'is available',
            confirmBtn: 'OK',
            confirmAsk: 'Start your',
            confirmTail: 'Annual Report?',
            yearRange: '(Available: ',
            yearRangeTail: ')',
            imgGenerated: 'Image generated. Preview below.',
            saveImg: 'Save Image',
            close: 'Close',
            saveHint: 'If saving fails, long-press or right-click to save',
            loadingShot: 'Loading screenshot library...',
            generatingImg: 'Generating image...',
            fallbackImg: 'Using fallback...',
            genFailed: 'Generation failed. Please retry.',
            fullReport: 'Full Report',
            refreshConfirm: 'Refetch data? Current report will be lost.',
            cloudAll: 'All',
            cloudWrite: 'Writing only',
            cloudRead: 'Reading only',
            cloudEmpty: 'No tags to display yet.',
            topSortHits: 'By Hits',
            topSortKudos: 'By Kudos',
            topSortWords: 'By Words',
            topSortComments: 'By Comments',
            noticeTitle: '❕Tips❕',
            noticeSource: 'Data Source',
            noticeAccuracy: 'Accuracy',
            noticePrivacy: 'Privacy',
            noticeOther: 'Other',
            noticeOk: 'Got it',
            noticeSourceList: [
                '· This report is generated from publicly available data on your AO3 profile. <b>Not affiliated with AO3.</b>',
                '· Fetched from: works list, reading history, comment inbox, kudos list.',
            ],
            noticeAccuracyList: [
                '· <b>AO3 was recently under maintenance, so access from mainland China depends heavily on a stable connection. With an unstable connection, data (including some years) may be missing, which is unavoidable.</b> Refresh or switch your connection and retry if numbers look off.',
                '· Data depends on AO3 page structure; official layout changes may affect accuracy.',
                '· Visit count in Reading History is recorded by AO3 and only tracks the <b>last visited date</b>, so it may differ from actual reads. Numbers may be lower for past years.',
                '· Comments and Kudos are fetched from your inbox and works. <b>If you have cleared your inbox, Comments may not be captured.</b>',
                '· Hits and Kudos are taken from your AO3 Statistics page and are <b>cumulative since publication</b>, not strictly "within this year".',
                '· Annual works follow AO3 Statistics: a work is included when a <b>new chapter was published that year</b>. A work started in 2025 and updated in 2026 appears in both years; annual words only include chapters published that year.',
            ],
            noticePrivacyList: [
                '· All data is processed locally in your browser and is never uploaded to any server. The script does not read your password or sensitive information.',
            ],
            noticeOtherList: [
                '· Fetching takes about 1–5 minutes depending on your work count and network.',
                '· Temporary progress is <b>saved automatically and can be resumed within 7 days</b>, so accidentally closing the page does not lose the whole scan.',
                '· Refetching does <b>not delete the previous report in advance</b>. The old cache is replaced only after a complete successful scan; if the update fails, the last report remains available.',
                '· AO3 rate-limit cooldowns are saved, so reopening the page shortly afterward still waits for the cooldown instead of triggering repeated 429 responses.',
                '· A cache is saved after each fetch (<b>valid for 3 days</b>). Next time you select the same year, you can reuse it and get the report instantly.',
                '· Using cache skips re-fetching works / history / comments, but <b>the Easter Egg is regenerated every time and still needs network</b>.',
                '· This report is <b>for reference and entertainment only</b>. Please do not treat it as rigorous data.',
            ],
            cacheFound: 'Cache found',
            cacheInfo: 'Fetched at',
            cacheUse: 'Use cache',
            cacheRefetch: 'Refetch',
            cacheRefetchConfirm: 'Refetch? The previous report and cache remain available until the new scan completes successfully.',
            eggChange: 'Another passage',
            eggChangeLoading: 'Picking another passage...',
            eggChangeFail: 'Failed. Please retry.',
            eggFromAnyWork: 'Randomly picked from your works of this year',
            incompleteTitle: 'The report was generated, but some optional data could not be fetched completely:',
            incompleteCacheSkipped: 'This result will not be cached, to avoid saving incomplete data. Please refresh and retry later.',
            optionalStats: 'Account statistics (statistics)',
            optionalProfile: 'Join year (profile)',
            optionalWorkDetails: 'Some work details (publication date / kudos)',
            optionalComments: 'Comment inbox',
            optionalCollected: 'Collected works / anonymous work list',
        }
    };

    const t = (k) => (I18N[LANG] && I18N[LANG][k]) || I18N.zh[k] || k;

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function applyLangToggle() {
        const btn = document.getElementById('ao3-report-lang');
        if (btn) btn.textContent = LANG === 'zh' ? 'EN' : '中';
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    // localStorage

    const CACHE_VERSION = 5;
    const CACHE_TTL = 3 * 24 * 60 * 60 * 1000;
    const PROGRESS_DB = 'ao3-report-progress-v1';
    const PROGRESS_STORE = 'sessions';
    const PROGRESS_TTL = 7 * 24 * 60 * 60 * 1000;

    function cacheKey(username, year) {
        return `ao3-report-cache-v${CACHE_VERSION}:${username}:${year}`;
    }

    function readCache(username, year) {
        try {
            const raw = localStorage.getItem(cacheKey(username, year));
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data) return null;
            if (data.version !== CACHE_VERSION) return null;
            if (data.username !== username) return null;
            if (data.targetYear !== year) return null;
            const timestamp = Number(data.timestamp);
            const age = Date.now() - timestamp;
            if (!Number.isFinite(timestamp) || age < 0 || age >= CACHE_TTL) return null;
            if (!Array.isArray(data.works) || !Array.isArray(data.history)) return null;
            if (data.stats != null && typeof data.stats !== 'object') return null;
            if (data.joinYear != null && !Number.isFinite(Number(data.joinYear))) return null;
            if (data.kudosMapByYear != null && typeof data.kudosMapByYear !== 'object') return null;
            if (data.commentMap != null && typeof data.commentMap !== 'object') return null;
            return data;
        } catch (e) {
            console.warn('[AO3 Report] 读缓存失败', e);
            return null;
        }
    }

    function readFallbackCache(username, year) {
        try {
            const raw = localStorage.getItem(cacheKey(username, year));
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data || data.version !== CACHE_VERSION || data.username !== username
                || data.targetYear !== year || !Number.isFinite(Number(data.timestamp))
                || !Array.isArray(data.works) || !Array.isArray(data.history)) return null;
            return data;
        } catch (e) {
            return null;
        }
    }

    function writeCache(username, year, payload) {
        try {
            const data = Object.assign({}, payload, {
                version: CACHE_VERSION,
                timestamp: Date.now(),
                username: username,
                targetYear: year,
            });
            localStorage.setItem(cacheKey(username, year), JSON.stringify(data));
            return true;
        } catch (e) {
            console.warn('[AO3 Report] 写缓存失败（可能是容量满了）', e);
            return false;
        }
    }

    function clearCache(username, year) {
        try {
            localStorage.removeItem(cacheKey(username, year));
        } catch (e) { /* ignore */ }
    }

    function progressKey(username, year) {
        return `${username}:${year}`;
    }

    function openProgressDb() {
        return new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                reject(new Error('IndexedDB unavailable'));
                return;
            }
            const request = window.indexedDB.open(PROGRESS_DB, 1);
            request.onupgradeneeded = () => {
                if (!request.result.objectStoreNames.contains(PROGRESS_STORE)) {
                    request.result.createObjectStore(PROGRESS_STORE);
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
        });
    }

    async function readScanProgress(username, year) {
        let db;
        try {
            db = await openProgressDb();
            const saved = await new Promise((resolve, reject) => {
                const tx = db.transaction(PROGRESS_STORE, 'readonly');
                const request = tx.objectStore(PROGRESS_STORE).get(progressKey(username, year));
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error);
            });
            if (!saved || saved.version !== CACHE_VERSION || saved.username !== username
                || saved.year !== year || !saved.data) return null;
            return Object.assign(saved, {
                expired: Date.now() - Number(saved.updatedAt || 0) > PROGRESS_TTL,
            });
        } catch (e) {
            return null;
        } finally {
            if (db) db.close();
        }
    }

    async function writeScanProgress(progress) {
        let db;
        try {
            db = await openProgressDb();
            progress.updatedAt = Date.now();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(PROGRESS_STORE, 'readwrite');
                tx.objectStore(PROGRESS_STORE).put(progress, progressKey(progress.username, progress.year));
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
            });
        } catch (e) {
            console.warn('[AO3 Report] 临时进度保存失败', e);
        } finally {
            if (db) db.close();
        }
    }

    async function clearScanProgress(username, year) {
        let db;
        try {
            db = await openProgressDb();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(PROGRESS_STORE, 'readwrite');
                tx.objectStore(PROGRESS_STORE).delete(progressKey(username, year));
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        } catch (e) { /* ignore */ } finally {
            if (db) db.close();
        }
    }

    function formatCacheTime(ts) {
        const d = new Date(ts);
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    const parseNum = (t) => {
        if (!t) return 0;
        const n = t.replace(/,/g, '').match(/\d+/);
        return n ? parseInt(n[0], 10) : 0;
    };

    const pickRandom = (arr, n) => {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy.slice(0, n);
    };

    const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];

    function timestamp() {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    }

    // 2.text tag cleaning 文本 标签

    function cleanRel(s) { return s.replace(/\s*-\s*Relationship\s*$/i, '').trim(); }
    function cleanFandom(s) { return s.replace(/\s*-\s*Fandom\s*$/i, '').trim(); }

    function isOriginalFandom(f) {
        if (/\(\d{4}\)/.test(f)) return false;
        if (/\b(19|20)\d{2}\b/.test(f)) return false;
        if (/\(\s*(TV|Movie|Anime|Manga|Game|Book|Comic)\s+\d{4}\s*\)/i.test(f)) return false;
        return true;
    }

    function isSystemTag(s) {
        const sys = [
            'Creator Chose Not To Use Archive Warnings',
            'No Archive Warnings Apply',
            'Major Character Death',
            'Graphic Depictions Of Violence',
            'Rape/Non-Con',
            'Underage',
            'No Beta We Die Like Men',
        ];
        return sys.includes(s);
    }

    // 3.user info 用户信息获取

    function getCurrentUsername() {
        for (const a of document.querySelectorAll('#greeting a[href^="/users/"]')) {
            const m = a.getAttribute('href').match(/\/users\/([^\/]+)/);
            if (m) return m[1];
        }
        const dash = document.querySelector('a[href*="/dashboard"]');
        if (dash) {
            const m = dash.getAttribute('href').match(/\/users\/([^\/]+)/);
            if (m) return m[1];
        }
        return null;
    }

    function getUserAvatar() {
        const img = document.querySelector('#greeting img, .user-avatar img, #header img.avatar');
        return img ? img.src : '';
    }

    //4.network requests 网络请求

    function isLoginOrChallengeDocument(doc, finalUrl) {
        let pathname = '';
        try {
            pathname = new URL(finalUrl, 'https://archiveofourown.org').pathname.replace(/\/+$/, '');
        } catch (e) { /* ignore */ }
        if (/^\/users\/login$/i.test(pathname)) return true;

        const loginForm = doc.querySelector(
            'form[action="/users/login"] input[type="password"], form[action="/users/login"] #password'
        );
        if (loginForm && !doc.querySelector('#greeting a[href^="/users/"]')) return true;

        const title = (doc.title || '').trim();
        if (/^(just a moment|attention required|access denied)/i.test(title)
            && doc.querySelector('#challenge-form, #challenge-running, .cf-error-details')) {
            return true;
        }
        return false;
    }

    function parseRetryAfterMs(value) {
        if (!value) return null;
        if (/^\d+$/.test(String(value).trim())) {
            return Math.max(0, parseInt(value, 10) * 1000);
        }
        const date = Date.parse(value);
        return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
    }

    function persistedCooldownUntil() {
        try {
            const until = Number(localStorage.getItem(COOLDOWN_KEY));
            if (Number.isFinite(until) && until > Date.now()) return until;
            if (until) localStorage.removeItem(COOLDOWN_KEY);
        } catch (e) { /* storage unavailable */ }
        return 0;
    }

    function persistCooldown(until) {
        try {
            localStorage.setItem(COOLDOWN_KEY, String(until));
        } catch (e) { /* in-memory timing still applies */ }
    }

    async function waitForRequestSlot() {
        let showingCooldown = false;
        for (;;) {
            const cooldown = persistedCooldownUntil();
            if (cooldown > Date.now()) {
                showingCooldown = true;
                if (NETWORK_STATUS_UI && NETWORK_STATUS_UI.wait) {
                    NETWORK_STATUS_UI.wait(
                        `AO3 还在限制请求，再歇 ${Math.ceil((cooldown - Date.now()) / 1000)} 秒就能继续`,
                        '页面先别关，可以徐徐而等之；如果一直不行，可以稍后再来或换个稳定节点。'
                    );
                }
                await sleep(Math.min(cooldown - Date.now(), 1000));
                continue;
            }
            const wait = REQUEST_NEXT_ALLOWED - Date.now();
            if (wait > 0) await sleep(wait);
            break;
        }
        if (showingCooldown && NETWORK_STATUS_UI && NETWORK_STATUS_UI.restore) {
            NETWORK_STATUS_UI.restore();
        }
    }

    function networkWaitMessage(error, delayMs, attempt, attempts) {
        const seconds = Math.max(1, Math.ceil(delayMs / 1000));
        if (Number(error && error.status) === 429) {
            return {
                line1: `AO3 暂时限制了请求，已暂停 ${seconds} 秒后重试（第 ${attempt}/${attempts} 次）`,
                line2: '请保持面板打开；若频繁出现，请稍后重试，或切换到更稳定的网络／代理节点。',
            };
        }
        if (error && error.code === 'TIMEOUT') {
            return {
                line1: `请求超时，已等待 ${seconds} 秒后重试（第 ${attempt}/${attempts} 次）`,
                line2: '可能是网络不稳定或 AO3 响应较慢；请保持页面打开，多次超时请切换网络或代理节点重试。',
            };
        }
        if (Number(error && error.status) >= 500) {
            return {
                line1: `AO3 服务器暂时异常，已等待 ${seconds} 秒后重试（第 ${attempt}/${attempts} 次）`,
                line2: '这不是你的报告数据问题，请继续等待或稍后重新生成。（大概率是AO3请求限制了，等会再给AO3一次机会吧……）',
            };
        }
        return {
            line1: `网络连接失败，已等待 ${seconds} 秒后重试（第 ${attempt}/${attempts} 次）`,
            line2: '请检查网络连接；如果正在使用代理或梯子，请切换稳定节点后继续等待或刷新网址重试。',
        };
    }

    function formatFetchFailure(error, context) {
        const status = Number(error && error.status);
        const where = context || '所需数据';
        if (status === 429) {
            return {
                title: `读取${where}时，AO3 长时间限制了请求`,
                advice: '请保持页面打开并等待一段时间后还不行再重试；如果频繁出现，请减少同时运行的 AO3 脚本，或切换到更稳定的网络／代理节点。',
            };
        }
        if (error && error.code === 'TIMEOUT') {
            return {
                title: `读取${where}超时`,
                advice: '可能是网络不稳定或 AO3 响应较慢。请检查网络；若使用代理或梯子，请切换稳定节点后重试。',
            };
        }
        if (status >= 500) {
            return {
                title: `AO3 服务器暂时异常，无法读取${where}`,
                advice: '这不是你的报告数据问题，请稍后重试（大概率是AO3请求限制了，等会再给AO3一次机会吧……）',
            };
        }
        if (status === 403 || (error && error.code === 'AUTH_OR_CHALLENGE')) {
            return {
                title: `无法访问登录后的${where}`,
                advice: '登录状态可能已经失效，或 AO3 要求重新验证。请重新登录 AO3，刷新页面后重试。',
            };
        }
        if (error && error.code === 'PAGE_STRUCTURE') {
            return {
                title: `无法识别${where}页面结构`,
                advice: '返回的不是预期页面。请刷新网页后重试；或者稍后重试/换节点梯子重试。如果持续出现，则可能是AO3 页面结构可能已经变化，可以联系作者更新脚本的页面解析规则。',
            };
        }
        return {
            title: `网络异常，无法读取${where}`,
            advice: '请检查网络连接；如果正在使用代理或梯子，请切换稳定节点，等待片刻后重试。本次不会生成不完整报告或写入缓存。',
        };
    }

    async function fetchDoc(url) {
        await waitForRequestSlot();
        const controller = new AbortController();
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, 15000);
        try {
            const res = await fetch(url, { credentials: 'include', signal: controller.signal });
            if (!res.ok) {
                const err = new Error(`HTTP ${res.status} (${url})`);
                err.status = res.status;
                err.url = url;
                err.retryAfterMs = parseRetryAfterMs(
                    res.headers && typeof res.headers.get === 'function'
                        ? res.headers.get('Retry-After')
                        : null
                );
                throw err;
            }
            const finalUrl = res.url || url;
            const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
            doc.__responseUrl = finalUrl;
            if (isLoginOrChallengeDocument(doc, finalUrl)) {
                const err = new Error(`AO3 login or anti-bot page returned for ${url}`);
                err.code = 'AUTH_OR_CHALLENGE';
                err.url = url;
                err.retryable = false;
                throw err;
            }
            return doc;
        } catch (e) {
            if (timedOut && e && e.name === 'AbortError') {
                const err = new Error(`Request timed out (${url})`);
                err.code = 'TIMEOUT';
                err.url = url;
                err.retryable = true;
                throw err;
            }
            if (e && !e.status && e.code !== 'AUTH_OR_CHALLENGE') {
                e.code = e.code || 'NETWORK';
                e.url = url;
                e.retryable = true;
            }
            throw e;
        } finally {
            clearTimeout(timer);
            REQUEST_NEXT_ALLOWED = Math.max(REQUEST_NEXT_ALLOWED, Date.now() + REQUEST_DELAY);
        }
    }

    function isRetryableFetchError(error) {
        if (cancelled || !error) return false;
        if (error.retryable === false) return false;
        const status = Number(error.status);
        if (status) {
            return status === 408 || status === 425 || status === 429 || status >= 500;
        }
        return true;
    }

    async function fetchDocWithRetry(url, attempts = 4) {
        let lastError;
        let displayedWait = false;
        for (let attempt = 1; attempt <= attempts; attempt++) {
            try {
                const doc = await fetchDoc(url);
                if (REQUEST_DELAY > REQUEST_BASE_DELAY) {
                    REQUEST_DELAY = Math.max(
                        REQUEST_BASE_DELAY,
                        Math.round(REQUEST_DELAY * 0.8)
                    );
                }
                if (displayedWait && NETWORK_STATUS_UI && NETWORK_STATUS_UI.restore) {
                    NETWORK_STATUS_UI.restore();
                }
                return doc;
            } catch (e) {
                lastError = e;
                if (Number(e.status) === 429 && attempt >= attempts) {
                    const finalDelay = e.retryAfterMs != null
                        ? Math.max(1000, e.retryAfterMs)
                        : 60000;
                    persistCooldown(Date.now() + finalDelay);
                }
                if (!isRetryableFetchError(e) || attempt >= attempts) break;
                let delay;
                if (Number(e.status) === 429) {
                    delay = e.retryAfterMs != null
                        ? Math.max(1000, e.retryAfterMs)
                        : Math.min(40000, 10000 * Math.pow(2, attempt - 1));
                    REQUEST_DELAY = Math.min(6000, Math.max(REQUEST_DELAY * 2, 3000));
                } else {
                    delay = Math.min(15000, 2000 * Math.pow(2, attempt - 1));
                }
                const cooldownUntil = Date.now() + delay;
                REQUEST_NEXT_ALLOWED = Math.max(REQUEST_NEXT_ALLOWED, cooldownUntil);
                if (Number(e.status) === 429) persistCooldown(cooldownUntil);
                const message = networkWaitMessage(e, delay, attempt, attempts);
                displayedWait = true;
                if (NETWORK_STATUS_UI && NETWORK_STATUS_UI.wait) {
                    NETWORK_STATUS_UI.wait(message.line1, message.line2);
                }
                console.warn(`[AO3 Report] ${message.line1}`, e);
                await sleep(delay);
                if (cancelled) break;
            }
        }
        throw lastError;
    }

    function loadScriptWithTimeout(url, timeout = 5000) {
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            let done = false;
            const timer = setTimeout(() => {
                if (done) return;
                done = true;
                s.remove();
                reject(new Error('timeout'));
            }, timeout);
            s.onload = () => { if (!done) { done = true; clearTimeout(timer); resolve(); } };
            s.onerror = () => { if (!done) { done = true; clearTimeout(timer); reject(new Error('error')); } };
            document.head.appendChild(s);
        });
    }

    async function tryLoadHtml2Canvas() {
        if (window.html2canvas) return true;
        const urls = [
            'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
            'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js',
            'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
        ];
        for (const u of urls) {
            try {
                await loadScriptWithTimeout(u, 5000);
                if (window.html2canvas) return true;
            } catch (e) { /* ignore */ }
        }
        return false;
    }

    //5.解析works/history/statistics/join on

    function extractTags(el) {
        const fandoms = [], relationships = [], categories = [], ratings = [], additional = [], series = [];
        try {
            el.querySelectorAll('a.tag').forEach((a) => {
                const t = a.textContent.trim();
                const href = a.getAttribute('href') || '';
                if (!href.includes('/tags/')) return;
                if (a.closest('.fandoms, li.fandoms')) {
                    const f = cleanFandom(t);
                    if (isOriginalFandom(f)) fandoms.push(f);
                }
                else if (a.closest('.relationships, li.relationships')) relationships.push(cleanRel(t));
                else if (a.closest('.category, li.category')) categories.push(t);
                else if (a.closest('.rating, li.rating')) ratings.push(t);
                else if (a.closest('.freeform, li.freeform, .additional-tags, li.additional-tags')) {
                    if (!isSystemTag(t)) additional.push(t);
                }
            });
            el.querySelectorAll('.series a, li.series a').forEach((a) => {
                const t = a.textContent.trim();
                if (t && !series.includes(t)) series.push(t);
            });
            if (categories.length === 0) {
                const txt = el.textContent || '';
                ['M/M', 'F/M', 'F/F', 'Gen', 'Multi', 'Other'].forEach((c) => {
                    if (txt.includes(c)) categories.push(c);
                });
            }
            if (ratings.length === 0) {
                const txt = el.textContent || '';
                ['General Audiences', 'Teen And Up Audiences', 'Mature', 'Explicit', 'Not Rated'].forEach((r) => {
                    if (txt.includes(r)) ratings.push(r);
                });
            }
        } catch (err) {
            console.warn('[AO3 Report] 标签提取失败', err);
            throw new Error('标签结构无法解析');
        }
        return { fandoms, relationships, categories, ratings, additional, series };
    }

    function parseWorks(doc) {
        const out = [];
        doc.querySelectorAll('li.work.blurb, li.bookmark.blurb').forEach((el) => {
            try {
                const text = (el.querySelector('.stats') || el).textContent || '';
                const titleEl = el.querySelector('h4.heading a, .header h4 a');
                const title = titleEl ? titleEl.textContent.trim() : '未知作品';
                const link = titleEl ? titleEl.href : '';
                const idMatch = link.match(/\/works\/(\d+)/);
                const workId = idMatch ? idMatch[1] : null;
                const authorEl = el.querySelector('.byline a[rel="author"], .byline a, h5.byline a');
                const author = authorEl ? authorEl.textContent.trim() : '';
                const bylineEl = el.querySelector('.byline, h5.byline');
                const bylineText = bylineEl ? bylineEl.textContent.trim() : '';
                const isAnonymous = /\bAnonymous\b/i.test(author)
                    || /\bAnonymous\b/i.test(bylineText);

                const dateEl = el.querySelector('p.datetime, .datetime, time, [datetime]');
                const dateText = dateEl ? (dateEl.getAttribute('datetime') || dateEl.textContent) : '';
                const ym = dateText.match(/(\d{4})/);
                const year = ym ? parseInt(ym[1], 10) : null;

                const tags = extractTags(el);
                const rating = tags.ratings[0] || '';
                const isMature = /Mature|Explicit|Not Rated/i.test(rating);

                const w = text.match(/Words:\s*([\d,]+)/i);
                const c = text.match(/Chapters:\s*(\d+)/i);
                const cFull = text.match(/Chapters:\s*(\d+)\/(\d+)/i);
                const k = text.match(/Kudos:\s*([\d,]+)/i);
                const m = text.match(/Comments:\s*([\d,]+)/i);
                const h = text.match(/Hits:\s*([\d,]+)/i);
                const b = text.match(/Bookmarks:\s*([\d,]+)/i);

                out.push({
                    workId, title, link, author, isAnonymous, year, dateText, rating, isMature,
                    words: w ? parseNum(w[1]) : 0,
                    chapters: c ? parseInt(c[1], 10) : 0,
                    totalChapters: cFull ? parseInt(cFull[2], 10) : 0,
                    kudos: k ? parseNum(k[1]) : 0,
                    comments: m ? parseNum(m[1]) : 0,
                    hits: h ? parseNum(h[1]) : 0,
                    bookmarks: b ? parseNum(b[1]) : 0,
                    relationships: tags.relationships,
                    fandoms: tags.fandoms,
                    categories: tags.categories,
                    additional: tags.additional,
                    series: tags.series,
                });
            } catch (err) {
                console.warn('[AO3 Report] 解析作品失败', err);
                throw new Error('works 列表中存在无法解析的作品条目');
            }
        });
        return out;
    }

    function parseHistory(doc) {
        const out = [];
        doc.querySelectorAll('li.blurb.group, li.history.blurb, li.reading.blurb').forEach((el) => {
            try {
                const t = el.textContent || '';
                const w = t.match(/Words:\s*([\d,]+)/i);
                const tags = extractTags(el);
                const rating = tags.ratings[0] || '';
                const isMature = /Mature|Explicit|Not Rated/i.test(rating);

                const titleEl = el.querySelector('h4.heading a, .header h4 a');
                const title = titleEl ? titleEl.textContent.trim() : '未知作品';
                const link = titleEl ? titleEl.href : '';
                const authorEl = el.querySelector('a[rel="author"], .byline a');
                const author = authorEl ? authorEl.textContent.trim() : '';

                let visited = 0;
                let vm = t.match(/Visited\s+([\d,]+)\s+times?/i);
                if (vm) visited = parseNum(vm[1]);
                else {
                    vm = t.match(/visited\s+([\d,]+)/i);
                    if (vm) visited = parseNum(vm[1]);
                    else visited = 1;
                }

                let lastVisitedYear = null;
                let lastVisitedText = '';
                const lvMatch = t.match(/Last visited:\s*(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
                if (lvMatch) {
                    lastVisitedYear = parseInt(lvMatch[3], 10);
                    lastVisitedText = `${lvMatch[1]} ${lvMatch[2]} ${lvMatch[3]}`;
                }

                out.push({
                    title, link, author,
                    words: w ? parseNum(w[1]) : 0,
                    rating, isMature, visited,
                    lastVisitedYear, lastVisitedText,
                    fandoms: tags.fandoms,
                    relationships: tags.relationships,
                    categories: tags.categories,
                    additional: tags.additional,
                });
            } catch (err) {
                console.warn('[AO3 Report] 解析历史失败', err);
                throw new Error('readings 列表中包含无法解析的历史条目（可能是有销号用户）');
            }
        });
        return out;
    }

    function mergeCollectedWorks(works, collected) {
        const workById = new Map(
            works.filter((w) => w.workId).map((w) => [String(w.workId), w])
        );
        collected.forEach((w) => {
            const id = w.workId ? String(w.workId) : '';
            if (id && workById.has(id)) {
                if (w.isAnonymous) workById.get(id).isAnonymous = true;
                return;
            }
            works.push(w);
            if (id) workById.set(id, w);
        });
        return works;
    }

    function parseStatistics(doc, requestedYear) {
        const result = { byYear: {}, allYears: {}, years: [], recognized: false };
        const pageText = ((doc.body && doc.body.textContent) || '').replace(/\s+/g, ' ');

        // AO3空统计页 没有作品或所选年份没有发布章节
        if (/you currently have no works posted|no works posted to the archive|no statistics|statistics (?:will|are not)|no (?:data|results?) (?:to|available)|not enough data/i.test(pageText)) {
            result.recognized = true;
            const empty = {
                Works: 0, Words: 0, Kudos: 0, 'Comment Threads': 0,
                Bookmarks: 0, Subscriptions: 0, Hits: 0,
                workIds: [], workStats: {},
            };
            if (requestedYear) result.byYear[String(requestedYear)] = empty;
            else result.allYears = empty;
            return result;
        }

        const yearNav = doc.querySelector('ol.year.actions');
        const totalsDl = doc.querySelector('dl.statistics.meta.group');
        if (yearNav || totalsDl) {
            const years = [];
            const yearItems = doc.querySelectorAll('ol.year.actions li a, ol.year.actions li .current');
            yearItems.forEach((el) => {
                const m = (el.textContent || '').trim().match(/^(\d{4})$/);
                if (m && !years.includes(m[1])) years.push(m[1]);
            });
            result.years = years.sort((a, b) => Number(b) - Number(a));

            const currentEl = doc.querySelector('ol.year.actions .current');
            const currentText = currentEl ? (currentEl.textContent || '').trim() : '';
            const currentYear = /^\d{4}$/.test(currentText) ? currentText : 'all';
            if (requestedYear && currentYear !== String(requestedYear)) {

                if (currentYear === 'all'
                    && years.length > 0
                    && !years.includes(String(requestedYear))) {
                    result.recognized = true;
                    result.byYear[String(requestedYear)] = {
                        Works: 0, Words: 0, Kudos: 0, 'Comment Threads': 0,
                        Bookmarks: 0, Subscriptions: 0, Hits: 0,
                        workIds: [], workStats: {},
                    };
                    result.selectedYear = 'all';
                    return result;
                }
                return result;
            }

            const totals = {};
            if (totalsDl) {
                const dts = Array.from(totalsDl.querySelectorAll('dt'));
                const dds = Array.from(totalsDl.querySelectorAll('dd'));
                dts.forEach((dt, i) => {
                    if (!dds[i]) return;
                    const label = (dt.textContent || '').replace(/[:：]\s*$/, '').trim();
                    const cls = ` ${(dt.getAttribute('class') || '').toLowerCase()} `;
                    let key = label;
                    if (cls.includes(' user_subscriptions ') || cls.includes(' user subscriptions ')) key = 'User Subscriptions';
                    else if (cls.includes(' kudos ')) key = 'Kudos';
                    else if (cls.includes(' comment_thread_count ') || cls.includes(' comment thread count ') || cls.includes(' comments ')) key = 'Comment Threads';
                    else if (cls.includes(' bookmarks ')) key = 'Bookmarks';
                    else if (cls.includes(' subscriptions ')) key = 'Subscriptions';
                    else if (cls.includes(' words ') || cls.includes(' word_count ') || cls.includes(' word count ')) key = 'Word Count';
                    else if (cls.includes(' hits ')) key = 'Hits';
                    totals[key] = parseNum(dds[i].textContent);
                });
            }
            const entry = {
                Works: 0,
                Words: totals['Word Count'] != null ? totals['Word Count'] : 0,
                Kudos: totals['Kudos'] != null ? totals['Kudos'] : 0,
                'Comment Threads': totals['Comment Threads'] != null ? totals['Comment Threads'] : 0,
                Bookmarks: totals['Bookmarks'] != null ? totals['Bookmarks'] : 0,
                Subscriptions: totals['Subscriptions'] != null ? totals['Subscriptions'] : 0,
                Hits: totals['Hits'] != null ? totals['Hits'] : 0,
                workIds: [],
                workStats: {},
            };

            const rows = doc.querySelectorAll('ul.statistics.index.group ul.index > li');
            rows.forEach((row) => {
                const link = row.querySelector('dt a[href*="/works/"]');
                if (!link) return;
                const idMatch = (link.getAttribute('href') || '').match(/\/works\/(\d+)/);
                if (!idMatch || entry.workStats[idMatch[1]]) return;
                const workId = idMatch[1];
                const perWork = {
                    title: (link.textContent || '').trim(),
                    words: 0,
                    hits: 0,
                    kudos: 0,
                    comments: 0,
                    bookmarks: 0,
                };
                const wordsEl = row.querySelector('dt .words');
                if (wordsEl) perWork.words = parseNum(wordsEl.textContent);
                const statsDl = row.querySelector('dl.stats');
                if (statsDl) {
                    const dts = Array.from(statsDl.querySelectorAll('dt'));
                    const dds = Array.from(statsDl.querySelectorAll('dd'));
                    dts.forEach((dt, i) => {
                        if (!dds[i]) return;
                        const label = (dt.textContent || '').replace(/[:：]\s*$/, '').trim().toLowerCase();
                        const cls = ` ${(dt.getAttribute('class') || '').toLowerCase()} `;
                        const value = parseNum(dds[i].textContent);
                        if (cls.includes(' hits ') || label === 'hits') perWork.hits = value;
                        else if (cls.includes(' kudos ') || label === 'kudos') perWork.kudos = value;
                        else if (cls.includes(' comments ') || label === 'comment threads' || label === 'comments') perWork.comments = value;
                        else if (cls.includes(' bookmarks ') || label === 'bookmarks') perWork.bookmarks = value;
                    });
                }
                entry.workIds.push(workId);
                entry.workStats[workId] = perWork;
            });
            entry.Works = entry.workIds.length;

            if (currentYear === 'all') result.allYears = entry;
            else result.byYear[currentYear] = entry;
            result.selectedYear = currentYear;
            result.recognized = true;
            return result;
        }

        const table = doc.querySelector('table');
        if (!table) return result;
        const headerCells = Array.from(table.querySelectorAll('thead th'));
        const years = headerCells.map((th) => {
            const t = th.textContent.trim();
            if (/all\s*years/i.test(t)) return 'all';
            const m = t.match(/(\d{4})/);
            return m ? m[1] : null;
        });
        if (years.length === 0) return result;
        result.recognized = true;
        table.querySelectorAll('tbody tr').forEach((tr) => {
            const labelEl = tr.querySelector('th');
            if (!labelEl) return;
            const label = labelEl.textContent.trim();
            const tds = Array.from(tr.querySelectorAll('td'));
            tds.forEach((td, i) => {
                const year = years[i];
                if (!year) return;
                const val = parseNum(td.textContent);
                if (year === 'all') result.allYears[label] = val;
                else {
                    if (!result.byYear[year]) result.byYear[year] = {};
                    result.byYear[year][label] = val;
                }
            });
        });
        return result;
    }

    function parseJoinYear(doc) {
        const text = doc.body.textContent || '';
        let m = text.match(/I joined on[:\s]*(\d{4})/i);
        if (m) return parseInt(m[1], 10);

        m = text.match(/Member since[:\s]*(\d{4})/i);
        if (m) return parseInt(m[1], 10);

        const dd = doc.querySelector('dt');
        if (dd) {
            const t = dd.textContent.match(/(\d{4})/);
            if (t) return parseInt(t[1], 10);
        }
        return null;
    }

    //6.详情页 Kudos/date/chapters

    function parseChapterIndexDates(doc) {
        const rows = doc.querySelectorAll(
            'ol.chapter.index.group > li, ol.chapter.index li, #chapter-index li, ol.index.group > li'
        );
        if (!rows || rows.length === 0) {
            const err = new Error('章节索引页结构无法识别');
            err.code = 'PAGE_STRUCTURE';
            throw err;
        }
        const dates = [];
        rows.forEach((row) => {
            const text = row.textContent || '';
            const match = text.match(/\((\d{4}-\d{2}-\d{2})\)/) || text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
            if (match) dates.push(match[1]);
        });
        if (dates.length === 0) {
            const err = new Error('章节索引页未找到章节发布日期');
            err.code = 'PAGE_STRUCTURE';
            throw err;
        }
        return dates.sort();
    }

    async function fetchWorkChapterDates(workId) {
        const url = `https://archiveofourown.org/works/${workId}/navigate`;
        const doc = await fetchDocWithRetry(url, 4);
        return parseChapterIndexDates(doc);
    }

    function parseWorkPageMetadata(doc) {
        const root = doc.querySelector('.work.meta.group') || doc.querySelector('#main') || doc.body;
        const tags = extractTags(root);
        const rating = tags.ratings[0] || '';
        return {
            rating,
            isMature: /Mature|Explicit|Not Rated/i.test(rating),
            relationships: tags.relationships,
            fandoms: tags.fandoms,
            categories: tags.categories,
            additional: tags.additional,
            series: tags.series,
        };
    }

    async function fetchWorkDetails(url) {
        const doc = await fetchDocWithRetry(url, 4);
        if (!doc.querySelector('#workskin, .work.meta.group, #main.works-show, #chapter_index, dd.chapters')) {
            const err = new Error(`作品详情页结构无法识别: ${url}`);
            err.code = 'PAGE_STRUCTURE';
            throw err;
        }
        const result = {
            kudosNames: [],
            publishedDate: '',
            chapterLinks: [],
            chapters: null,
            totalChapters: null,
            completed: false,
            metadata: parseWorkPageMetadata(doc),
        };

        let kudosBlock = doc.getElementById('kudos');
        if (!kudosBlock || !kudosBlock.querySelector('a[href*="/users/"]')) {
            kudosBlock = doc.querySelector('p.kudos, span.kudos, div.kudos');
        }
        if (!kudosBlock || !kudosBlock.querySelector('a[href*="/users/"]')) {
            const paras = doc.querySelectorAll('p');
            for (const p of paras) {
                if ((p.textContent || '').indexOf('left kudos on this work') !== -1) {
                    kudosBlock = p;
                    break;
                }
            }
        }
        if (kudosBlock) {
            const seenK = {};
            kudosBlock.querySelectorAll('a[href*="/users/"]').forEach((a) => {
                const n = (a.textContent || '').trim();
                if (!n || n.length > 64) return;
                if (seenK[n]) return;
                seenK[n] = true;
                result.kudosNames.push(n);
            });
        }

        const metaText = (doc.querySelector('.work.meta.group') || doc.body).textContent || '';
        const pubMatch = metaText.match(/Published[:\s]*(\d{4}-\d{2}-\d{2})/);
        if (pubMatch) result.publishedDate = pubMatch[1];
        result.completed = /Completed[:\s]*\d{4}-\d{2}-\d{2}/i.test(metaText);
        const chaptersEl = doc.querySelector('dd.chapters');
        const chaptersMatch = ((chaptersEl && chaptersEl.textContent) || '').match(/(\d+)\s*\/\s*(\d+)/);
        if (chaptersMatch) {
            result.chapters = parseInt(chaptersMatch[1], 10);
            result.totalChapters = parseInt(chaptersMatch[2], 10);
        }

        doc.querySelectorAll('#chapter_index option, select#selected_id option').forEach((opt) => {
            const v = opt.getAttribute('value');
            if (!v) return;
            let fullUrl;
            if (/^https?:/.test(v)) fullUrl = v;
            else if (/^\d+$/.test(v)) fullUrl = `https://archiveofourown.org/works/${url.match(/\/works\/(\d+)/)?.[1]}/chapters/${v}`;
            else fullUrl = `https://archiveofourown.org${v.startsWith('/') ? '' : '/'}${v}`;
            if (fullUrl) result.chapterLinks.push(fullUrl);
        });

        return result;
    }

    async function fetchChapterParagraphs(url) {
        const doc = await fetchDocWithRetry(url, 4);
        const container = doc.querySelector('#chapters .userstuff, #chapters, div.chapter .userstuff');
        if (!container) {
            const err = new Error(`章节正文结构无法识别: ${url}`);
            err.code = 'PAGE_STRUCTURE';
            throw err;
        }
        const paras = [];
        container.querySelectorAll('p').forEach((p) => {
            const txt = (p.textContent || '').replace(/\s+/g, ' ').trim();
            if (txt) paras.push(txt);
        });
        return paras;
    }

    //7.评论抓取

    function parseAgoToDays(text) {
        let m = text.match(/(\d+)\s+days?\s+ago/i);
        if (m) return parseInt(m[1], 10);
        m = text.match(/(\d+)\s+months?\s+ago/i);
        if (m) return parseInt(m[1], 10) * 30;
        m = text.match(/(\d+)\s+years?\s+ago/i);
        if (m) return parseInt(m[1], 10) * 365;
        m = text.match(/(\d+)\s+hours?\s+ago/i);
        if (m) return 0;
        m = text.match(/(\d+)\s+minutes?\s+ago/i);
        if (m) return 0;
        return null;
    }

    function daysSince(date) {
        const now = new Date();
        return Math.floor((now - date) / (1000 * 60 * 60 * 24));
    }

    function getNextPageUrl(doc, currentUrl, currentPage) {
        const next = doc.querySelector('a.next_page, a.next, li.next a, a[rel="next"]');
        if (!next) return null;
        const href = next.getAttribute('href');
        if (href && href !== '#') {
            try {
                const resolved = new URL(href, currentUrl);
                resolved.hash = '';
                return resolved.href;
            } catch (e) { /* use generated page URL */ }
        }
        const fallback = new URL(currentUrl);
        fallback.searchParams.set('page', String(currentPage + 1));
        fallback.hash = '';
        return fallback.href;
    }

    function isConfirmedEmptyListingPage(doc, label) {
        const text = ((doc.body && doc.body.textContent) || '').replace(/\s+/g, ' ');
        if (label === 'inbox') {
            if (/no (?:messages?|comments?|items?).{0,20}(?:found|yet)|no (?:messages?|comments?) (?:in|are|were)|(?:inbox|messages?).{0,20}(?:is|are) empty|you (?:have no|do not have any) (?:messages?|comments?)/i.test(text)) {
                return true;
            }
            const containers = doc.querySelectorAll(
                '#inbox ol.index.group, #inbox ul.index.group, ol.comment.index.group, ol.messages.index.group'
            );
            for (const list of containers) {
                if (list.children.length === 0) return true;
            }
            return false;
        }
        if (/no (?:works?|results?|history|readings?|items?).{0,20}(?:found|yet)|(?:hasn['’]t|has not|doesn['’]t have|does not have) any (?:works?|history|readings?)|no (?:reading )?history (?:found|available)|there are no (?:works?|results?|history|readings?)/i.test(text)) {
            return true;
        }

        const selectors = label === 'works'
            ? 'ol.work.index, ol.works.index, ol.index.group, #works-index'
            : 'ol.reading.index, ol.readings.index, ol.work.index, ol.index.group, #user-readings';
        const containers = doc.querySelectorAll(selectors);
        for (const list of containers) {
            if (list.children.length === 0) return true;
        }
        return false;
    }

    function isHistoryDisabledPage(doc, username) {
        if (doc.querySelector('#main .error, .flash.error')) return false;
        let pathname = '';
        try {
            pathname = new URL(doc.__responseUrl || '', 'https://archiveofourown.org')
                .pathname.replace(/\/+$/, '');
        } catch (e) { /* ignore */ }
        const preferences = `/users/${encodeURIComponent(username)}/preferences`;
        const onPreferences = pathname === preferences;
        const checkbox = doc.querySelector(
            '#main input#preference_history_enabled[type="checkbox"], #main input[name="preference[history_enabled]"][type="checkbox"]'
        );
        const heading = (doc.querySelector('#main h2.heading')?.textContent || '').trim();
        const notice = (
            doc.querySelector('.flash.notice, #main .notice, .flash.error')?.textContent || ''
        ).trim();
        if (checkbox && onPreferences) return !checkbox.checked;
        return !!checkbox && !checkbox.checked
            && (onPreferences || /preferences/i.test(heading))
            && /history[^.]{0,40}(?:disabled|turned off|关闭|未开启)/i.test(notice);
    }

    async function fetchInboxCommenters(base, username, onProgress) {
        const commentMap = {};

        const dStart = daysSince(new Date(TARGET_YEAR, 0, 1));
        const dEnd = daysSince(new Date(TARGET_YEAR, 11, 31));

        let page = 1;
        let currentUrl = `${base}/inbox?page=1`;
        const visitedUrls = new Set([currentUrl]);
        while (page <= 200) {
            if (cancelled) break;
            onProgress && onProgress(page, Object.keys(commentMap).length);
            let doc;
            try {
                doc = await fetchDocWithRetry(currentUrl, 4);
            } catch (e) {
                const err = new Error(`评论收件箱第 ${page} 页读取失败`);
                err.cause = e;
                throw err;
            }

            const items = doc.querySelectorAll('li.comment, #inbox li, .inbox li');
            const nextUrl = getNextPageUrl(doc, currentUrl, page);
            if (items.length === 0) {
                if (page > 1 || nextUrl || !isConfirmedEmptyListingPage(doc, 'inbox')) {
                    const err = new Error(`评论收件箱第 ${page} 页结构无法识别`);
                    err.code = 'PAGE_STRUCTURE';
                    throw err;
                }
                break;
            }
            let found = 0;
            let hitOldComment = false;

            items.forEach((item) => {
                const heading = item.querySelector('h4.heading');
                if (!heading) return;

                const itemText = item.textContent || '';
                const daysAgo = parseAgoToDays(itemText);

                if (daysAgo !== null) {
                    if (daysAgo > dStart + 5) return;
                    if (daysAgo < dEnd - 5) {
                        hitOldComment = true;
                        return;
                    }
                }

                const a = heading.querySelector('a[href*="/users/"]');
                if (!a) return;
                const href = a.getAttribute('href') || '';
                const m = href.match(/\/users\/([^\/]+)/);
                if (!m) return;
                const name = decodeURIComponent(m[1]);
                if (!name || name === username) return;
                commentMap[name] = (commentMap[name] || 0) + 1;
                found++;
            });

            if (hitOldComment) break;
            if (!nextUrl) break;
            if (page >= 200) throw new Error('评论收件箱超过 200 页，已中止以避免返回不完整数据');
            if (visitedUrls.has(nextUrl)) throw new Error('评论收件箱分页链接发生循环，已中止以避免重复抓取');
            visitedUrls.add(nextUrl);
            currentUrl = nextUrl;
            page++;
            await sleep(1000);
        }
        return commentMap;
    }

    // 8.分页抓取

    async function fetchAllPages(baseUrl, parser, label, onProgress, checkpoint, precheck) {
        const all = [];
        let page = 1;
        let currentUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}page=1`;
        const visitedUrls = new Set([currentUrl]);
        let savedPages = checkpoint && checkpoint.pages ? checkpoint.pages : null;
        let useSavedPages = !!(savedPages && savedPages[1]);

        while (page <= MAX_LIST_PAGES) {
            if (cancelled) throw new Error('cancelled');
            onProgress && onProgress(label, page, all.length);

            let items;
            let nextUrl;
            let fetched = false;
            let doc = null;
            const reusable = useSavedPages && page > 1 && savedPages[page]
                && savedPages[page].nextUrl != null
                ? savedPages[page]
                : null;
            if (reusable) {
                items = reusable.items;
                nextUrl = reusable.nextUrl;
            } else {
                try {
                    doc = await fetchDocWithRetry(currentUrl, 4);
                } catch (e) {
                    const err = new Error(`${label} 第 ${page} 页读取失败`);
                    err.cause = e;
                    err.page = page;
                    err.status = e && e.status;
                    err.code = e && e.code;
                    err.retryAfterMs = e && e.retryAfterMs;
                    throw err;
                }
                fetched = true;
                if (page === 1 && precheck) {
                    const checked = precheck(doc);
                    if (checked) return checked;
                }
                items = parser(doc);
                nextUrl = getNextPageUrl(doc, currentUrl, page);
                if (page === 1 && useSavedPages && savedPages[1]) {
                    if (JSON.stringify(items) !== JSON.stringify(savedPages[1].items)) {
                        useSavedPages = false;
                        savedPages = null;
                        if (checkpoint && checkpoint.clear) await checkpoint.clear();
                    }
                }
            }
            if (items.length === 0) {
                if (page > 1 || nextUrl || !isConfirmedEmptyListingPage(doc, label)) {
                    const err = new Error(`${label} 第 ${page} 页结构无法识别，未将该页视为空数据`);
                    err.code = 'PAGE_STRUCTURE';
                    err.page = page;
                    throw err;
                }
                return all;
            }
            all.push(...items);
            if (fetched && checkpoint && checkpoint.save) {
                await checkpoint.save(page, { items, nextUrl });
            }

            if (!nextUrl) return all;
            if (page >= MAX_LIST_PAGES) {
                throw new Error(`${label} 超过 ${MAX_LIST_PAGES} 页，已中止以避免返回不完整数据`);
            }
            if (visitedUrls.has(nextUrl)) throw new Error(`${label} 分页链接发生循环，已中止以避免重复抓取`);
            visitedUrls.add(nextUrl);
            currentUrl = nextUrl;
            page++;
            await sleep(1000);
        }
        return all;
    }

    //9.书籍/时间事件/碎碎念

    const BOOKS = [
        { name: '西游记', words: 865000 },
        { name: '百年孤独', words: 262000 },
        { name: '巴黎圣母院', words: 450000 },
        { name: '飘', words: 900000 },
        { name: '边城', words: 221000 },
        { name: '活着', words: 92000 },
        { name: '平凡的世界', words: 1000000 },
        { name: '白夜行', words: 474000 },
        { name: '朝花夕拾', words: 122000 },
        { name: '我与地坛', words: 130000 },
        { name: '傲慢与偏见', words: 234000 },
        { name: '月亮与六便士', words: 123000 },
        { name: '小王子', words: 100000 },
        { name: '挪威的森林', words: 206000 },
        { name: '追风筝的人', words: 226000 },
    ];

    const TIME_EVENTS = [
        { verb: '看了', unit: '次日出', minutes: 8 },
        { verb: '听了', unit: '首歌', minutes: 3.5 },
        { verb: '泡了', unit: '杯茶', minutes: 3 },
        { verb: '发了', unit: '次呆', minutes: 10 },
        { verb: '走了', unit: '公里', minutes: 12 },
        { verb: '通了', unit: '次宵', minutes: 360 },
        { verb: '看了', unit: '场电影', minutes: 120 },
        { verb: '做了', unit: '次健身', minutes: 45 },
        { verb: '打了', unit: '局游戏', minutes: 30 },
        { verb: '通勤了', unit: '次', minutes: 40 },
    ];

    const MURMURS = {
        welcome: [
            '又一年过去了 不知道 AO3 陪你度过了多少时间呢？',
            '时间过得真快 快到你还没来得及填坑',
            '这一年你来了多少次 只有你和服务器知道',
            '一年一报告 今年你又在这里留下了什么？',
            '又到了翻旧账的时候 你准备好了吗？',
            '这一年你在这里哭过笑过骂过 现在一起回头看看',
        ],
        carHigh: [
            '看来你这一年当了不少次司机呢 不是在开车 就是在开车的路上',
            '车钥匙几乎没离手 油门踩得很稳',
            '这一年的方向盘 你握得很紧 车不离手啊',
            '别人喜欢纯爱 你喜欢纯做爱…（？',
            '你的车技已经到了可以开班教学的程度',
            '车速稳定 从未减速 乘客表示很满意',
            '同人圈的秋名山车神 就是你了',
        ],
        carMid: [
            '偶尔也开开车 整体还是把持住了',
            '车速不快 点火不熄火 可真有你的',
            '一半烟火 一半灭火 明年可不许这样了哈！',
            '车不多 但每一辆都是精品',
        ],
        carLow: [
            '写得比较含蓄 车钥匙揣兜里没怎么用',
            '这一年你主要写的是感情 身体什么的那都上一边去',
            '清清淡淡也是种风格',
            '车虽不多 但你也不是完全没想法（对吧',
            '含蓄也是一种美德',
            '车少 但每一辆都恰到好处',
        ],
        carZero: [
            '一辆车都没开 方向盘都没摸过',
            '纯爱战士 鉴定完毕',
            '这一年你走的是清水路线',
            '这一年你把是车钥匙弄丢了？要不找找看？',
            '清水出芙蓉 天然去雕饰 说的就是你',
        ],
        completeHigh: [
            '完结率惊人 你是个有坑必填的人',
            '开一篇结一篇 手速与责任感并存',
            '你的坑品极好 读者可以放心追了',
            '有始有终 这一年你做得非常好',
            '读者追你的文 从来不用担心断更',
        ],
        completeMid: [
            '一半以上的坑都填上了 很不错了',
            '虽然偶尔鸽 但总体还是很靠谱的',
            '有坑有填 节奏刚刚好',
            '坑填了一半 剩下的一半交给明年',
        ],
        completeLow: [
            '坑比填的多 不过至少还在写',
            '开坑一时爽 填坑火葬场 你依然还在坚持',
            '虽然坑多 但每一个都是心血',
            '我知道你不是不填坑 你只是需要一点时间和一点灵感',
            '开坑一时爽 一直开坑一直爽',
            '挖坑容易填坑难 这一年你深有体会',
        ],
        completeVeryLow: [
            '这一年开坑无数 填坑寥寥 明年还得加油呐',
            '坑的深度大概可以养鱼了',
            '明年争取多填几个 别再开新坑了 骗你的 我继续挖坑 ',
            '你的坑可以开发成一个地质公园',
            '读者看你新坑的第一反应 大概是"又来？"',
            '你是个优秀的挖坑人 但填坑这件事 我们再聊聊',
        ],
        noWorks: [
            '这一年你没有开新坑 也许是在蓄力 也许是在休息 也许是天气 也许是运气 也许是因为有人不放弃…',
            '没写新作品没关系 但这并不影响你在别人的故事里旅行',
            '不写也没关系 AO3 永远欢迎你回来',
            '也许你在酝酿一部大作 我们明年再看',
        ],
        harvestHigh: [
            '这一年你的作品反响很不错 数据不会说谎',
            '你的故事被很多人看到了 恭喜',
            '收获满满 继续保持这个节奏',
            '评论区热闹 点赞数亮眼 你值得',
        ],
        harvestMid: [
            '数据不好不坏 但喜欢你的人一直都在',
            '反响平稳 故事自有它的读者',
            '不算爆款 但也不算冷门 刚刚好',
        ],
        harvestLow: [
            '数据虽然不算亮眼 但有人也能够共鸣你',
            '也许故事还没被更多人看到 这都不重要 写完就已经很棒了',
            '对于你来说 写下来就是一种收获',
            '哪怕只有一个人喜欢 这篇也值了',
        ],
        harvestNoWorks: [
            '今年没写新作品 收获记录是空白的 明年继续努力吧',
            '没有新作品 所以也没有新的数据 休息也是一种选择',
            '没产出 但也没欠债 挺好的',
        ],
        noHarvest: [
            '这一年你的作品还没有迎来它的读者 但故事本身完整就是一种幸福',
            '没人点赞不代表没人看 只是他们还没来得及欣赏',
            '没有掌声的舞台 也可以好好演完',
            '冷门不等于不好 只是还没遇到对的人',
        ],
        topWorksHigh: [
            '这几篇是你今年的代表作 也是大家和你的初遇',
            '你的作品里有几篇真的飞得很高 还有冷门的风险吗',
            '这些作品是你的代表作 亦是读者的心头好',
            '这几篇 值得单独拿出来再看一遍',
        ],
        topWorksLow: [
            '排名只是数字 写的时候开心才是真切的',
            '每一个高光时刻都值得记录下来',
            '没有大红大紫 但每一篇都等着被人发现',
        ],
        kudosHigh: [
            '你的赞阅指数相当高 说明点进来的人几乎都留了 Kudos 呢',
            '来的人几乎都没空手走呢！可以说是质量很高了',
            '你的读者很舍得点赞喔 建议多产点回报大家（好吗好的',
        ],
        kudosMid: [
            '赞阅指数中规中矩 喜欢你的人也不算少',
            '有人默默看完 也有人留下 Kudos',
            '数据相当平稳 怎么不算"稳稳的幸福"呢 ',
        ],
        kudosLow: [
            '点赞的人不算多 能读到这里的一定是真爱',
            '数字不亮眼不重要 故事有重量有温度才重要',
            '写给自己看的故事 kudos什么的 who cares?!',
        ],
        ratioEmpty: [
            '作品还不够多 今年的赞阅指数榜单先空着',
            '上榜门槛是 Hits ≥ 150 你还在路上～',
        ],
        genderHigh: [
            '你的口味藏不住了 一类独大',
            '你在某一类上的偏好非常集中 一眼就能看出来',
            '某个分类占了绝对优势哦',
            '你的口味非常专一呢',
        ],
        genderMixed: [
            '你什么都尝试一点 分类分布比较均衡',
            '你的口味挺广的 各类都有涉猎',
            '没有特别偏好的分类 均衡发展',
            '你不挑食 各类都吃得下',
            '均衡发展 什么都来一点 这才是全能选手吗',
        ],
        cloud: [
            '这些词是你这一年的坐标',
            '字越大 说明你越常想起 TA  挂念 TA',
            '你的年度地图上 这几块最闪耀',
            '这些词语就像闪亮的星 标记出了你这一年的天空',
        ],
        readHigh: [
            '这一年你读得很多 饭量惊人',
            '哇塞读了这么多 你的眼睛大概很忙吧',
            '此人可真爱读书呀 可见你一定从中获得了许多快乐吧',
            '这一年你没少在别人的故事里旅行',
        ],
        readLow: [
            '这一年你读得不算多 但每一篇都算数',
            '慢慢读也是对作品的一种尊重',
            '读得少 但也许每一篇都印在心里',
            '不贪多 只求精 你是个品味型读者',
        ],
        readEmpty: [
            '这一年你几乎没有阅读记录 也许你太忙了？努力的同时也别忘了给自己放个假～',
            '今年虽然没怎么吃饭 但也没怎么做饭…开玩笑的 当然是好好休息最重要',
            '这一年你的阅读记录是空白的 但你的生活也许很精彩',
        ],
        yesHigh: [
            '这么多次 Yes, Continue 看来你今年胃口很好呢',
            '哇哦 r18没少看 成年人的快乐你都懂 未成年人…速速退下学习去吧',
            '你点 Yes, Continue 的手速 可以去抢演唱会门票了',
            '喂喂喂！是不是对老己太好了点？！',
            '别人问你读的什么书 你说——小黄书…',
            '这一年 Yes, Continue 已经成为你的肌肉记忆',
            '你的快乐就是如此简单 一句话 一个按钮',
            '你敢把你今年看的东西读给家人听吗(´･_･`)',
            '你今年的阅读记录 有点不健康（褒义',
        ],
        yesLow: [
            'Yes, Continue 点得不多 但你每一次都是认真的',
            '看得不多 但你小子看得可真精啊',
            '看来你今年比较喜欢纯爱风格呢',
            '你今年看的东西 大概都能在你爸妈面前读一遍 哦此爸妈非彼爸妈哈',
        ],
        bookmark: [
            '收藏夹是你的私人图书馆',
            '你收藏的每一篇 都是你不想忘记的故事',
            '收藏这种行为 本身就是一种夸奖',
        ],
        reread: [
            '有些故事你翻了很多遍 它一定有它的道理',
            '反复回看 是因为第一次没看够',
            '能让你重读的故事 才是真正喜欢的故事',
            '再看一次 是否依旧觉得惊艳呢',
            '重读是最高级的喜欢',
        ],
        cpSummaryWrite: [
            '这一年 你把 TA 们写进了自己的故事里',
            '这一年 你在 TA 们身上花了最多的笔墨',
            '这一年 为 TA 们 你敲下了最多的字',
            '这一年 你反复回到 TA 们身边',
            '这一年 你是 TA 们的产粮太太',
        ],
        cpSummaryRead: [
            '这一年 你在 TA 们的故事里待了很久',
            '这一年 TA 们是你这一年感受得最多的人',
            '这一年 为 TA 们 你付出了最多的目光',
            '这一年 TA们的故事你读过一遍又一遍',
            '这一年 TA 们是你深夜还在追的家产',
            '这一年 你经历了 TA 们无数次幸福时刻',
            '这一年 你为 TA 们流下了最多的泪水 当然也可能是别的',
        ],
        easterEggOpening: [
            '这是你今年写过的一段话',
            '翻回今年写下的字 随机抽了一些给你看看',
            '你今年写下的字 我们偷偷帮你记录了一段',
            '打开你今年的作品 挑了一段放在这里',
            '这段话 也许是你今年某一个深夜写下的',
            '翻旧账时间到 来看看你写过的其中一段吧',
        ],
        easterEggEnding: [
            '这段话只是你作品里微乎其微的一段 但每一个字都是你亲手写的 这样便弥足珍贵',
            '你可能已经忘了它 但它还在这里等你回来宠溺它',
            '当时写下这段的时候 你在想什么呢 你对这对cp的感情又是怎样的呢',
            '这一年你写了很多字 这段是其中一段 有缘的是 它现在又回到你眼前了',
            '你看 你写下的东西是不会消失的 它们都被记录在这里 等你想念了 就回来看看',
            '也许你自己都不记得写过这一段了 但它可是记得你哦 亲爱的产出大大 赋予它生命的你',
            '这段话在 AO3 上安静地待了很久 今天终于重见天日 你是否记得它呢',
            '写的时候可能轻而易举 如今回头看会不会有一些别样的情愫呢',
            '还记得这对cp吗 你曾经宠幸过TA们 现在呢',
            '写的时候也没想到吧 这段文字会以这样的形式再次出现在你眼前',
            '无论你现在对这段话是怎样的想法 它都是你这一年的一部分',
            '这段话 是你留给自己的礼物 也是留给读者的惊喜',
        ],
        summaryWriteHigh: [
            '这一年你写比读多 是个纯粹的创作者',
            '你把大部分时间放在了键盘上 读赶不上写',
            '你的产出比你的输入还多 全靠一腔热爱 这就是伟大的同人女吗 牛逼！',
            '这一年你是输出型选手 故事一个接一个 真是个大厨呢！',
            '别人在吃饭 你在做饭 这一年你是真的能干',
        ],
        summaryBalanced: [
            '这一年你有读有写 既喂饱了别人 也喂饱了自己',
            '一边写一边读 你过得非常完整',
            '你既在别人的故事里旅行 也在自己的故事里盖房子',
            '写和读都不亏待 这一年很圆满',
            '你既吃到了好的 也做出了好的 很是充实',
        ],
        summaryReadHigh: [
            '这一年你读得比写得多 是个认真吃饭的人',
            '你读的故事比写的多 但每个写下的字都组成了这一年的你',
            '你把大部分时间交给了别人的故事 何尝不是一种浪漫',
            '这一年你主要是读者 与此同时 你的故事还在等你',
            '你是个认真的读者 也许明年会变成认真的作者',
            '你今年吃得很饱 但也没忘了自己还有锅没刷',
        ],
        summaryNoWorks: [
            '这一年你主要作为读者出现 明年也许可以试着写点什么',
            '今年你在 AO3 是个安静的旅人 翻过很多页 写下的却很少',
            '没有新作品的一年 那就蓄力明年再出发吧',
            '今年你没有开新坑 但你读过的故事可不少',
        ],
        numberSummary: [
            '这一年 你在 AO3 上留下了这些',
            '这些数字 是你这一年的足迹',
            '数据不会说谎 它们拼出了你这一年的模样。',
            '每一个数字背后 都是你度过的那些夜晚',
            '这些数字 就是你在 AO3 的一年',
        ],
    };

    //10. 报告数据

    function buildReport(username, works, history, bookmarkCount, stats, joinYear, kudosMapByYear, commentMap) {
        const yStats = (stats && stats.byYear && stats.byYear[String(TARGET_YEAR)]) || {};
        const activeWorkIds = Array.isArray(yStats.workIds) ? new Set(yStats.workIds.map(String)) : null;
        const selectedYearWorks = activeWorkIds
            ? works.filter((w) => w.workId && activeWorkIds.has(String(w.workId)))
            : works.filter((w) => w.year === TARGET_YEAR);
        const yearWorks = selectedYearWorks.map((w) => {
            const statsWork = yStats.workStats && w.workId ? yStats.workStats[String(w.workId)] : null;
            return Object.assign({}, w, statsWork ? {
                words: statsWork.words,
                hits: statsWork.hits,
                kudos: statsWork.kudos,
                comments: statsWork.comments,
                bookmarks: statsWork.bookmarks,
            } : {}, {
                chapters: w.annualChapters || 0,
                publishedDate: w.firstAnnualChapterDate || w.publishedDate || '',
            });
        });
        const yearHistory = history.filter((h) =>
            h.lastVisitedYear === null || h.lastVisitedYear === TARGET_YEAR
        );

        const lastYearStats = (stats && stats.byYear && stats.byYear[String(TARGET_YEAR - 1)]) || {};

        const totalWorks = yStats['Works'] != null ? yStats['Works'] : yearWorks.length;
        const totalWords = yStats['Words'] != null ? yStats['Words'] : yearWorks.reduce((s, w) => s + w.words, 0);
        const totalKudos = yStats['Kudos'] != null ? yStats['Kudos'] : yearWorks.reduce((s, w) => s + w.kudos, 0);
        const totalComments = yStats['Comment Threads'] != null ? yStats['Comment Threads']
            : yStats['Comments'] != null ? yStats['Comments']
            : yearWorks.reduce((s, w) => s + w.comments, 0);
        const totalBookmarks = yStats['Bookmarks'] != null ? yStats['Bookmarks'] : yearWorks.reduce((s, w) => s + w.bookmarks, 0);
        const totalHits = yStats['Hits'] != null ? yStats['Hits'] : yearWorks.reduce((s, w) => s + w.hits, 0);
        const subscriptions = yStats['Subscriptions'] != null ? yStats['Subscriptions'] : 0;

        const totalChapters = selectedYearWorks.reduce((s, w) => s + (w.annualChapters || 0), 0);
        const completedWorks = selectedYearWorks.filter((w) => w.completedInYear).length;
        const anonymousWorkCount = yearWorks.filter((w) => w.isAnonymous).length;
        const avgWordsPerChapter = totalChapters ? Math.round(totalWords / totalChapters) : 0;
        const updateDateSet = new Set();
        selectedYearWorks.forEach((w) => {
            (w.annualChapterDates || []).forEach((date) => updateDateSet.add(date));
        });
        const updateDays = updateDateSet.size;
        const longestUpdateSpan = selectedYearWorks
            .filter((w) => w.annualUpdateSpanDays > 0 && w.firstAnnualChapterDate && w.lastAnnualChapterDate)
            .sort((a, b) => b.annualUpdateSpanDays - a.annualUpdateSpanDays)[0] || null;

        const firstYear = joinYear;
        const yearsOnAO3 = firstYear ? TARGET_YEAR - firstYear + 1 : null;

        const matureCount = yearWorks.filter((w) => w.isMature).length;
        const matureRatio = totalWorks ? matureCount / totalWorks : 0;
        const completeRatio = totalWorks ? completedWorks / totalWorks : 0;

        const mostPopular = yearWorks.slice().sort((a, b) => b.kudos - a.kudos)[0] || null;
        const longestWork = yearWorks.slice().sort((a, b) => b.words - a.words)[0] || null;

        const firstWork = yearWorks
            .filter((w) => w.publishedDate)
            .sort((a, b) => new Date(a.publishedDate) - new Date(b.publishedDate))[0]
            || yearWorks.filter((w) => w.dateText).sort((a, b) => new Date(a.dateText) - new Date(b.dateText))[0]
            || null;

        const topHits = yearWorks.slice().sort((a, b) => b.hits - a.hits).slice(0, 5);

        const topRatio = yearWorks
            .filter((w) => w.hits >= 150)
            .map((w) => {
                const eff = w.hits / Math.sqrt(Math.max(w.chapters, 1));
                return {
                    title: w.title,
                    link: w.link,
                    ratio: w.kudos / Math.max(eff, 1),
                    kudos: w.kudos,
                    hits: w.hits,
                    chapters: w.chapters,
                };
            })
            .sort((a, b) => b.ratio - a.ratio)
            .slice(0, 5);

        const avgChapters = totalWorks ? totalChapters / totalWorks : 1;
        const effectiveTotalHits = totalHits / Math.sqrt(Math.max(avgChapters, 1));
        const totalRatio = totalKudos / Math.max(effectiveTotalHits, 1);

        const cpCount = {}, cpWords = {}, cpWorks = {};
        yearWorks.forEach((w) => {
            w.relationships.forEach((rel) => {
                cpCount[rel] = (cpCount[rel] || 0) + 1;
                cpWords[rel] = (cpWords[rel] || 0) + w.words;
                cpWorks[rel] = (cpWorks[rel] || 0) + 1;
            });
        });
        let topCP = null, topCPCount = 0, topCPWords = 0, topCPWorks = 0;
        for (const [cp, cnt] of Object.entries(cpCount)) {
            if (cnt > topCPCount) {
                topCP = cp; topCPCount = cnt;
                topCPWords = cpWords[cp]; topCPWorks = cpWorks[cp];
            }
        }

        const cpAllCount = {};
        const cpWriteCount = {}, cpWriteWords = {};
        const cpReadCount = {}, cpReadWords = {};
        yearWorks.forEach((w) => {
            w.relationships.forEach((rel) => {
                cpWriteCount[rel] = (cpWriteCount[rel] || 0) + 1;
                cpWriteWords[rel] = (cpWriteWords[rel] || 0) + w.words;
                cpAllCount[rel] = (cpAllCount[rel] || 0) + 1;
            });
        });
        yearHistory.forEach((h) => {
            h.relationships.forEach((rel) => {
                cpReadCount[rel] = (cpReadCount[rel] || 0) + 1;
                cpReadWords[rel] = (cpReadWords[rel] || 0) + h.words;
                cpAllCount[rel] = (cpAllCount[rel] || 0) + 1;
            });
        });
        let cpTop = null, cpTopTotal = 0;
        for (const [cp, cnt] of Object.entries(cpAllCount)) {
            if (cnt > cpTopTotal) {
                cpTop = cp; cpTopTotal = cnt;
            }
        }
        const cpSummary = cpTop ? {
            cp: cpTop,
            writeWorks: cpWriteCount[cpTop] || 0,
            writeWords: cpWriteWords[cpTop] || 0,
            readWorks: cpReadCount[cpTop] || 0,
            readWords: cpReadWords[cpTop] || 0,
        } : null;

        const cpDetails = {};
        const ensureCP = (name) => {
            if (!cpDetails[name]) {
                cpDetails[name] = {
                    name: name,
                    writeMap: {},
                    readMap: {},
                    writeWorks: [],
                    readWorks: [],
                };
            }
            return cpDetails[name];
        };
        yearWorks.forEach((w) => {
            const key = w.workId ? `work:${w.workId}` : (w.link || `write:${w.title}`);
            new Set(w.relationships || []).forEach((rel) => {
                const detail = ensureCP(rel);
                if (!detail.writeMap[key]) {
                    detail.writeMap[key] = {
                        id: key,
                        title: w.title || '未知作品',
                        link: w.link || '',
                        words: w.words || 0,
                        isAnonymous: !!w.isAnonymous,
                    };
                }
            });
        });
        yearHistory.forEach((h) => {
            const idMatch = (h.link || '').match(/\/works\/(\d+)/);
            const key = idMatch ? `work:${idMatch[1]}` : `read:${h.title}:${h.author || ''}`;
            new Set(h.relationships || []).forEach((rel) => {
                const detail = ensureCP(rel);
                if (!detail.readMap[key]) {
                    detail.readMap[key] = {
                        id: key,
                        title: h.title || '未知作品',
                        link: h.link || '',
                        author: h.author || '',
                        words: h.words || 0,
                        visited: h.visited || 1,
                    };
                }
            });
        });
        const topCPEntries = Object.values(cpDetails).map((detail) => {
            detail.writeWorks = Object.values(detail.writeMap)
                .sort((a, b) => b.words - a.words || a.title.localeCompare(b.title));
            detail.readWorks = Object.values(detail.readMap)
                .sort((a, b) => b.words - a.words || a.title.localeCompare(b.title));

            const uniqueWords = new Map();
            Object.entries(detail.writeMap).forEach(([key, work]) => {
                uniqueWords.set(key, work.words || 0);
            });
            Object.entries(detail.readMap).forEach(([key, work]) => {
                if (!uniqueWords.has(key)) uniqueWords.set(key, work.words || 0);
            });
            return {
                cp: detail.name,
                count: uniqueWords.size,
                words: Array.from(uniqueWords.values()).reduce((sum, n) => sum + n, 0),
                writeCount: detail.writeWorks.length,
                readCount: detail.readWorks.length,
            };
        });
        const topCPsByCount = topCPEntries.slice()
            .sort((a, b) => b.count - a.count || b.words - a.words || a.cp.localeCompare(b.cp))
            .slice(0, 10);
        const topCPsByWords = topCPEntries.slice()
            .sort((a, b) => b.words - a.words || b.count - a.count || a.cp.localeCompare(b.cp))
            .slice(0, 10);

        const cloudMap = {};
        const addCloud = (label, weight, type) => {
            if (!label) return;
            if (!cloudMap[label]) cloudMap[label] = { text: label, write: 0, read: 0 };
            if (type === 'write') cloudMap[label].write += weight;
            else cloudMap[label].read += weight;
        };

        yearWorks.forEach((w) => {
            w.fandoms.forEach((f) => addCloud(f, 3, 'write'));
            w.relationships.forEach((r) => addCloud(r, 3, 'write'));
            w.categories.forEach((c) => addCloud(c, 2, 'write'));
            w.additional.forEach((t) => addCloud(t, 2, 'write'));
            if (w.rating) addCloud(w.rating, 2, 'write');
        });
        yearHistory.forEach((h) => {
            h.fandoms.forEach((f) => addCloud(f, 1.5, 'read'));
            h.relationships.forEach((r) => addCloud(r, 1.5, 'read'));
            h.categories.forEach((c) => addCloud(c, 1, 'read'));
            h.additional.forEach((t) => addCloud(t, 1, 'read'));
            if (h.rating) addCloud(h.rating, 1, 'read');
        });
        const cloudData = Object.values(cloudMap)
            .map((o) => ({ text: o.text, write: o.write, read: o.read, weight: o.write + o.read }))
            .filter((d) => d.weight > 2)
            .sort((a, b) => b.weight - a.weight)
            .slice(0, 60);

        const topRelation = Object.entries(cpCount).sort((a, b) => b[1] - a[1])[0];
        const topCategory = (() => {
            const m = {};
            yearWorks.forEach((w) => (w.categories.length ? w.categories : ['未分类']).forEach((c) => m[c] = (m[c] || 0) + 1));
            return Object.entries(m).sort((a, b) => b[1] - a[1])[0];
        })();
        const topFandom = (() => {
            const m = {};
            yearWorks.forEach((w) => w.fandoms.forEach((f) => m[f] = (m[f] || 0) + 1));
            return Object.entries(m).sort((a, b) => b[1] - a[1])[0];
        })();

        const genderCount = {};
        yearWorks.forEach((w) => {
            (w.categories.length ? w.categories : ['未分类']).forEach((c) => {
                genderCount[c] = (genderCount[c] || 0) + 1;
            });
        });
        yearHistory.forEach((h) => {
            h.categories.forEach((c) => {
                genderCount[c] = (genderCount[c] || 0) + 1;
            });
        });
        const genderTotal = Object.values(genderCount).reduce((s, n) => s + n, 0);
        const genderList = Object.entries(genderCount)
            .map(([k, v]) => ({ label: k, count: v, pct: genderTotal ? (v / genderTotal * 100) : 0 }))
            .sort((a, b) => b.count - a.count);

        const ratingCount = {};
        yearWorks.forEach((w) => {
            if (w.rating) ratingCount[w.rating] = (ratingCount[w.rating] || 0) + 1;
        });
        yearHistory.forEach((h) => {
            if (h.rating) ratingCount[h.rating] = (ratingCount[h.rating] || 0) + 1;
        });
        const ratingTotal = Object.values(ratingCount).reduce((s, n) => s + n, 0);
        const ratingList = Object.entries(ratingCount)
            .map(([k, v]) => ({ label: k, count: v, pct: ratingTotal ? (v / ratingTotal * 100) : 0 }))
            .sort((a, b) => {
                const order = {
                    'Explicit': 5,
                    'Mature': 4,
                    'Teen And Up Audiences': 3,
                    'General Audiences': 2,
                    'Not Rated': 1,
                };
                return (order[b.label] || 0) - (order[a.label] || 0);
            });

        const readWorks = yearHistory.length;
        const readWords = yearHistory.reduce((s, i) => s + i.words, 0);
        const topRead = yearHistory.slice().sort((a, b) => (b.visited || 0) - (a.visited || 0)).slice(0, 5);

        const authorVisits = {};
        const authorWorksMap = {};
        yearHistory.forEach((h) => {
            if (!h.author) return;
            authorVisits[h.author] = (authorVisits[h.author] || 0) + (h.visited || 1);
            if (!authorWorksMap[h.author]) authorWorksMap[h.author] = [];
            authorWorksMap[h.author].push(h);
        });
        const readFandomStats = {};
        yearHistory.forEach((h) => {
            const idMatch = (h.link || '').match(/\/works\/(\d+)/);
            const key = idMatch ? `work:${idMatch[1]}` : `read:${h.title}:${h.author || ''}`;
            new Set(h.fandoms || []).forEach((f) => {
                if (!readFandomStats[f]) {
                    readFandomStats[f] = { name: f, works: {} };
                }
                if (!readFandomStats[f].works[key]) {
                    readFandomStats[f].works[key] = {
                        id: key,
                        title: h.title || '未知作品',
                        link: h.link || '',
                        author: h.author || '',
                        words: h.words || 0,
                        visited: h.visited || 1,
                    };
                }
            });
        });
        const readFandomEntries = Object.values(readFandomStats).map((item) => {
            const works = Object.values(item.works)
                .sort((a, b) => b.words - a.words || a.title.localeCompare(b.title));
            return {
                name: item.name,
                count: works.length,
                words: works.reduce((sum, work) => sum + work.words, 0),
                works: works,
            };
        });
        const topReadFandoms = readFandomEntries.slice()
            .sort((a, b) => b.count - a.count || b.words - a.words || a.name.localeCompare(b.name))
            .slice(0, 5);
        const topReadFandomsByWords = readFandomEntries.slice()
            .sort((a, b) => b.words - a.words || b.count - a.count || a.name.localeCompare(b.name))
            .slice(0, 5);
        const topAuthorEntry = Object.entries(authorVisits).sort((a, b) => b[1] - a[1])[0] || null;
        let topAuthor = null;
        if (topAuthorEntry) {
            const name = topAuthorEntry[0];
            const visits = topAuthorEntry[1];
            const aWorks = authorWorksMap[name];
            const bestWork = aWorks.slice().sort((a, b) => (b.visited || 0) - (a.visited || 0))[0];
            topAuthor = { name, visits, count: aWorks.length, bestWork };
        }

        const matureHistory = yearHistory.filter((i) => i.isMature);
        let yesContinueCount = matureHistory.reduce((s, i) => s + (i.visited || 0), 0);
        let yesContinueMethod = 'visited';
        if (yesContinueCount === 0 && matureHistory.length > 0) {
            yesContinueCount = matureHistory.length;
            yesContinueMethod = 'count';
        }

        const readMinutes = Math.round(readWords / 500);

        const eventCount = 3 + Math.floor(Math.random() * 3);
        const pickedEvents = pickRandom(TIME_EVENTS, eventCount).map((e) => ({
            verb: e.verb,
            unit: e.unit,
            count: Math.round(readMinutes / e.minutes),
        })).sort((a, b) => a.count - b.count);

        const bookCount = 2 + Math.floor(Math.random() * 2);
        const pickedBooks = pickRandom(BOOKS, bookCount).map((b) => ({
            name: b.name,
            count: (readWords / b.words).toFixed(2),
        })).sort((a, b) => parseFloat(a.count) - parseFloat(b.count));

        const fanScores = {};
        const yearKudosMap = (kudosMapByYear && kudosMapByYear[TARGET_YEAR]) || {};
        Object.entries(yearKudosMap).forEach(([name, count]) => {
            if (!fanScores[name]) fanScores[name] = { kudos: 0, comments: 0, score: 0 };
            fanScores[name].kudos = count;
        });
        Object.entries(commentMap || {}).forEach(([name, count]) => {
            if (!fanScores[name]) fanScores[name] = { kudos: 0, comments: 0, score: 0 };
            fanScores[name].comments = count;
        });
        Object.values(fanScores).forEach((s) => {
            s.score = s.kudos + s.comments;
        });

        const fanList = Object.entries(fanScores)
            .map(([name, s]) => ({ name, kudos: s.kudos, comments: s.comments, score: s.score }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);

        const topFan = fanList[0] || null;
        const otherFans = fanList.slice(1, 3);

        const murmurs = {};
        murmurs.welcome = pickOne(MURMURS.welcome);
        murmurs.cpSummaryWrite = pickOne(MURMURS.cpSummaryWrite);
        murmurs.cpSummaryRead = pickOne(MURMURS.cpSummaryRead);
        murmurs.easterEggOpening = pickOne(MURMURS.easterEggOpening);
        murmurs.easterEggEnding = pickOne(MURMURS.easterEggEnding);
        murmurs.numberSummary = pickOne(MURMURS.numberSummary);

        if (totalWorks === 0) {
            murmurs.cooking = pickOne(MURMURS.noWorks);
            murmurs.complete = pickOne(MURMURS.noWorks);
        } else {
            murmurs.cooking = matureRatio > 0.6 ? pickOne(MURMURS.carHigh)
                : matureRatio > 0.3 ? pickOne(MURMURS.carMid)
                : matureCount > 0.1 ? pickOne(MURMURS.carLow)
                : pickOne(MURMURS.carZero);
            murmurs.complete = completeRatio > 0.8 ? pickOne(MURMURS.completeHigh)
                : completeRatio > 0.5 ? pickOne(MURMURS.completeMid)
                : completeRatio > 0.2 ? pickOne(MURMURS.completeLow)
                : pickOne(MURMURS.completeVeryLow);
        }

        if (totalWorks === 0) {
            murmurs.harvest = pickOne(MURMURS.harvestNoWorks);
        } else if (totalHits === 0) {
            murmurs.harvest = pickOne(MURMURS.noHarvest);
        } else {
            const avgKudos = totalKudos / totalWorks;
            murmurs.harvest = avgKudos > 50 ? pickOne(MURMURS.harvestHigh)
                : avgKudos > 15 ? pickOne(MURMURS.harvestMid)
                : pickOne(MURMURS.harvestLow);
        }

        if (topHits.length === 0) {
            murmurs.topWorks = pickOne(MURMURS.harvestNoWorks);
        } else {
            const topHit = topHits[0].hits;
            murmurs.topWorks = topHit > 1000 ? pickOne(MURMURS.topWorksHigh) : pickOne(MURMURS.topWorksLow);
        }

        if (topRatio.length === 0) {
            murmurs.ratio = pickOne(MURMURS.ratioEmpty);
        } else {
            murmurs.ratio = totalRatio > 0.15 ? pickOne(MURMURS.kudosHigh)
                : totalRatio > 0.08 ? pickOne(MURMURS.kudosMid)
                : pickOne(MURMURS.kudosLow);
        }

        if (genderList.length === 0) {
            murmurs.gender = null;
        } else {
            const topPct = genderList[0].pct;
            murmurs.gender = topPct > 70 ? pickOne(MURMURS.genderHigh) : pickOne(MURMURS.genderMixed);
        }

        murmurs.cloud = pickOne(MURMURS.cloud);

        if (readWorks === 0) {
            murmurs.reading = pickOne(MURMURS.readEmpty);
        } else {
            const readALot = readWorks >= 30 || readWords >= 300000;
            murmurs.reading = readALot ? pickOne(MURMURS.readHigh) : pickOne(MURMURS.readLow);
        }
        if (yesContinueCount > 0) {
            murmurs.yes = yesContinueCount > 60 ? pickOne(MURMURS.yesHigh) : pickOne(MURMURS.yesLow);
        }
        if (bookmarkCount > 0) {
            murmurs.bookmark = pickOne(MURMURS.bookmark);
        }
        if (topRead.length > 0) {
            murmurs.reread = pickOne(MURMURS.reread);
        }

        const writeReadRatio = readWords > 0 ? (totalWords / readWords) : (totalWords > 0 ? Infinity : 0);
        let summary;
        if (totalWorks === 0) {
            summary = pickOne(MURMURS.summaryNoWorks);
        } else if (writeReadRatio > 1.0) {
            summary = pickOne(MURMURS.summaryWriteHigh);
        } else if (writeReadRatio > 0.4) {
            summary = pickOne(MURMURS.summaryBalanced);
        } else {
            summary = pickOne(MURMURS.summaryReadHigh);
        }

        return {
            firstYear, yearsOnAO3,
            totalWorks, totalWords, totalChapters, completedWorks, avgWordsPerChapter,
            anonymousWorkCount,
            updateDays, longestUpdateSpan,
            totalKudos, totalComments, totalBookmarks, totalHits,
            subscriptions,
            matureCount, matureRatio, completeRatio,
            mostPopular, longestWork, firstWork,
            topHits, topRatio, totalRatio,
            yearWorksForSort: yearWorks,
            topCP, topCPCount, topCPWords, topCPWorks,
            topCPsByCount, topCPsByWords, cpDetails,
            topRelation, topCategory, topFandom,
            cloudData, genderList, genderTotal, ratingList, ratingTotal,
            readWorks, readWords, topRead, topAuthor, topReadFandoms, topReadFandomsByWords,
            yesContinueCount, yesContinueMethod,
            readMinutes, pickedEvents, pickedBooks,
            bookmarkCount,
            topFan, otherFans,
            cpSummary,
            easterEgg: null,
            murmurs, summary,
        };
    }

    // 11.style样式

    function injectStyles() {
        if (document.getElementById('ao3-report-styles')) return;
        const style = document.createElement('style');
        style.id = 'ao3-report-styles';
        style.textContent = `
            #ao3-report-panel .hl { color: #900; font-weight: bold; font-size: 20px; }
            #ao3-report-panel .hl-lg { color: #900; font-weight: bold; font-size: 22px; }
            #ao3-report-panel .story-line { font-size: 15px; line-height: 2.1; margin: 14px 0; color: #333; }
            #ao3-report-panel .section-title {
                font-size: 22px; font-weight: bold; color: #900;
                border-left: 5px solid #900; padding-left: 12px;
            }
            #ao3-report-panel .note { font-size: 10px; color: #777; font-weight: normal; }
            #ao3-report-panel .note-block { font-size: 12px; color: #777; line-height: 1.7; }
            @keyframes ao3-spin {
                to { transform: rotate(360deg); }
            }
            .ao3-spinner {
                display: inline-block;
                width: 14px;
                height: 14px;
                border: 2px solid #f0e0e0;
                border-top-color: #900;
                border-radius: 50%;
                animation: ao3-spin 0.8s linear infinite;
                vertical-align: middle;
                margin-left: 6px;
            }
            .ao3-progress-row {
                position: relative;
                width: 340px;
                max-width: 80%;
                margin: 0 auto;
            }
            .ao3-progress-track {
                position: relative;
                width: 100%;
                height: 10px;
                background: #f0e0e0;
                border-radius: 5px;
            }
            .ao3-progress-fill {
                height: 100%;
                width: 0%;
                background: #900;
                border-radius: 5px;
                transition: width 0.15s linear;
            }
            .ao3-progress-heart {
                position: absolute;
                top: 50%;
                left: 0%;
                transform: translate(-50%, -50%);
                transition: left 0.15s linear;
                pointer-events: none;
                display: block;
                font-size: 18px;
                line-height: 1;
                color: #600;
            }
            .ao3-progress-pct {
                position: absolute;
                left: calc(100% + 12px);
                top: 50%;
                transform: translateY(-50%);
                color: #900;
                font-weight: bold;
                font-size: 15px;
                white-space: nowrap;
                font-family: Georgia, serif;
            }
            @keyframes ao3PageFadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes ao3WordFadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            .ao3-bar-fill {
                height: 100%;
                width: 0%;
                background: #900;
                transition: width 1.2s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .ao3-accordion-toggle {
                width: 100%;
                border: 0;
                background: transparent;
                color: inherit;
                font-family: inherit;
                text-align: left;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 8px 0;
            }
            .ao3-accordion-toggle:hover { background: #fdf7f7; }
            .ao3-accordion-chevron {
                flex: 0 0 auto;
                transition: transform .22s ease;
                color: #900;
            }
            .ao3-accordion-toggle[aria-expanded="true"] .ao3-accordion-chevron {
                transform: rotate(180deg);
            }
            .ao3-accordion-panel {
                max-height: 0;
                opacity: 0;
                overflow: hidden;
                transition: max-height .28s ease, opacity .2s ease;
            }
            .ao3-accordion-panel.open {
                opacity: 1;
            }
        `;
        document.head.appendChild(style);
    }

    //12.面板 页面渲染

    function createPanel() {
        const old = document.getElementById('ao3-report-panel');
        if (old) old.remove();

        const panel = document.createElement('div');
        panel.id = 'ao3-report-panel';
        panel.style.cssText = `
            position: fixed; top: 50%; left: 50%;
            transform: translate(-50%,-50%);
            z-index: 2147483647; background: #fff; color: #222;
            border: 2px solid #900; border-radius: 8px;
            width: 580px; max-width: 92vw; max-height: 88vh;
            overflow: hidden;
            box-shadow: 0 8px 40px rgba(0,0,0,.5);
            font-family: Georgia, "Songti SC", serif;
            display: flex; flex-direction: column;
        `;
        panel.innerHTML = `
            <div id="ao3-report-header"
                 style="background:#900;color:#fff;padding:16px 20px;
                        display:flex;justify-content:space-between;align-items:center;
                        flex-shrink:0;position:relative;
                        cursor:move;user-select:none;">
                <span id="ao3-report-lang"
                      style="cursor:pointer;font-size:13px;font-weight:bold;line-height:1;
                             padding:4px 10px;border:1px solid rgba(255,255,255,.6);
                             border-radius:4px;user-select:none;z-index:2;">中</span>
                <b style="font-size:18px;position:absolute;left:50%;
                          transform:translateX(-50%);white-space:nowrap;
                          pointer-events:none;">${t('reportTitle')}</b>
                <div style="display:flex;gap:10px;align-items:center;z-index:2;">
                <span id="ao3-report-min"
                      style="cursor:pointer;font-size:14px;line-height:1;
                             padding:0 6px;display:inline-flex;
                             align-items:center;justify-content:center;
                             min-width:18px;"
                      title="Minimize">—</span>
                    <span id="ao3-report-refresh" style="cursor:pointer;font-size:20px;line-height:1;">↻</span>
                    <span id="ao3-report-x" style="cursor:pointer;font-size:20px;line-height:1;">×</span>
                </div>
            </div>
            <div id="ao3-report-body" style="padding:24px 26px;color:#222;overflow-y:auto;flex:1;"></div>
            <div id="ao3-report-footer" style="padding:12px 22px;border-top:1px solid #eee;
                        display:flex;justify-content:space-between;align-items:center;
                        flex-shrink:0;background:#fafafa;">
                <button id="ao3-report-prev"
                    style="padding:6px 18px;cursor:pointer;background:#fff;color:#900;
                           border:1px solid #900;border-radius:4px;font-size:13px;font-family:inherit;">${t('prev')}</button>
                <span id="ao3-report-pageinfo" style="font-size:12px;color:#999;"></span>
                <button id="ao3-report-next"
                    style="padding:6px 18px;cursor:pointer;background:#900;color:#fff;
                           border:1px solid #900;border-radius:4px;font-size:13px;font-family:inherit;">${t('next')}</button>
            </div>
        `;
        document.body.appendChild(panel);

        document.getElementById('ao3-report-x').onclick = () => { cancelled = true; panel.remove(); };
        document.getElementById('ao3-report-refresh').onclick = () => {
            if (reportData && !confirm(t('refreshConfirm'))) return;
            cancelled = false;
            currentPage = 0;
            reportData = null;
            runReportSafely();
        };
        document.getElementById('ao3-report-lang').onclick = async () => {
            LANG = LANG === 'zh' ? 'en' : 'zh';
            const titleEl = panel.querySelector('b');
            if (titleEl) titleEl.textContent = t('reportTitle');
            applyLangToggle();
            if (reportData) {
                await renderPage();
            }
        };

        const header = document.getElementById('ao3-report-header');
        const body = document.getElementById('ao3-report-body');
        const footer = document.getElementById('ao3-report-footer');
        const minBtn = document.getElementById('ao3-report-min');
        let minimized = false;

        minBtn.onclick = (e) => {
            e.stopPropagation();
            minimized = !minimized;
            if (minimized) {
                body.style.display = 'none';
                footer.style.display = 'none';
                minBtn.textContent = '▢';
                minBtn.title = 'Restore';
                panel.style.maxHeight = 'none';
            } else {
                body.style.display = 'block';
                footer.style.display = 'flex';
                minBtn.textContent = '—';
                minBtn.title = 'Minimize';
                panel.style.maxHeight = '88vh';
            }
        };

        let dragging = false;
        let startX = 0, startY = 0;
        let curX = 0, curY = 0;

        header.addEventListener('mousedown', (e) => {
            if (e.target.id === 'ao3-report-x'
                || e.target.id === 'ao3-report-refresh'
                || e.target.id === 'ao3-report-lang'
                || e.target.id === 'ao3-report-min') return;
            dragging = true;
            startX = e.clientX - curX;
            startY = e.clientY - curY;
            e.preventDefault();
            document.body.style.userSelect = 'none';
        });

        document.addEventListener('mousemove', (e) => {
            if (!dragging) return;
            let nx = e.clientX - startX;
            let ny = e.clientY - startY;

            const rect = panel.getBoundingClientRect();
            const maxX = window.innerWidth - rect.width / 2;
            const minX = -window.innerWidth + rect.width / 2;
            const maxY = window.innerHeight - rect.height / 2;
            const minY = -window.innerHeight + rect.height / 2;

            nx = Math.max(minX, Math.min(maxX, nx));
            ny = Math.max(minY, Math.min(maxY, ny));

            curX = nx;
            curY = ny;
            panel.style.transform = `translate(calc(-50% + ${curX}px), calc(-50% + ${curY}px))`;
        });

        document.addEventListener('mouseup', () => {
            if (!dragging) return;
            dragging = false;
            document.body.style.userSelect = '';
        });

        let touchDragging = false;
        let touchStartX = 0, touchStartY = 0;
        let touchBaseX = 0, touchBaseY = 0;

        header.addEventListener('touchstart', (e) => {
            if (e.target.id === 'ao3-report-x'
                || e.target.id === 'ao3-report-refresh'
                || e.target.id === 'ao3-report-lang'
                || e.target.id === 'ao3-report-min') return;
            if (e.touches.length !== 1) return;
            const t = e.touches[0];
            touchDragging = true;
            touchStartX = t.clientX;
            touchStartY = t.clientY;
            touchBaseX = curX;
            touchBaseY = curY;
        }, { passive: true });

        document.addEventListener('touchmove', (e) => {
            if (!touchDragging) return;
            if (e.touches.length !== 1) return;
            const t = e.touches[0];
            let nx = touchBaseX + (t.clientX - touchStartX);
            let ny = touchBaseY + (t.clientY - touchStartY);

            const rect = panel.getBoundingClientRect();
            const maxX = window.innerWidth - rect.width / 2;
            const minX = -window.innerWidth + rect.width / 2;
            const maxY = window.innerHeight - rect.height / 2;
            const minY = -window.innerHeight + rect.height / 2;

            nx = Math.max(minX, Math.min(maxX, nx));
            ny = Math.max(minY, Math.min(maxY, ny));

            curX = nx;
            curY = ny;
            panel.style.transform = `translate(calc(-50% + ${curX}px), calc(-50% + ${curY}px))`;
        }, { passive: true });

        document.addEventListener('touchend', () => {
            touchDragging = false;
        });

        applyLangToggle();
        return panel;
    }

    function setBody(html, opts) {
        const b = document.getElementById('ao3-report-body');
        if (!b) return;
        b.innerHTML = html;
        b.scrollTop = 0;
        if (!opts || opts.fade !== false) {
            b.style.animation = 'none';
            void b.offsetWidth;
            b.style.animation = 'ao3PageFadeIn 1.0s ease both';
        }
        if (!opts || opts.countUp !== false) {
            startCountUp(b);
        }
        if (!opts || opts.bars !== false) {
            animateBars(b);
        }
    }

        function setFooter(page, total) {
        const footer = document.getElementById('ao3-report-footer');
        if (!footer) return;
        if (total === 0) {
            footer.innerHTML = `
                <div style="width:100%;text-align:center;font-size:10px;color:#777;line-height:1.8;">
                    开发者：<a href="https://weibo.com/u/5553803506" target="_blank" rel="noopener" style="color:#900;">微博 ${MY_ID}</a>  ·  <a href="https://xhslink.cn/o/4iX3kxsCVzt" target="_blank" rel="noopener" style="color:#900;">小红书 @人有奇情六瑜</a>  ·  仅自用请勿商用<br>
                    抓取时会自动保存临时进度，意外退出后可在 7 天内继续；旧报告只会在新数据完整成功后替换。<br>
                    当前版本：v${SCRIPT_VERSION}
                </div>
            `;
            return;
        }
        footer.innerHTML = `
            <button id="ao3-report-prev"
                style="padding:6px 18px;cursor:pointer;background:#fff;color:#900;
                       border:1px solid #900;border-radius:4px;font-size:13px;font-family:inherit;">${t('prev')}</button>
            <span id="ao3-report-pageinfo"
                  style="font-size:12px;color:#900;cursor:pointer;user-select:none;
                         padding:4px 12px;border-radius:5px;
                         border:1px solid #e0c8c8;
                         background:#fff;
                         display:inline-flex;align-items:center;gap:4px;
                         transition:background .15s, color .15s, border-color .15s;"
                  title="${LANG === 'zh' ? '点击跳转页数' : 'Click to jump'}">
                <span>${page + 1} / ${total}</span>
                <span style="font-size:9px;opacity:.7;">▾</span>
            </span>
            <button id="ao3-report-next"
                style="padding:6px 18px;cursor:pointer;background:#900;color:#fff;
                       border:1px solid #900;border-radius:4px;font-size:13px;font-family:inherit;">${t('next')}</button>
        `;
        const prev = footer.querySelector('#ao3-report-prev');
        const next = footer.querySelector('#ao3-report-next');
        if (prev) prev.style.visibility = page > 0 ? 'visible' : 'hidden';
        if (next) next.style.visibility = page < total - 1 ? 'visible' : 'hidden';

        const pageInfo = footer.querySelector('#ao3-report-pageinfo');
        if (pageInfo) {
            pageInfo.addEventListener('mouseenter', () => {
                pageInfo.style.background = '#f0e0e0';
                pageInfo.style.borderColor = '#900';
            });
            pageInfo.addEventListener('mouseleave', () => {
                pageInfo.style.background = '#fff';
                pageInfo.style.borderColor = '#e0c8c8';
            });
            pageInfo.onclick = (e) => {
                e.stopPropagation();
                openPageJumpMenu(pageInfo, total);
            };
        }
    }

    function openPageJumpMenu(anchor, total) {
        const old = document.getElementById('ao3-page-jump');
        if (old) {
            old.remove();
            return;
        }

        const menu = document.createElement('div');
        menu.id = 'ao3-page-jump';
        menu.style.cssText = `
            position: fixed;
            background: #fff;
            border: 2px solid #900;
            border-radius: 10px;
            padding: 10px 12px;
            box-shadow: 0 8px 28px rgba(0,0,0,.35);
            display: grid;
            grid-template-columns: repeat(5, 40px);
            gap: 4px;
            z-index: 2147483647;
            font-family: Georgia, "Songti SC", serif;
            opacity: 0;
            transform: translateY(6px);
            transition: opacity .18s ease, transform .18s ease;
        `;

        for (let i = 0; i < total; i++) {
            const isCurrent = (i === currentPage);
            const btn = document.createElement('div');
            btn.textContent = i + 1;
            btn.title = getPageLabel(i);
            btn.style.cssText = `
                width: 40px; height: 36px; line-height: 36px;
                text-align: center; cursor: pointer;
                border-radius: 5px; font-size: 13px;
                background: ${isCurrent ? '#900' : 'transparent'};
                color: ${isCurrent ? '#fff' : '#900'};
                font-weight: ${isCurrent ? 'bold' : 'normal'};
                transition: background .15s, color .15s;
                user-select: none;
            `;
            if (!isCurrent) {
                btn.addEventListener('mouseenter', () => {
                    btn.style.background = '#fdf0f0';
                });
                btn.addEventListener('mouseleave', () => {
                    btn.style.background = 'transparent';
                });
            }
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                menu.remove();
                document.removeEventListener('click', closeHandler);
                if (i !== currentPage) {
                    currentPage = i;
                    await renderPage();
                }
            });
            menu.appendChild(btn);
        }

        document.body.appendChild(menu);

        const rect = anchor.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const gap = 10;
        let left = rect.left + rect.width / 2 - menuRect.width / 2;
        let top = rect.top - menuRect.height - gap;

        const margin = 8;
        if (left < margin) left = margin;
        if (left + menuRect.width > window.innerWidth - margin) {
            left = window.innerWidth - menuRect.width - margin;
        }
        if (top < margin) {
            top = rect.bottom + gap;
        }

        menu.style.left = left + 'px';
        menu.style.top = top + 'px';

        requestAnimationFrame(() => {
            menu.style.opacity = '1';
            menu.style.transform = 'translateY(0)';
        });

        const closeHandler = (ev) => {
            if (!menu.contains(ev.target) && ev.target !== anchor) {
                menu.remove();
                document.removeEventListener('click', closeHandler);
            }
        };
        setTimeout(() => {
            document.addEventListener('click', closeHandler);
        }, 0);
    }

    function startCountUp(scope) {
        if (!scope) return;
        scope.querySelectorAll('.ao3-count').forEach((el) => {
            const target = parseInt(el.getAttribute('data-target') || '0', 10);
            const suffix = el.getAttribute('data-suffix') || '';

            const digits = String(target).length;
            let dur = 800;
            if (digits === 2) dur = 1200;
            else if (digits === 3) dur = 2100;
            else if (digits === 4) dur = 2100;
            else if (digits === 5) dur = 3000;
            else if (digits >= 6) dur = 4000;

            const start = performance.now();
            const update = (now) => {
                const t = Math.min(1, (now - start) / dur);
                const e = 1 - Math.pow(1 - t, 5);
                const val = Math.round(target * e);
                el.textContent = val.toLocaleString() + suffix;
                if (t < 1) requestAnimationFrame(update);
                else el.textContent = target.toLocaleString() + suffix;
            };
            requestAnimationFrame(update);
        });
    }

    function animateBars(scope) {
        if (!scope) return;
        scope.querySelectorAll('.ao3-bar-fill').forEach((el) => {
            const target = parseFloat(el.getAttribute('data-target') || '0');
            el.style.width = '0%';
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    el.style.width = target + '%';
                });
            });
        });
    }

    // 13.云图渲染

    async function renderCloud(cloudData, opts) {
        const animate = !opts || opts.animate !== false;
        const mode = (opts && opts.mode) || 'all';

        let filtered;
        if (mode === 'write') {
            filtered = cloudData
                .filter(d => d.write > 0)
                .map(d => ({ ...d, weight: d.write }))
                .sort((a, b) => b.weight - a.weight);
        } else if (mode === 'read') {
            filtered = cloudData
                .filter(d => d.read > 0)
                .map(d => ({ ...d, weight: d.read }))
                .sort((a, b) => b.weight - a.weight);
        } else {
            filtered = cloudData.slice();
        }

        if (!filtered.length) return '<p class="story-line">' + t('cloudEmpty') + '</p>';

        cloudData = filtered;
        const max = cloudData[0].weight;
        const min = cloudData[cloudData.length - 1].weight;

        const sizeOf = (w) => {
            if (max === min) return 22;
            const norm = (w - min) / (max - min);
            return 10 + Math.sqrt(norm) * 30;
        };

        const colorOf = (w) => {
            if (max === min) return '#900';
            const ratio = (w - min) / (max - min);
            if (ratio > 0.6) return '#900';
            if (ratio > 0.4) return '#b00';
            if (ratio > 0.1) return '#c66';
            return '#777';
        };

        const W = 500, H = 380;
        const cx = W / 2, cy = H / 2;

        const measureLayer = document.createElement('div');
        measureLayer.style.cssText = `
            position: fixed; left: -99999px; top: 0;
            width: ${W}px; visibility: hidden;
            font-family: Georgia, "Songti SC", serif;
        `;
        cloudData.forEach((d, i) => {
            const span = document.createElement('span');
            span.id = 'measure-' + i;
            span.style.cssText = `
                display:inline-block;
                font-size:${sizeOf(d.weight).toFixed(1)}px;
                white-space:nowrap;
                padding:2px 4px;
                font-family: Georgia, "Songti SC", serif;
            `;
            span.textContent = d.text;
            measureLayer.appendChild(span);
        });
        document.body.appendChild(measureLayer);
        await sleep(500);

        const measured = cloudData.map((d, i) => {
            const el = document.getElementById('measure-' + i);
            const w = el ? el.getBoundingClientRect().width : 60;
            const h = el ? el.getBoundingClientRect().height : 20;
            return { ...d, size: sizeOf(d.weight), w, h, color: colorOf(d.weight) };
        });
        measureLayer.remove();

        const sorted = measured.slice().sort((a, b) => b.weight - a.weight);
        const placed = [];

        const overlaps = (a, b) => !(
            a.x + a.w / 2 + 4 < b.x - b.w / 2 ||
            a.x - a.w / 2 - 4 > b.x + b.w / 2 ||
            a.y + a.h / 2 + 4 < b.y - b.h / 2 ||
            a.y - a.h / 2 - 4 > b.y + b.h / 2
        );

        const tryPlace = (item, x, y) => {
            const rect = { x, y, w: item.w, h: item.h };
            for (const p of placed) if (overlaps(rect, p)) return false;
            if (x - item.w / 2 < 4 || x + item.w / 2 > W - 4) return false;
            if (y - item.h / 2 < 4 || y + item.h / 2 > H - 4) return false;
            return true;
        };

        if (sorted[0]) placed.push({ ...sorted[0], x: cx, y: cy, z: 100 });

        let angle = 0;
        for (let i = 1; i < sorted.length; i++) {
            const item = sorted[i];
            let radius = 20;
            let ok = false;
            for (let attempt = 0; attempt < 240 && !ok; attempt++) {
                angle += 0.9;
                radius += 3;
                const jx = (Math.random() - 0.5) * 12;
                const jy = (Math.random() - 0.5) * 12;
                const x = cx + Math.cos(angle) * radius + jx;
                const y = cy + Math.sin(angle) * radius * 0.7 + jy;
                if (tryPlace(item, x, y)) { placed.push({ ...item, x, y, z: 100 - i }); ok = true; }
            }
        }

        const items = placed.map((d, idx) => {
            const ratio = max === min ? 1 : (d.weight - min) / (max - min);
            const delay = animate ? (idx * 0.30) : 1.0;
            const animCss = animate
                ? `animation: ao3WordFadeIn 0.8s ease ${delay}s both;`
                : 'opacity: 1;';
            const dataAttr = `data-cloud-word="${encodeURIComponent(d.text)}" `
                + `data-cloud-write="${d.write}" `
                + `data-cloud-read="${d.read}" `
                + `data-cloud-weight="${d.weight}"`;
            return `<span class="ao3-cloud-word" ${dataAttr} style="
                position:absolute;
                left:${d.x}px;top:${d.y}px;
                transform:translate(-50%,-50%);
                font-size:${d.size.toFixed(1)}px;
                color:${d.color};
                font-weight:${ratio > 0.5 ? 'bold' : 'normal'};
                white-space:nowrap;
                z-index:${d.z};
                cursor:pointer;
                font-family: Georgia, "Songti SC", serif;
                ${animCss}
            ">${d.text}</span>`;
        }).join('');

        return `
            <div style="overflow:auto;width:100%;max-width:100%;
                        -webkit-overflow-scrolling:touch;margin:8px 0;">
                <div style="position:relative;width:${W}px;height:${H}px;
                            background:#fff;border-radius:8px;overflow:hidden;
                            margin:0 auto;">
                    ${items}
                </div>
            </div>
        `;
    }

    //14. 页面 版头/饼图/碎碎念/计数格式/文字等

    function pageHeader(title) {
        return `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
                <div class="section-title" style="margin-bottom:0;">${title}</div>
                <button class="ao3-save-page"
                    style="padding:5px 12px;cursor:pointer;background:#fff;color:#900;
                           border:1px solid #900;border-radius:4px;font-size:12px;
                           font-family:inherit;white-space:nowrap;">
                    ${t('sharePage')}
                </button>
            </div>
        `;
    }

    function murmur(text) {
        if (!text) return '';
        return `<p style="font-size:15px;color:#555;font-weight:600;font-style:italic;
                         margin:7px 0 18px 0;padding-left:8px;
                         border-left:3px solid #e8c8c8;line-height:1.8;">${text}</p>`;
    }

    function fmtCount(n, suffix) {
        const s = (suffix !== undefined) ? suffix : '';
        return `<span class="ao3-count" data-target="${n}" data-suffix="${s}">0${s}</span>`;
    }

    function renderPie(list) {
        if (!list.length) return '';
        const RATING_COLOR = {
            'Explicit': '#900',
            'Mature': '#b00',
            'Teen And Up Audiences': '#c66',
            'General Audiences': '#daa',
            'Not Rated': '#ccc',
        };
        const RATING_CN = {
            'Explicit': '露骨',
            'Mature': '成人向',
            'Teen And Up Audiences': '青少年及以上',
            'General Audiences': '全年龄',
            'Not Rated': '未分级',
        };
        const colors = list.map((item) => RATING_COLOR[item.label] || '#ccc');

        const size = 180;
        const pad = 20;
        const vbSize = size + pad * 2;
        const vbOffset = -pad;
        const cx = size / 2;
        const cy = size / 2;
        const r = size / 2 - 4;

        let startAngle = -90;
        const slices = list.map((item, i) => {
            const angle = item.pct * 3.6;
            const a1 = startAngle;
            const a2 = startAngle + angle;
            startAngle += angle;
            const mid = (a1 + a2) / 2;
            return { item, i, a1, a2, angle, mid };
        });

        let paths;
        if (list.length === 1) {
            paths = `<circle class="ao3-pie-slice" data-i="0"
                            data-a1="-90" data-a2="270"
                            cx="${cx}" cy="${cy}" r="${r}"
                            fill="${colors[0]}" stroke="#fff" stroke-width="1.5"
                            style="cursor:pointer;" />`;
        } else {
            paths = slices.map((s) => {
                const { a1, a2, i } = s;
                if (a2 - a1 < 0.5) return '';
                const rad1 = (a1 * Math.PI) / 180;
                const x1 = cx + r * Math.cos(rad1);
                const y1 = cy + r * Math.sin(rad1);
                return `<path class="ao3-pie-slice" data-i="${i}"
                              data-a1="${a1}" data-a2="${a2}"
                              d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x1} ${y1} Z"
                              fill="${colors[i]}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"
                              style="cursor:pointer;transition:transform 0.2s ease;transform-origin:${cx}px ${cy}px;" />`;
            }).join('');
        }

        const legend = list.map((item, i) => {
            const color = colors[i];
            const cn = RATING_CN[item.label] || '';
            return `<span style="display:inline-flex;align-items:center;margin:4px 10px;">
                <span style="display:inline-block;width:12px;height:12px;
                             background:${color};border-radius:2px;margin-right:6px;"></span>
                ${item.label}${cn ? ' · ' + cn : ''} ${item.pct.toFixed(1)}%
            </span>`;
        }).join('');

        const slicesData = JSON.stringify(slices.map((s) => ({
            i: s.i,
            label: s.item.label,
            cn: RATING_CN[s.item.label] || '',
            pct: s.item.pct,
            mid: s.mid,
            count: s.item.count,
        }))).replace(/"/g, '&quot;');

        return `
            <div style="text-align:center;margin:20px 0;" data-slices="${slicesData}"
                 data-pie-cx="${cx}" data-pie-cy="${cy}" data-pie-r="${r}">
                <svg width="${vbSize}" height="${vbSize}"
                     viewBox="${vbOffset} ${vbOffset} ${vbSize} ${vbSize}"
                     style="display:block;margin:0 auto;" class="ao3-pie-svg">
                    ${paths}
                </svg>
                <div class="ao3-pie-info"
                     style="min-height:24px;line-height:1.6;font-size:14px;
                            color:#900;font-weight:bold;letter-spacing:.5px;
                            padding:0 8px;margin-top:6px;
                            word-break:break-word;"></div>
                <div style="margin-top:10px;display:flex;flex-wrap:wrap;
                            justify-content:center;font-size:13px;color:#333;">
                    ${legend}
                </div>
            </div>
        `;
    }

    function animatePie(scope) {
        if (!scope) return;
        scope.querySelectorAll('.ao3-pie-svg').forEach((svg) => {
            const wrap = svg.closest('[data-pie-cx]');
            if (!wrap) return;
            const cx = parseFloat(wrap.getAttribute('data-pie-cx'));
            const cy = parseFloat(wrap.getAttribute('data-pie-cy'));
            const r = parseFloat(wrap.getAttribute('data-pie-r'));

            const paths = Array.from(svg.querySelectorAll('.ao3-pie-slice'));
            if (paths.length <= 1) return;
            const slices = paths.map((p) => ({
                el: p,
                a1: parseFloat(p.getAttribute('data-a1')),
                a2: parseFloat(p.getAttribute('data-a2')),
            })).filter((s) => !isNaN(s.a1) && !isNaN(s.a2));
            if (!slices.length) return;

            const startAngle = slices[0].a1;
            const endAngle = slices[slices.length - 1].a2;
            const totalAngle = endAngle - startAngle;

            const dur = 2000;
            const t0 = performance.now();

            const update = (now) => {
                const t = Math.min(1, (now - t0) / dur);
                const e = 1 - Math.pow(1 - t, 3);
                const pointer = startAngle + totalAngle * e;

                slices.forEach(({ el, a1, a2 }) => {
                    const curA2 = Math.max(a1, Math.min(pointer, a2));
                    const angle = curA2 - a1;
                    const rad1 = (a1 * Math.PI) / 180;
                    const rad2 = (curA2 * Math.PI) / 180;
                    const x1 = cx + r * Math.cos(rad1);
                    const y1 = cy + r * Math.sin(rad1);
                    const x2 = cx + r * Math.cos(rad2);
                    const y2 = cy + r * Math.sin(rad2);
                    const largeArc = angle > 180 ? 1 : 0;
                    el.setAttribute('d',
                        `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`
                    );
                });

                if (t < 1) requestAnimationFrame(update);
            };
            requestAnimationFrame(update);
        });
    }

    function bindPieInteraction(scope) {
        const root = scope || document;
        root.querySelectorAll('.ao3-pie-svg').forEach((svg) => {
            const wrap = svg.closest('[data-slices]');
            if (!wrap) return;
            let slices;
            try {
                slices = JSON.parse(wrap.getAttribute('data-slices').replace(/&quot;/g, '"'));
            } catch (e) { return; }
            const info = wrap.querySelector('.ao3-pie-info');
            let selected = -1;

            svg.querySelectorAll('.ao3-pie-slice').forEach((path) => {
                path.addEventListener('click', () => {
                    const i = parseInt(path.getAttribute('data-i'), 10);
                    const s = slices.find((x) => x.i === i);
                    if (!s) return;

                    if (selected === i) {
                        svg.querySelectorAll('.ao3-pie-slice').forEach((p) => {
                            p.style.transform = '';
                            p.style.filter = '';
                        });
                        if (info) info.textContent = '';
                        selected = -1;
                        return;
                    }

                    svg.querySelectorAll('.ao3-pie-slice').forEach((p) => {
                        p.style.transform = '';
                        p.style.filter = '';
                    });

                    const rad = (s.mid * Math.PI) / 180;
                    const dx = Math.cos(rad) * 8;
                    const dy = Math.sin(rad) * 8;
                    path.style.transform = `translate(${dx}px, ${dy}px)`;
                    path.style.filter = 'brightness(1.05) drop-shadow(0 2px 6px rgba(0,0,0,.25))';
                    selected = i;

                    if (info) {
                        info.textContent = `${s.label}${s.cn ? ' · ' + s.cn : ''} · ${s.pct.toFixed(1)}%（${s.count} 个）`;
                    }
                });
            });
        });
    }

    //15. 各页面函数

    function pageWelcome(r, username, big) {
        const fontSize = big ? '90px' : '64px';
        const yearsLine = r.yearsOnAO3
            ? `<div style="font-size:20px;line-height:2.2;text-align:center;">
                   ${username ? `${username}，` : ''}这是你来到 AO3 的第
                   <span style="color:#900;font-weight:bold;font-size:${fontSize};
                                vertical-align:middle;padding:0 8px;">
                       ${fmtCount(r.yearsOnAO3)}
                   </span>年
               </div>`
            : `<div style="font-size:22px;text-align:center;">${username ? `${username} 的 AO3 ${TARGET_YEAR}` : `你的 AO3 ${TARGET_YEAR}`}</div>`;
        return `
            <div style="padding:30px 10px;text-align:center;">
                ${yearsLine}
                <div style="margin-top:30px;font-size:15px;color:#666;line-height:1.9;">
                    这一年，你在 AO3 上留下了自己的痕迹。<br>让我们一起来看看。
                </div>
                ${murmur(r.murmurs.welcome)}
            </div>`;
    }

    function pageCooking1(r) {
        let html = pageHeader('🍳 做饭记录');
        const lines = [];

        let firstLine = `这一年，你在 <b class="hl">${fmtCount(r.totalWorks)}</b> 个作品里发布了 <b class="hl">${fmtCount(r.totalChapters)}</b> 个新章节，写下了 <b class="hl">${fmtCount(r.totalWords)}</b> 字`;
        if (r.avgWordsPerChapter > 0) {
            firstLine += `，平均每章 <b class="hl">${fmtCount(r.avgWordsPerChapter)}</b> 字`;
        }
        firstLine += '。';
        lines.push(firstLine);
        if (r.anonymousWorkCount > 0) {
            lines.push(`其中，有 <b class="hl">${fmtCount(r.anonymousWorkCount)}</b> 个是匿名作品。`);
        }

        lines.push(`今年，你一共完结了 <b class="hl">${fmtCount(r.completedWorks)}</b> 个作品。`);

        if (r.longestWork) {
            const longLink = r.longestWork.link
                ? `<a href="${r.longestWork.link}" target="_blank" rel="noopener"
                      style="color:#900;text-decoration:none;
                             border-bottom:1px dashed #c88;"><b class="hl">${r.longestWork.title}</b></a>`
                : `<b class="hl">${r.longestWork.title}</b>`;
            lines.push(`你写下最多字的作品是《${longLink}》，足足 <b class="hl">${fmtCount(r.longestWork.words)}</b> 字。`);
        }

        if (r.firstWork) {
            const d = (r.firstWork.publishedDate || r.firstWork.dateText || '').replace(/-/g, '.');
            const isFinished = !!r.firstWork.completedInYear;
            const tail = isFinished ? '，已经完结啦。' : '，还没有完结，要记得填坑哦，大家还在等你。';
            const firstLink = r.firstWork.link
                ? `<a href="${r.firstWork.link}" target="_blank" rel="noopener"
                      style="color:#900;text-decoration:none;
                             border-bottom:1px dashed #c88;"><b class="hl">${r.firstWork.title}</b></a>`
                : `<b class="hl">${r.firstWork.title}</b>`;
            lines.push(`《${firstLink}》是你今年的第一篇作品，发布于 <b class="hl">${d}</b>${tail}`);
        }

        lines.forEach((l) => { html += `<p class="story-line">${l}</p>`; });
        html += murmur(r.murmurs.complete);
        return html;
    }

    function pageCooking2(r) {
        let html = pageHeader('🍳 做饭记录');
        const lines = [];
        if (r.updateDays > 0) {
            lines.push(`这一年，你有 <b class="hl">${fmtCount(r.updateDays)}</b> 天发布了新章节。`);
        }
        if (r.longestUpdateSpan) {
            const spanWork = r.longestUpdateSpan;
            const spanLink = spanWork.link
                ? `<a href="${spanWork.link}" target="_blank" rel="noopener"
                      style="color:#900;text-decoration:none;border-bottom:1px dashed #c88;"><b class="hl">${spanWork.title}</b></a>`
                : `<b class="hl">${spanWork.title}</b>`;
            const start = (spanWork.firstAnnualChapterDate || '').replace(/-/g, '.');
            const end = (spanWork.lastAnnualChapterDate || '').replace(/-/g, '.');
            lines.push(`更新跨度最长的是《${spanLink}》，从 <b class="hl">${start}</b> 到 <b class="hl">${end}</b>，共 <b class="hl">${fmtCount(spanWork.annualUpdateSpanDays)}</b> 天。`);
        }
        if (r.topCP) {
            lines.push(`你写得最多的 CP 是 <b class="hl">${r.topCP}</b>。`);
            lines.push(`你为 TA 们写了 <b class="hl">${fmtCount(r.topCPWorks)}</b> 篇作品，一共 <b class="hl">${fmtCount(r.topCPWords)}</b> 字。`);
        }
        if (r.matureCount > 0) {
            lines.push(`你写的 <b class="hl">${fmtCount(r.totalWorks)}</b> 本作品里，有 <b class="hl">${fmtCount(r.matureCount)}</b> 本带有车🚗<span class="note">（Mature or Explicit）</span>。`);
        }
        lines.forEach((l) => { html += `<p class="story-line">${l}</p>`; });
        html += murmur(r.murmurs.cooking);
        return html;
    }

    function pageHarvest(r) {
        let html = pageHeader('✨ 收获记录');
        const lines = [];

        const parts = [];
        if (r.totalHits > 0) parts.push(`<b class="hl">${fmtCount(r.totalHits)}</b> 次 Hits`);
        if (r.totalKudos > 0) parts.push(`<b class="hl">${fmtCount(r.totalKudos)}</b> 个 Kudos`);
        if (r.totalComments > 0) parts.push(`<b class="hl">${fmtCount(r.totalComments)}</b> 条评论`);
        if (r.totalBookmarks > 0) parts.push(`<b class="hl">${fmtCount(r.totalBookmarks)}</b> 次 Bookmarks`);
        if (r.subscriptions > 0) parts.push(`<b class="hl">${fmtCount(r.subscriptions)}</b> 次订阅`);
        if (parts.length) {
            lines.push(`这一年，你的作品一共收获了：${parts.join('、')}。`);
        }
        if (r.mostPopular) {
            const popLink = r.mostPopular.link
                ? `<a href="${r.mostPopular.link}" target="_blank" rel="noopener"
                      style="color:#900;text-decoration:none;border-bottom:1px dashed #c88;"><b class="hl">${r.mostPopular.title}</b></a>`
                : `<b class="hl">${r.mostPopular.title}</b>`;
            lines.push(`其中最受欢迎的是《${popLink}》，它获得了 <b class="hl">${fmtCount(r.mostPopular.kudos)}</b> 个 Kudos。`);
        }
        lines.forEach((l) => { html += `<p class="story-line">${l}</p>`; });
        html += murmur(r.murmurs.harvest);

        if (r.topFan) {
            html += `<p class="story-line" style="margin-top:18px;"><b class="hl">${r.topFan.name}</b> 是你今年最忠实的读者，TA 为你留下了 <b class="hl">${fmtCount(r.topFan.kudos)}</b> 个 Kudos 和 <b class="hl">${fmtCount(r.topFan.comments)}</b> 条评论，明年还要一起玩耍呀。</p>`;
            if (r.otherFans && r.otherFans.length) {
                const names = r.otherFans.map((f) => f.name).join(' 和 ');
                html += `<p class="story-line" style="font-size:14px;color:#666;">还有 ${names} ，他们也有在默默关注你的作品。</p>`;
            }
        }

        return html;
    }

    function pageTopWorks(r) {
        let html = pageHeader('🏆 你的高光作品');

        const sortBtns = [
            { key: 'hits', label: t('topSortHits') },
            { key: 'kudos', label: t('topSortKudos') },
            { key: 'words', label: t('topSortWords') },
            { key: 'comments', label: t('topSortComments') },
        ];

        html += `
            <div id="top-sort-filter" style="display:flex;justify-content:center;
                        flex-wrap:wrap;gap:8px;margin:8px 0 18px;">
                ${sortBtns.map((b) => `
                    <button class="ao3-top-sort" data-sort="${b.key}"
                        style="padding:5px 14px;cursor:pointer;font-family:inherit;
                               font-size:12px;border-radius:16px;transition:all .15s;
                               background:${TOP_SORT === b.key ? '#900' : '#fff'};
                               color:${TOP_SORT === b.key ? '#fff' : '#900'};
                               border:1px solid #900;">
                        ${b.label}
                    </button>
                `).join('')}
            </div>
        `;

        const sorted = r.yearWorksForSort
            ? r.yearWorksForSort.slice()
            : null;

        const pool = sorted || r.topHits.slice();
        const keyMap = {
            hits: 'hits',
            kudos: 'kudos',
            words: 'words',
            comments: 'comments',
        };
        const sortKey = keyMap[TOP_SORT] || 'hits';

        const list = pool.slice().sort((a, b) => (b[sortKey] || 0) - (a[sortKey] || 0)).slice(0, 5);

        const rows = list.map((w, i) => `
            <div style="padding:10px 0;border-bottom:1px solid #f0e0e0;">
                <div style="font-weight:bold;color:#900;font-size:15px;">
                    ${i + 1}. ${w.link
                        ? `<a href="${w.link}" target="_blank" rel="noopener"
                              style="color:#900;text-decoration:none;
                                     border-bottom:1px dashed #c88;">${w.title}</a>`
                        : w.title}
                </div>
                <div style="font-size:11px;color:#666;margin-top:4px;">
                    ${w.chapters} 章 · ${w.words.toLocaleString()} 字 · Hits ${w.hits.toLocaleString()} · Kudos ${w.kudos.toLocaleString()} · Comments ${w.comments.toLocaleString()} · Bookmarks ${w.bookmarks.toLocaleString()}
                </div>
            </div>
        `).join('');

        html += rows;
        html += murmur(r.murmurs.topWorks);
        return html;
    }

    function pageRatio(r) {
        let html = pageHeader('📊 赞阅指数 Top 5');
        html += `<p class="story-line note-block">（Kudos/(Hits/sqrt(Chapters))，不是传统意义上的赞阅比，数据仅供参考。仅统计 Hits ≥ 150 的作品）</p>`;

        const maxRatio = r.topRatio.length ? r.topRatio[0].ratio : 1;
        html += r.topRatio.map((w, i) => {
            const val = w.ratio.toFixed(2);
            const width = (w.ratio / maxRatio) * 100;
            return `
                <div style="margin:16px 0;">
                    <div style="font-size:15px;font-weight:600;color:#333;margin-bottom:6px;">
                        ${i + 1}. ${w.link
                            ? `<a href="${w.link}" target="_blank" rel="noopener"
                                  style="color:#900;text-decoration:none;border-bottom:1px dashed #c88;">${w.title}</a>`
                            : w.title}
                    </div>
                    <div style="display:flex;align-items:center;">
                        <div class="ao3-bar-fill" data-target="${width}" style="height:22px;border-radius:3px;"></div>
                        <span style="color:#900;font-weight:bold;font-size:15px;margin-left:8px;white-space:nowrap;">${val}</span>
                    </div>
                    <div style="font-size:11px;color:#777;margin-top:3px;">
                        ${w.chapters} 章 · Kudos ${w.kudos.toLocaleString()} · Hits ${w.hits.toLocaleString()}
                    </div>
                </div>
            `;
        }).join('');

        html += murmur(r.murmurs.ratio);
        return html;
    }

    function pageGender(r) {
        let html = pageHeader('❤️ 偏好分布');

        if (r.genderTotal) {
            html += `<div style="font-size:17px;font-weight:bold;color:#222;margin:20px 0 10px;">Categories</div>`;
            html += `<p class="story-line note-block">（统计你今年写和读的作品性别分类标签）</p>`;
            html += r.genderList.map((g) => `
                <div style="margin:18px 0;">
                    <div style="display:flex;justify-content:space-between;align-items:baseline;
                                font-size:15px;font-weight:600;margin-bottom:6px;">
                        <span>${g.label}</span>
                        <span style="color:#900;font-weight:bold;font-size:15px;">
                            ${g.pct.toFixed(1)}%<span class="note" style="margin-left:4px;">（${g.count} 个）</span>
                        </span>
                    </div>
                    <div style="height:22px;background:#f0e0e0;border-radius:5px;overflow:hidden;">
                    <div class="ao3-bar-fill" data-target="${g.pct}" style="background:#900;"></div>
                    </div>
                </div>
            `).join('');
        }

        html += murmur(r.murmurs.gender);

        if (r.ratingList && r.ratingList.length) {
            html += `<div style="font-size:17px;font-weight:bold;color:#222;margin:28px 0 10px;">Rating</div>`;
            html += `<p class="story-line note-block">（统计你今年写和读的作品分级）</p>`;
            html += renderPie(r.ratingList);
        }

        if (!r.genderTotal && (!r.ratingList || !r.ratingList.length)) {
            html += `<p class="story-line">今年没有可统计的分类标签。</p>`;
        }

        return html;
    }

    function pageTopCP(r) {
        let html = pageHeader('💕 年度十大 CP');
        const list = CP_SORT === 'words' ? r.topCPsByWords : r.topCPsByCount;
        if (!list || !list.length) {
            html += `<p class="story-line">今年没有可以统计的 CP 关系。</p>`;
            return html;
        }
        const button = (mode, label) => `
            <button class="ao3-cp-sort" data-sort="${mode}"
                style="padding:5px 15px;cursor:pointer;font-family:inherit;font-size:12px;
                       border-radius:16px;border:1px solid #900;
                       background:${CP_SORT === mode ? '#900' : '#fff'};
                       color:${CP_SORT === mode ? '#fff' : '#900'};">${label}</button>`;
        html += `
            <div style="display:flex;justify-content:center;gap:8px;margin:4px 0 14px;">
                ${button('count', '按篇数')}${button('words', '按字数')}
            </div>`;

        html += list.map((entry, i) => {
            const detail = r.cpDetails && r.cpDetails[entry.cp];
            const panelId = `ao3-cp-panel-${i}`;
            const cpNameSize = entry.cp.length > 45 ? '17px' : (entry.cp.length > 28 ? '19px' : '21px');
            const renderWorks = (works, type) => works.map((work, wi) => `
                <div style="padding:6px 0;${wi ? 'border-top:1px solid #f0e0e0;' : ''}">
                    <div style="font-size:14px;color:#333;line-height:1.55;overflow-wrap:anywhere;word-break:break-word;">
                        ${work.link
                            ? `<a href="${escapeHtml(work.link)}" target="_blank" rel="noopener"
                                  style="color:#900;text-decoration:none;">${escapeHtml(work.title)}</a>`
                            : escapeHtml(work.title)}
                        ${type === 'write' && work.isAnonymous
                            ? '<span style="font-size:10px;color:#777;border:1px solid #ccc;border-radius:3px;padding:1px 4px;margin-left:4px;">匿名作品</span>'
                            : ''}
                    </div>
                    <div style="font-size:11px;color:#777;margin-top:2px;overflow-wrap:anywhere;">
                        ${type === 'read' && work.author ? `by ${escapeHtml(work.author)} · ` : ''}${work.words.toLocaleString()} 字${type === 'read' ? ` · 看过 ${work.visited} 次` : ''}
                    </div>
                </div>
            `).join('');
            return `
                <div style="padding:5px 0;border-bottom:1px solid #f0e0e0;">
                    <button class="ao3-accordion-toggle" aria-expanded="false" aria-controls="${panelId}">
                        <span style="display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;
                                     flex:1;min-width:0;overflow-wrap:anywhere;word-break:break-word;">
                            <span style="font-size:${cpNameSize};line-height:1.35;font-weight:700;color:#900;overflow-wrap:anywhere;word-break:break-word;">${i + 1}. ${escapeHtml(entry.cp)}</span>
                            <span style="font-size:13px;line-height:1.5;color:#222;">
                                ${entry.count.toLocaleString()} 篇 · ${entry.words.toLocaleString()} 字
                            </span>
                        </span>
                        ${CHEVRON_SVG}
                    </button>
                    <div id="${panelId}" class="ao3-accordion-panel">
                        <div style="margin:7px 0 11px;padding:10px 12px;background:#fdf7f7;
                                    border-left:3px solid #900;border-radius:0 5px 5px 0;">
                            ${detail && detail.writeWorks.length ? `
                                <div style="font-size:12px;color:#900;font-weight:bold;letter-spacing:1px;margin-bottom:3px;">🍳 做饭</div>
                                ${renderWorks(detail.writeWorks, 'write')}
                            ` : ''}
                            ${detail && detail.readWorks.length ? `
                                <div style="font-size:12px;color:#900;font-weight:bold;letter-spacing:1px;margin:${detail.writeWorks.length ? '10px' : '3px'} 0 3px;">🍽️ 食用</div>
                                ${renderWorks(detail.readWorks, 'read')}
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        return html;
    }

    function pageCpSummary(r) {
        let html = pageHeader('💕 年度 CP ');
        if (!r.cpSummary) {
            html += `<p class="story-line">今年没有可以统计的 CP 关系。</p>`;
            return html;
        }
        const c = r.cpSummary;
        html += `
            <div style="text-align:center;padding:20px 10px;">
                <div style="font-size:14px;color:#777;letter-spacing:3px;">YOUR ANNUAL CP </div>
                <div style="font-size:36px;font-weight:bold;color:#900;margin-top:18px;
                            line-height:1.3;word-break:break-word;">${c.cp}</div>
                <div style="margin-top:32px;display:flex;gap:14px;justify-content:center;">
                    <div style="flex:1;max-width:200px;background:#fdf5f5;border-radius:10px;
                                padding:20px 14px;border:1px solid #f0dcdc;">
                        <div style="font-size:14px;color:#900;letter-spacing:2px;">🍳 做饭</div>
                        <div style="font-size:32px;font-weight:bold;color:#900;margin-top:10px;">
                            ${fmtCount(c.writeWorks)}
                        </div>
                        <div style="font-size:12px;color:#777;margin-top:2px;">篇</div>
                        <div style="font-size:15px;color:#333;margin-top:14px;">
                            <b style="color:#900;">${fmtCount(c.writeWords)}</b> 字
                        </div>
                    </div>
                    <div style="flex:1;max-width:200px;background:#fdf5f5;border-radius:10px;
                                padding:20px 14px;border:1px solid #f0dcdc;">
                        <div style="font-size:14px;color:#900;letter-spacing:2px;">🍽️ 食用</div>
                        <div style="font-size:32px;font-weight:bold;color:#900;margin-top:10px;">
                            ${fmtCount(c.readWorks)}
                        </div>
                        <div style="font-size:12px;color:#777;margin-top:2px;">篇</div>
                        <div style="font-size:15px;color:#333;margin-top:14px;">
                            <b style="color:#900;">${fmtCount(c.readWords)}</b> 字
                        </div>
                    </div>
                </div>
                <div style="margin-top:28px;font-size:15px;color:#333;line-height:2;">
                    ${c.writeWorks > 0 ? r.murmurs.cpSummaryWrite + '<br>' : ''}
                    ${c.readWorks > 0 ? r.murmurs.cpSummaryRead : ''}
                </div>
                <div style="margin-top:18px;font-size:16px;color:#900;font-weight:bold;">
                    ${c.cp}，是你的年度 CP。
                </div>
            </div>
        `;
        return html;
    }

    function pageEasterEgg(r) {
        let html = pageHeader('🎁 彩蛋：你还记得这段话吗？');
        if (!r.easterEgg) {
            html += `<p class="story-line">今年没有符合彩蛋条件的作品。</p>`;
            return html;
        }
        const e = r.easterEgg;

        const canRefetch = r.yearWorksForSort && r.yearWorksForSort.filter((w) => w.link && w.words > 2000).length > 0;
        const texts = e.texts || [{ text: e.text, chapterLabel: e.chapterLabel }];

        const paragraphsHtml = texts.map((p, i) => `
            <div class="ao3-egg-item" data-idx="${i}"
                 style="background:#fdf5f5;border-left:4px solid #900;border-radius:6px;
                        padding:26px 22px;font-size:15px;line-height:2;color:#333;
                        font-family:Georgia, "Songti SC", serif;
                        ${i > 0 ? 'animation: ao3PageFadeIn 0.5s ease both;' : ''}">
                ${p.text}
                <div style="text-align:right;margin-top:10px;font-size:12px;color:#888;">
                    ——《${e.title}》 ${p.chapterLabel}
                </div>
            </div>
        `).join('');

        html += `
            <div style="padding:20px 6px;">
                <div id="ao3-egg-list" style="display:flex;flex-direction:column;gap:16px;">
                    ${paragraphsHtml}
                </div>

                ${canRefetch ? `
                <div id="ao3-egg-note"
                     style="text-align:center;font-size:12px;color:#999;
                            margin:20px 0 0;line-height:1.7;">
                    ${t('eggFromAnyWork')}
                </div>
                <div style="text-align:center;margin:10px 0 8px;
                            display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
                    <button id="ao3-egg-change"
                        style="padding:8px 22px;cursor:pointer;
                               background:#900;color:#fff;
                               border:1px solid #900;border-radius:4px;
                               font-size:14px;font-family:inherit;
                               transition:background .15s, opacity .15s;">
                         ${t('eggChange')}
                    </button>
                </div>
                <div id="ao3-egg-change-status"
                     style="min-height:16px;font-size:12px;color:#999;
                            margin-top:4px;text-align:center;"></div>
                ` : ''}

                <div style="margin-top:26px;font-size:15px;color:#333;line-height:2;">
                    ${r.murmurs.easterEggOpening}
                </div>
                <div style="margin-top:8px;font-size:13px;color:#777;line-height:1.9;">
                    这篇《${e.title}》你写了 ${e.workWords.toLocaleString()} 字，
                    共 ${e.workChapters} 章。
                </div>
                ${murmur(r.murmurs.easterEggEnding)}
            </div>
        `;
        return html;
    }

    function pageNumberSummary(r) {
        let html = pageHeader('📈 年度数字总结');

        const allCells = [
            { num: r.totalHits, label: 'Hits' },
            { num: r.totalKudos, label: 'Kudos' },
            { num: r.totalComments, label: '评论' },
            { num: r.totalBookmarks, label: '收藏' },
            { num: r.totalWorks, label: '作品' },
            { num: r.totalWords, label: '字' },
            { num: r.totalChapters, label: '章节' },
            { num: r.completedWorks, label: '完结' },
            { num: r.subscriptions, label: '作品订阅' },
            { num: r.readWorks, label: '阅读篇数' },
            { num: r.readWords, label: '阅读字数' },
        ].filter((c) => c.num > 0);

        const cellHtml = (c) => `
            <div style="flex:1;text-align:center;padding:16px 6px;">
                <div style="font-size:28px;font-weight:bold;color:#900;line-height:1.2;
                            font-family:Georgia,serif;">
                    ${fmtCount(c.num)}
                </div>
                <div style="font-size:12px;color:#777;margin-top:6px;letter-spacing:1px;">${c.label}</div>
            </div>
        `;

        let rowsHtml = '';
        for (let i = 0; i < allCells.length; i += 2) {
            rowsHtml += '<div style="display:flex;">';
            rowsHtml += cellHtml(allCells[i]);
            if (allCells[i + 1]) rowsHtml += cellHtml(allCells[i + 1]);
            else rowsHtml += '<div style="flex:1;"></div>';
            rowsHtml += '</div>';
        }

        if (allCells.length === 0) {
            html += `<p class="story-line">今年没有可以统计的数据。</p>`;
            return html;
        }

        html += `
            <div style="background:#fdf5f5;border-radius:10px;padding:8px 6px;margin:8px 0 20px;">
                ${rowsHtml}
            </div>
        `;

        html += murmur(r.murmurs.numberSummary);

        return html;
    }

    function pageCloud(r) {
        let html = pageHeader('☁️ 你的年度云图');
        html += `<p class="story-line note-block">看看你这一年在 AO3 的关键词吧</p>`;
        html += `<p id="cloud-weight-note" class="story-line note-block">（按照一定权重计算，权重太低则不显示）</p>`;

        const keywords = [];
        if (r.topRelation) keywords.push({ label: '关系', value: r.topRelation[0] });
        if (r.topCategory) keywords.push({ label: '性别', value: r.topCategory[0] });
        if (r.topFandom) keywords.push({ label: 'Fandom', value: r.topFandom[0] });

        if (keywords.length > 0) {
            html += `
                <div style="display:flex;justify-content:space-around;margin:16px 0;
                            background:#fdf5f5;border-radius:8px;padding:12px 4px;">
                    ${keywords.map((k) => `
                        <div style="text-align:center;flex:1;padding:8px;">
                            <div style="font-size:11px;color:#777;letter-spacing:2px;">${k.label}</div>
                            <div style="font-size:15px;font-weight:bold;color:#900;margin-top:6px;
                                        word-break:break-word;line-height:1.4;">${k.value}</div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        html += `
            <div id="cloud-filter" style="display:flex;justify-content:center;
                        gap:8px;margin:16px 0 8px;">
                <button class="ao3-cloud-filter" data-mode="all"
                    style="padding:5px 16px;cursor:pointer;font-family:inherit;
                           font-size:13px;border-radius:16px;transition:all .15s;
                           background:#900;color:#fff;border:1px solid #900;">
                    ${t('cloudAll')}
                </button>
                <button class="ao3-cloud-filter" data-mode="write"
                    style="padding:5px 16px;cursor:pointer;font-family:inherit;
                           font-size:13px;border-radius:16px;transition:all .15s;
                           background:#fff;color:#900;border:1px solid #900;">
                    ${t('cloudWrite')}
                </button>
                <button class="ao3-cloud-filter" data-mode="read"
                    style="padding:5px 16px;cursor:pointer;font-family:inherit;
                           font-size:13px;border-radius:16px;transition:all .15s;
                           background:#fff;color:#900;border:1px solid #900;">
                    ${t('cloudRead')}
                </button>
            </div>
        `;
        html += `<div id="cloud-mount"></div>`;

        if (r.cloudData && r.cloudData.length > 0) {
            html += murmur(r.murmurs.cloud);
        }
        return html;
    }

    function bindCloudFilter(r) {
        const btns = document.querySelectorAll('.ao3-cloud-filter');
        if (!btns.length) return;

        const applyStyle = () => {
            btns.forEach((b) => {
                const bm = b.getAttribute('data-mode');
                if (bm === CLOUD_MODE) {
                    b.style.background = '#900';
                    b.style.color = '#fff';
                } else {
                    b.style.background = '#fff';
                    b.style.color = '#900';
                }
            });
        };

        btns.forEach((btn) => {
            btn.onmouseenter = () => {
                const bm = btn.getAttribute('data-mode');
                if (bm !== CLOUD_MODE) btn.style.background = '#fdf0f0';
            };
            btn.onmouseleave = () => {
                const bm = btn.getAttribute('data-mode');
                if (bm !== CLOUD_MODE) btn.style.background = '#fff';
            };
            btn.onclick = async () => {
                const m = btn.getAttribute('data-mode');
                if (m === CLOUD_MODE) return;
                CLOUD_MODE = m;
                const mount = document.getElementById('cloud-mount');
                if (mount) {
                    mount.innerHTML = '<div style="text-align:center;color:#999;padding:40px 0;">' +
                        t('cloudGenerating') + '</div>';
                    const html = await renderCloud(r.cloudData, { animate: true, mode: m });
                    mount.innerHTML = html;
                    bindCloudWordInteraction(mount);
                }
                applyStyle();
            };
        });

        applyStyle();
    }

    function showCloudWordPopover(anchor, word, write, read, weight) {
        const old = document.getElementById('ao3-cloud-popover');
        if (old) old.remove();

        const pop = document.createElement('div');
        pop.id = 'ao3-cloud-popover';
        pop.style.cssText = `
            position: fixed;
            background: #fff;
            border: 2px solid #900;
            border-radius: 8px;
            padding: 12px 16px;
            box-shadow: 0 6px 24px rgba(0,0,0,.3);
            z-index: 2147483647;
            font-family: Georgia, "Songti SC", serif;
            font-size: 13px;
            color: #333;
            min-width: 160px;
            max-width: 280px;
            opacity: 0;
            transform: translateY(4px);
            transition: opacity .15s ease, transform .15s ease;
            pointer-events: none;
            word-break: break-word;
        `;

        const zh = LANG === 'zh';

        let bodyHtml = '';
        if (CLOUD_MODE === 'write') {
            bodyHtml = `
                <div style="display:flex;justify-content:space-between;padding:4px 0;">
                    <span style="color:#777;">${zh ? '写作权重' : 'Write'}</span>
                    <span style="color:#900;font-weight:bold;">${write}</span>
                </div>
            `;
        } else if (CLOUD_MODE === 'read') {
            bodyHtml = `
                <div style="display:flex;justify-content:space-between;padding:4px 0;">
                    <span style="color:#777;">${zh ? '阅读权重' : 'Read'}</span>
                    <span style="color:#900;font-weight:bold;">${read}</span>
                </div>
            `;
        } else {
            const total = write + read;
            const writePct = total > 0 ? (write / total * 100).toFixed(0) : 0;
            const readPct = total > 0 ? (read / total * 100).toFixed(0) : 0;
            bodyHtml = `
                <div style="display:flex;justify-content:space-between;
                            padding:4px 0;border-bottom:1px solid #f0e0e0;">
                    <span style="color:#777;">${zh ? '写作权重' : 'Write'}</span>
                    <span style="color:#900;font-weight:bold;">${write}</span>
                </div>
                <div style="display:flex;justify-content:space-between;
                            padding:4px 0;border-bottom:1px solid #f0e0e0;">
                    <span style="color:#777;">${zh ? '阅读权重' : 'Read'}</span>
                    <span style="color:#900;font-weight:bold;">${read}</span>
                </div>
                <div style="display:flex;justify-content:space-between;
                            padding:4px 0;">
                    <span style="color:#777;">${zh ? '总权重' : 'Total'}</span>
                    <span style="color:#900;font-weight:bold;">${total}</span>
                </div>
                ${total > 0 ? `
                <div style="margin-top:8px;font-size:11px;color:#777;text-align:center;">
                    ${zh ? `写作 ${writePct}% · 阅读 ${readPct}%` : `Write ${writePct}% · Read ${readPct}%`}
                </div>
                ` : ''}
            `;
        }

        pop.innerHTML = `
            <div style="font-size:14px;font-weight:bold;color:#900;
                        margin-bottom:10px;line-height:1.4;">
                ${word}
            </div>
            ${bodyHtml}
        `;

        document.body.appendChild(pop);

        const rect = anchor.getBoundingClientRect();
        const popRect = pop.getBoundingClientRect();
        const margin = 8;
        const gap = 8;

        let left = rect.left + rect.width / 2 - popRect.width / 2;
        let top = rect.top - popRect.height - gap;

        if (left < margin) left = margin;
        if (left + popRect.width > window.innerWidth - margin) {
            left = window.innerWidth - popRect.width - margin;
        }
        if (top < margin) {
            top = rect.bottom + gap;
        }

        pop.style.left = left + 'px';
        pop.style.top = top + 'px';

        requestAnimationFrame(() => {
            pop.style.opacity = '1';
            pop.style.transform = 'translateY(0)';
        });

        setTimeout(() => {
            const close = (ev) => {
                if (!pop.contains(ev.target) && ev.target !== anchor) {
                    pop.remove();
                    document.removeEventListener('click', close);
                }
            };
            document.addEventListener('click', close);
        }, 0);
    }

    function pageReading1(r) {
        let html = pageHeader('🍽️ 食用记录');
        const lines = [];
        lines.push(`这一年，你阅读了 <b class="hl">${fmtCount(r.readWorks)}</b> 篇故事，浏览了 <b class="hl">${fmtCount(r.readWords)}</b> 字。`);
        lines.forEach((l) => { html += `<p class="story-line">${l}</p>`; });

        html += `<p class="story-line">你的阅读量大约相当于：</p>`;
        html += r.pickedBooks.map((b) =>
            `<p class="story-line" style="margin:6px 0 6px 20px;">· <b class="hl">${b.count}</b> 本《${b.name}》</p>`
        ).join('');

        html += `<p class="story-line" style="margin-top:16px;">这些文字，你大概要花 <b class="hl">${fmtCount(r.readMinutes)}</b> 分钟读完。</p>`;
        html += `<p class="story-line">相当于：</p>`;
        html += r.pickedEvents.map((e) =>
            `<p class="story-line" style="margin:6px 0 6px 20px;">· ${e.verb} <b class="hl">${fmtCount(e.count)}</b> ${e.unit}</p>`
        ).join('');

        html += murmur(r.murmurs.reading);
        return html;
    }

    function pageReading2(r) {
        let html = pageHeader('🍽️ 食用记录');

        if (r.yesContinueCount > 0) {
            const note = r.yesContinueMethod === 'visited'
                ? '（按你读过的 Mature or Explicit 分级作品的访问次数累加）'
                : '（按你读过的 Mature or Explicit 分级作品数量估算）';
            html += `<p class="story-line">你一共点击了 <b class="hl-lg">${fmtCount(r.yesContinueCount)}</b> 次 <b class="hl">「Yes, Continue」</b><span class="note">${note}</span>。</p>`;
            html += murmur(r.murmurs.yes);
        }

        if (r.bookmarkCount > 0) {
            html += `<p class="story-line">你收藏了 <b class="hl">${fmtCount(r.bookmarkCount)}</b> 篇别人的作品。</p>`;
            html += murmur(r.murmurs.bookmark);
        }

        if (r.topAuthor) {
            html += `<p class="story-line">你最爱的产出老师是 <b class="hl">${r.topAuthor.name}</b>，你读了 TA 的 <b class="hl">${fmtCount(r.topAuthor.count)}</b> 篇作品，共翻开了 <b class="hl">${fmtCount(r.topAuthor.visits)}</b> 次。</p>`;
            if (r.topAuthor.bestWork) {
                const bw = r.topAuthor.bestWork;
                const bwLink = bw.link
                    ? `<a href="${bw.link}" target="_blank" rel="noopener"
                          style="color:#900;text-decoration:none;border-bottom:1px dashed #c88;"><b class="hl">${bw.title}</b></a>`
                    : `<b class="hl">${bw.title}</b>`;
                html += `<p class="story-line">其中，你读得最多的是《${bwLink}》，这篇作品，反复点开回味了 <b class="hl">${fmtCount(bw.visited)}</b> 次。</p>`;
            }
        }

        return html;
    }

    function pageReadFandoms(r) {
        let html = pageHeader('📚 年度 Reading Fandoms');
        const list = FANDOM_SORT === 'words'
            ? r.topReadFandomsByWords
            : r.topReadFandoms;
        if (!list || !list.length) {
            html += `<p class="story-line">今年没有读过带 fandom 标签的作品。</p>`;
            return html;
        }
        const button = (mode, label) => `
            <button class="ao3-fandom-sort" data-sort="${mode}"
                style="padding:5px 15px;cursor:pointer;font-family:inherit;font-size:12px;
                       border-radius:16px;border:1px solid #900;
                       background:${FANDOM_SORT === mode ? '#900' : '#fff'};
                       color:${FANDOM_SORT === mode ? '#fff' : '#900'};">${label}</button>`;
        html += `
            <div style="display:flex;justify-content:center;gap:8px;margin:4px 0 14px;">
                ${button('count', '按篇数')}${button('words', '按字数')}
            </div>`;
        const max = Math.max(1, list[0][FANDOM_SORT]);
        html += list.map((f, i) => {
            const metric = FANDOM_SORT === 'words' ? f.words : f.count;
            const width = Math.max(2, (metric / max) * 100);
            const panelId = `ao3-fandom-panel-${i}`;
            const fandomNameSize = f.name.length > 45 ? '13px' : (f.name.length > 28 ? '14px' : '15px');
            return `
                <div style="margin:13px 0;">
                    <button class="ao3-accordion-toggle" aria-expanded="false" aria-controls="${panelId}">
                        <span style="display:block;flex:1;min-width:0;overflow-wrap:anywhere;word-break:break-word;">
                            <span style="display:block;font-size:${fandomNameSize};line-height:1.45;font-weight:700;color:#333;overflow-wrap:anywhere;word-break:break-word;">${i + 1}. ${escapeHtml(f.name)}</span>
                            <span style="display:block;color:#444;font-size:12px;line-height:1.5;margin-top:2px;">
                                阅读 ${f.count.toLocaleString()} 篇 · ${f.words.toLocaleString()} 字
                            </span>
                        </span>
                        ${CHEVRON_SVG}
                    </button>
                    <div style="display:flex;align-items:center;">
                        <div class="ao3-bar-fill" data-target="${width}" style="height:14px;border-radius:3px;"></div>
                        <span style="color:#900;font-weight:bold;font-size:14px;margin-left:8px;white-space:nowrap;">
                            ${FANDOM_SORT === 'words' ? `${f.words.toLocaleString()} 字` : `${f.count} 篇`}
                        </span>
                    </div>
                    <div id="${panelId}" class="ao3-accordion-panel">
                        <div style="margin:8px 0 4px;padding:10px 12px;background:#fdf7f7;
                                    border-left:3px solid #900;border-radius:0 5px 5px 0;">
                            <div style="font-size:12px;color:#900;font-weight:bold;letter-spacing:1px;margin-bottom:5px;">🍽️ 食用</div>
                            ${f.works.map((w, wi) => `
                                <div style="padding:6px 0;${wi ? 'border-top:1px solid #f0e0e0;' : ''}">
                                    <div style="font-size:14px;color:#333;line-height:1.55;overflow-wrap:anywhere;word-break:break-word;">
                                        ${w.link
                                            ? `<a href="${escapeHtml(w.link)}" target="_blank" rel="noopener"
                                                  style="color:#900;text-decoration:none;">${escapeHtml(w.title)}</a>`
                                            : escapeHtml(w.title)}
                                    </div>
                                    <div style="font-size:11px;color:#777;margin-top:2px;overflow-wrap:anywhere;">
                                        ${w.author ? `by ${escapeHtml(w.author)} · ` : ''}${w.words.toLocaleString()} 字 · 看过 ${w.visited} 次
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        return html;
    }

    function pageReread(r) {
        let html = pageHeader('🔁 你反复回看的作品');
        if (!r.topRead.length) {
            html += `<p class="story-line">今年没有重读记录。</p>`;
            return html;
        }
        html += `<p class="story-line note-block">（按访问次数排序的前五）</p>`;
        html += r.topRead.map((h, i) => `
            <div style="padding:10px 0;border-bottom:1px solid #f0e0e0;">
                <div style="font-weight:bold;color:#900;font-size:15px;">
                    ${i + 1}. ${h.link
                        ? `<a href="${h.link}" target="_blank" rel="noopener"
                              style="color:#900;text-decoration:none;
                                     border-bottom:1px dashed #c88;">${h.title}</a>`
                        : h.title}
                </div>
                <div style="font-size:12px;color:#666;margin-top:4px;">
                    ${h.author ? '作者 ' + h.author + ' · ' : ''}点进 ${h.visited || 1} 次 · ${h.words.toLocaleString()} 字
                </div>
            </div>
        `).join('');
        html += murmur(r.murmurs.reread);
        return html;
    }

    function pageSummary(r, username) {
        return `
            <div style="text-align:center;padding:30px 10px;">
                <div style="font-size:20px;line-height:2;">
                    这就是 ${username ? `${username} 的` : '你的'}<br>
                    <span style="color:#900;font-size:32px;font-weight:bold;">${TARGET_YEAR}</span>
                </div>
                <div style="margin-top:22px;font-size:15px;color:#333;line-height:2;">
                    ${r.summary}
                </div>
                <div style="font-size:16px;color:#900;font-weight:bold;line-height:2;margin-top:22px;">
                    感谢你在 AO3 留下的点点滴滴<br>我们明年再见
                </div>
                <button id="ao3-report-export"
                    style="margin-top:36px;padding:12px 40px;cursor:pointer;
                           background:#900;color:#fff;border:none;border-radius:4px;
                           font-size:15px;font-family:Georgia,serif;">${t('shareLong')}</button>
                <div id="ao3-report-export-status"
                     style="margin-top:12px;font-size:12px;color:#999;min-height:16px;"></div>
                <div style="margin-top:8px;font-size:11px;color:#777;line-height:1.7;">
                    对结果有疑问？可刷新网址或点击右上角刷新重新开启
                </div>
            </div>`;
    }

    function pageNoActivity() {
        return `
            <div style="text-align:center;padding:42px 16px;line-height:2;">
                <div style="font-size:21px;color:#900;font-weight:bold;margin-bottom:18px;">
                    ${TARGET_YEAR} 年暂时没有可统计的读写记录
                </div>
                <div style="font-size:15px;color:#555;max-width:430px;margin:0 auto;">
                    可能是这一年确实没有发表或阅读，也可能阅读历史没有开启。<br>
                    如果记得自己读过，可以去 AO3 的 Preferences 检查 Reading History。
                </div>
                <div style="font-size:13px;color:#888;margin-top:18px;">
                    旧报告和旧缓存不会被覆盖。
                </div>
            </div>`;
    }

    //16.依旧页面渲染

    function buildPageRenderers(report = reportData) {
        const r = report || {};
        const hasWriting = (r.totalWorks || 0) > 0
            || (r.totalChapters || 0) > 0
            || (r.yearWorksForSort && r.yearWorksForSort.length > 0);
        const hasReading = (r.readWorks || 0) > 0;
        const renderers = [(report) => pageWelcome(report, reportUsername, false)];

        if (!hasWriting && !hasReading) {
            renderers.push(() => pageNoActivity());
            return renderers;
        }
        if (hasWriting) {
            renderers.push(
                (report) => pageCooking1(report),
                (report) => pageCooking2(report),
                (report) => pageHarvest(report),
                (report) => pageTopWorks(report),
                (report) => pageRatio(report)
            );
        }
        if (hasReading) {
            renderers.push(
                (report) => pageReading1(report),
                (report) => pageReading2(report),
                (report) => pageReread(report)
            );
        }
        renderers.push(
            (report) => pageGender(report)
        );
        if (hasReading) {
            renderers.push((report) => pageReadFandoms(report));
        }
        renderers.push(
            (report) => pageTopCP(report),
            (report) => pageCpSummary(report),
            (report) => pageCloud(report),
            (report) => pageNumberSummary(report)
        );
        if (hasWriting && hasEasterEgg) {
            renderers.push((r) => pageEasterEgg(r));
        }
        renderers.push((r) => pageSummary(r, reportUsername));
        return renderers;
    }

    const CHEVRON_SVG = `
        <svg class="ao3-accordion-chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 5.5 L8 10.5 L13 5.5" fill="none" stroke="currentColor"
                  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    function bindReportAccordions(scope) {
        if (!scope) return;
        scope.querySelectorAll('.ao3-accordion-toggle').forEach((button) => {
            button.onclick = () => {
                const panel = document.getElementById(button.getAttribute('aria-controls'));
                if (!panel) return;
                const opening = button.getAttribute('aria-expanded') !== 'true';
                button.setAttribute('aria-expanded', opening ? 'true' : 'false');
                if (opening) {
                    panel.classList.add('open');
                    panel.style.maxHeight = panel.scrollHeight + 'px';
                } else {
                    panel.classList.remove('open');
                    panel.style.maxHeight = '0px';
                }
            };
        });
    }

    async function renderPage(opts) {
        const r = reportData;
        if (!PAGE_RENDERERS.length) PAGE_RENDERERS = buildPageRenderers();
        setBody(PAGE_RENDERERS[currentPage](r), opts);
        setFooter(currentPage, PAGE_RENDERERS.length);

        const cloudIdx = PAGE_RENDERERS.findIndex((fn) => fn.toString().includes('pageCloud'));
        if (cloudIdx >= 0 && currentPage === cloudIdx) {
            const mount = document.getElementById('cloud-mount');
            if (mount) {
                mount.innerHTML = '<div style="text-align:center;color:#999;padding:40px 0;">' + t('cloudGenerating') + '</div>';
                const html = await renderCloud(r.cloudData, {
                    animate: !opts || opts.animate !== false,
                    mode: CLOUD_MODE
                });
                mount.innerHTML = html;
            }
            bindCloudFilter(r);
            bindCloudWordInteraction(document.getElementById('cloud-mount'));
        }
        animatePie(document.getElementById('ao3-report-body'));
        bindPieInteraction(document.getElementById('ao3-report-body'));
        bindReportAccordions(document.getElementById('ao3-report-body'));

        document.querySelectorAll('.ao3-fandom-sort').forEach((btn) => {
            btn.onclick = async () => {
                const mode = btn.getAttribute('data-sort');
                if (!mode || mode === FANDOM_SORT) return;
                FANDOM_SORT = mode;
                await renderPage();
            };
        });
        document.querySelectorAll('.ao3-cp-sort').forEach((btn) => {
            btn.onclick = async () => {
                const mode = btn.getAttribute('data-sort');
                if (!mode || mode === CP_SORT) return;
                CP_SORT = mode;
                await renderPage();
            };
        });

        const topSortBtns = document.querySelectorAll('.ao3-top-sort');
        topSortBtns.forEach((btn) => {
            btn.onclick = async () => {
                const k = btn.getAttribute('data-sort');
                if (k === TOP_SORT) return;
                TOP_SORT = k;
                await renderPage();
            };
            btn.onmouseenter = () => {
                if (btn.getAttribute('data-sort') !== TOP_SORT) {
                    btn.style.background = '#fdf0f0';
                }
            };
            btn.onmouseleave = () => {
                if (btn.getAttribute('data-sort') !== TOP_SORT) {
                    btn.style.background = '#fff';
                }
            };
        });

        const eggChangeBtn = document.getElementById('ao3-egg-change');
        if (eggChangeBtn) {
            eggChangeBtn.onmouseenter = () => { eggChangeBtn.style.background = '#700'; };
            eggChangeBtn.onmouseleave = () => { eggChangeBtn.style.background = '#900'; };
            eggChangeBtn.onclick = () => changeEasterEgg();
        }

        document.querySelectorAll('.ao3-save-page').forEach((btn) => {
            btn.onclick = () => exportSinglePage();
        });

        const prevBtn = document.getElementById('ao3-report-prev');
        const nextBtn = document.getElementById('ao3-report-next');
        if (prevBtn) {
            prevBtn.onclick = async () => {
                if (currentPage > 0) { currentPage--; await renderPage(); }
            };
        }
        if (nextBtn) {
            nextBtn.onclick = async () => {
                if (currentPage < PAGE_RENDERERS.length - 1) { currentPage++; await renderPage(); }
            };
        }

        if (currentPage === PAGE_RENDERERS.length - 1) {
            const btn = document.getElementById('ao3-report-export');
            if (btn) btn.onclick = () => exportLongImage();
        }
    }

    function bindCloudWordInteraction(scope) {
        const root = scope || document;
        root.querySelectorAll('.ao3-cloud-word').forEach((el) => {
            if (el.dataset.bound === '1') return;
            el.dataset.bound = '1';

            el.addEventListener('mouseenter', () => {
                el.style.filter = 'brightness(1.1)';
                el.style.textShadow = '0 0 6px rgba(144,0,0,.4)';
            });
            el.addEventListener('mouseleave', () => {
                el.style.filter = '';
                el.style.textShadow = '';
            });
            el.addEventListener('click', (e) => {
                e.stopPropagation();
                const word = decodeURIComponent(el.getAttribute('data-cloud-word') || '');
                const write = parseFloat(el.getAttribute('data-cloud-write') || '0');
                const read = parseFloat(el.getAttribute('data-cloud-read') || '0');
                const weight = parseFloat(el.getAttribute('data-cloud-weight') || '0');
                showCloudWordPopover(el, word, write, read, weight);
            });
        });
    }

    // 17.彩蛋 Easter egg！复活吧！

    async function buildEasterEgg(yearWorks) {
        const countWords = (s) => {
            if (!s) return 0;
            const hanCount = (s.match(/[\u4e00-\u9fa5\u3400-\u4dbf]/g) || []).length;
            const rest = s.replace(/[\u4e00-\u9fa5\u3400-\u4dbf]/g, ' ');
            const enNumCount = (rest.match(/[A-Za-z0-9]+/g) || []).length;
            return hanCount + enNumCount;
        };

        const truncateByWords = (text, maxWords) => {
            const chars = Array.from(text);
            let acc = '';
            for (const ch of chars) {
                acc += ch;
                if (countWords(acc) >= maxWords) {
                    return acc + '……';
                }
            }
            return acc;
        };

        const candidates = yearWorks.filter((w) => w.words > 2000);
        if (candidates.length < 3) return null;

        const sorted = candidates.slice().sort((a, b) => {
            const ra = a.words / Math.max(a.chapters, 1);
            const rb = b.words / Math.max(b.chapters, 1);
            return rb - ra;
        });
        const work = pickOne(candidates);
        if (!work || !work.link) return null;

        let detail;
        try {
            detail = await fetchDocWithRetry(work.link, 4).then((doc) => {
                const links = [];
                doc.querySelectorAll('#chapter_index option, select#selected_id option').forEach((opt) => {
                    const v = opt.getAttribute('value');
                    if (!v) return;
                    let full;
                    if (/^https?:/.test(v)) full = v;
                    else if (/^\d+$/.test(v)) {
                        const wid = (work.link.match(/\/works\/(\d+)/) || [])[1];
                        full = `https://archiveofourown.org/works/${wid}/chapters/${v}`;
                    } else {
                        full = `https://archiveofourown.org${v.startsWith('/') ? '' : '/'}${v}`;
                    }
                    links.push(full);
                });
                if (links.length === 0) {
                    links.push(work.link + '?view_full_work=true');
                }
                return { chapterLinks: links };
            });
        } catch (e) {
            console.warn('[AO3 Report] 彩蛋详情页抓取失败', e);
            return null;
        }

        const chapterLinks = detail.chapterLinks || [];
        if (chapterLinks.length === 0) return null;

        const chapterUrl = pickOne(chapterLinks);

        let paras = [];
        try {
            paras = await fetchChapterParagraphs(chapterUrl);
        } catch (e) {
            paras = [];
        }
        if (!paras.length) return null;

        let idx = Math.floor(Math.random() * paras.length);
        let text = paras[idx];

        if (countWords(text) < 40) {
            let j = idx + 1;
            while (countWords(text) < 40 && j < paras.length) {
                text += '<br>' + paras[j];
                j++;
            }
            let k = idx - 1;
            while (countWords(text) < 40 && k >= 0) {
                text = paras[k] + '<br>' + text;
                k--;
            }
        }

        let finalText = text;
        if (countWords(finalText) > 120) {
            finalText = truncateByWords(finalText, 120);
        }

        let chapterLabel = '';
        const cm = chapterUrl.match(/\/chapters\/(\d+)/);
        if (cm) chapterLabel = `第 ${chapterLinks.indexOf(chapterUrl) + 1} 章`;

        return {
            title: work.title,
            workLink: work.link,
            chapterLabel,
            text: finalText,
            texts: [
                { text: finalText, chapterLabel: chapterLabel }
            ],
            workWords: work.words,
            workChapters: work.chapters,
            chapterLinks: chapterLinks,
        };
    }

    async function pickOneEggParagraph(yearWorks) {
        const candidates = (yearWorks || []).filter((w) => w.link && w.words > 2000);
        if (!candidates.length) return null;

        const work = pickOne(candidates);

        let chapterLinks = [];
        try {
            const doc = await fetchDocWithRetry(work.link, 4);
            doc.querySelectorAll('#chapter_index option, select#selected_id option').forEach((opt) => {
                const v = opt.getAttribute('value');
                if (!v) return;
                let full;
                if (/^https?:/.test(v)) full = v;
                else if (/^\d+$/.test(v)) {
                    const wid = (work.link.match(/\/works\/(\d+)/) || [])[1];
                    full = `https://archiveofourown.org/works/${wid}/chapters/${v}`;
                } else {
                    full = `https://archiveofourown.org${v.startsWith('/') ? '' : '/'}${v}`;
                }
                chapterLinks.push(full);
            });
        } catch (e) {
            return null;
        }

        if (!chapterLinks.length) {
            chapterLinks.push(work.link + '?view_full_work=true');
        }

        const chapterUrl = pickOne(chapterLinks);

        let paras = [];
        try {
            paras = await fetchChapterParagraphs(chapterUrl);
        } catch (e) {
            paras = [];
        }
        if (!paras.length) return null;

        const countWords = (s) => {
            if (!s) return 0;
            const hanCount = (s.match(/[\u4e00-\u9fa5\u3400-\u4dbf]/g) || []).length;
            const rest = s.replace(/[\u4e00-\u9fa5\u3400-\u4dbf]/g, ' ');
            const enNumCount = (rest.match(/[A-Za-z0-9]+/g) || []).length;
            return hanCount + enNumCount;
        };

        const truncateByWords = (text, maxWords) => {
            const chars = Array.from(text);
            let acc = '';
            for (const ch of chars) {
                acc += ch;
                if (countWords(acc) >= maxWords) {
                    return acc + '……';
                }
            }
            return acc;
        };

        let idx = Math.floor(Math.random() * paras.length);
        let text = paras[idx];

        if (countWords(text) < 40) {
            let j = idx + 1;
            while (countWords(text) < 40 && j < paras.length) {
                text += '<br>' + paras[j];
                j++;
            }
            let k = idx - 1;
            while (countWords(text) < 40 && k >= 0) {
                text = paras[k] + '<br>' + text;
                k--;
            }
        }

        let finalText = text;
        if (countWords(finalText) > 120) {
            finalText = truncateByWords(finalText, 120);
        }

        let chapterLabel = '';
        const cm = chapterUrl.match(/\/chapters\/(\d+)/);
        if (cm) chapterLabel = `第 ${chapterLinks.indexOf(chapterUrl) + 1} 章`;

        return {
            text: finalText,
            chapterLabel,
            workTitle: work.title,
            workLink: work.link,
            workWords: work.words,
            workChapters: work.chapters,
        };
    }

    async function changeEasterEgg() {
        const e = reportData && reportData.easterEgg;
        if (!e) return;

        const yearWorks = reportData.yearWorksForSort || [];
        const candidates = yearWorks.filter((w) => w.link && w.words > 2000);
        if (!candidates.length) return;

        const statusEl = document.getElementById('ao3-egg-change-status');
        const btn = document.getElementById('ao3-egg-change');

        const setStatus = (txt) => { if (statusEl) statusEl.textContent = txt || ''; };

        setStatus(t('eggChangeLoading'));
        if (btn) {
            btn.disabled = true;
            btn.style.opacity = '0.6';
            btn.style.cursor = 'wait';
        }

        try {
            const picked = await pickOneEggParagraph(yearWorks);
            if (!picked) {
                setStatus(t('eggChangeFail'));
                if (btn) {
                    btn.disabled = false;
                    btn.style.opacity = '';
                    btn.style.cursor = 'pointer';
                }
                return;
            }

            e.title = picked.workTitle;
            e.workLink = picked.workLink;
            e.workWords = picked.workWords;
            e.workChapters = picked.workChapters;
            e.chapterLabel = picked.chapterLabel;
            e.text = picked.text;
            e.texts = [{ text: picked.text, chapterLabel: picked.chapterLabel }];

            reportData.murmurs.easterEggOpening = pickOne(MURMURS.easterEggOpening);
            reportData.murmurs.easterEggEnding = pickOne(MURMURS.easterEggEnding);

            const idx = PAGE_RENDERERS.findIndex((fn) => fn.toString().includes('pageEasterEgg'));
            if (idx >= 0 && currentPage === idx) {
                await renderPage();
            }
        } catch (err) {
            console.warn('[AO3 Report] 彩蛋换一段失败', err);
            setStatus(t('eggChangeFail'));
            if (btn) {
                btn.disabled = false;
                btn.style.opacity = '';
                btn.style.cursor = 'pointer';
            }
        }
    }

    // 18.导出图片 单页/长图

    async function convertSvgToImage(container) {
        const svgs = container.querySelectorAll('svg');
        for (const svg of svgs) {
            try {
                const svgClone = svg.cloneNode(true);
                const svgData = new XMLSerializer().serializeToString(svgClone);
                const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(svgBlob);
                const img = new Image();
                await new Promise((res, rej) => {
                    img.onload = res;
                    img.onerror = rej;
                    img.src = url;
                });
                const canvas = document.createElement('canvas');
                const scale = 2;
                const w = svg.clientWidth || svg.width.baseVal.value || 180;
                const h = svg.clientHeight || svg.height.baseVal.value || 180;
                canvas.width = w * scale;
                canvas.height = h * scale;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(url);

                const dataUrl = canvas.toDataURL('image/png');
                const imgEl = document.createElement('img');
                imgEl.src = dataUrl;
                imgEl.width = w;
                imgEl.height = h;
                imgEl.style.display = 'block';
                imgEl.style.margin = '0 auto';
                svg.parentNode.replaceChild(imgEl, svg);
            } catch (e) {
                console.warn('[AO3 Report] 转换失败', e);
            }
        }
    }

    const EXPORT_USERNAME_MODES = ['full', 'tail', 'hidden'];

    function exportDisplayUsername(username, mode) {
        if (mode === 'hidden') return '';
        if (mode === 'tail') {
            const chars = Array.from(String(username || ''));
            return chars.length > 1 ? `****${chars[chars.length - 1]}` : '****';
        }
        return String(username || '');
    }

    function exportFileIdentity(username, mode) {
        if (mode === 'hidden') return 'anonymous';
        return exportDisplayUsername(username, mode);
    }

    async function exportSinglePage(mode = 'full', options = {}) {
        const r = reportData;
        const originalUsername = reportUsername;
        const username = exportDisplayUsername(originalUsername, mode);
        const W = 580;

        let pageHtml;
        const previousReportUsername = reportUsername;
        reportUsername = username;
        try {
            pageHtml = PAGE_RENDERERS[currentPage](r);
        } finally {
            reportUsername = previousReportUsername;
        }
        pageHtml = pageHtml.split(CHEVRON_SVG).join('');
        const cloudIdx = PAGE_RENDERERS.findIndex((fn) => fn.toString().includes('pageCloud'));
        if (currentPage === cloudIdx) {
            const cloudHtml = await renderCloud(r.cloudData, { animate: false, mode: CLOUD_MODE });
            pageHtml = pageHtml.replace('<div id="cloud-mount"></div>', cloudHtml);
        }

        const container = document.createElement('div');
        container.style.cssText = `
            position: fixed; left: -99999px; top: 0;
            width: ${W}px; background: #fff; color: #222;
            font-family: Georgia, "Songti SC", serif; padding: 36px 36px 35px 36px;
            box-sizing: border-box;
        `;

        const styleEl = document.getElementById('ao3-report-styles');
        let cssText = '';
        if (styleEl) {
            cssText = styleEl.textContent.replace(/#ao3-report-panel /g, '');
        }

        container.innerHTML = `
            <style>${cssText}
                .story-line { font-size: 17px; line-height: 2.2; margin: 16px 0; color: #333; }
                .hl { color: #900; font-weight: bold; font-size: 24px; }
                .hl-lg { color: #900; font-weight: bold; font-size: 28px; }
                .section-title { font-size: 28px; font-weight: bold; color: #900;
                    border-left: 6px solid #900; padding-left: 14px; }
                .note { font-size: 12px; color: #777; font-weight: normal; }
                .note-block { font-size: 13px; color: #777; line-height: 1.7; }
            </style>
                <div style="background:#900;color:#fff;padding:36px 24px;text-align:center;margin:-36px -36px 28px -36px;">
                <div style="font-size:16px;letter-spacing:6px;opacity:.85;">ANNUAL REPORT</div>
                <div style="font-size:32px;font-weight:bold;margin-top:12px;font-family:Georgia,serif;">
                    AO3 ${TARGET_YEAR}${username ? ` · ${username}` : ''}
                </div>
            </div>
            ${pageHtml}
            <div style="background:#900;color:#fff;padding:24px;text-align:center;margin:30px -36px -40px -36px;">
                <div style="font-size:18px;font-weight:bold;font-family:Georgia,serif;">Archive of Our Own</div>
                <div style="font-size:11px;opacity:.8;margin-top:4px;">archiveofourown.org</div>
            </div>
        `;

        container.querySelectorAll('.ao3-cloud-filter').forEach((btn) => {
            const m = btn.getAttribute('data-mode');
            if (m === CLOUD_MODE) {
                btn.style.background = '#900';
                btn.style.color = '#fff';
            } else {
                btn.style.background = '#fff';
                btn.style.color = '#900';
            }
        });
        container.querySelectorAll('.ao3-top-sort').forEach((btn) => {
            const k = btn.getAttribute('data-sort');
            if (k === TOP_SORT) {
                btn.style.background = '#900';
                btn.style.color = '#fff';
            } else {
                btn.style.background = '#fff';
                btn.style.color = '#900';
            }
        });
        container.querySelectorAll('.ao3-save-page').forEach((b) => b.remove());
        container.querySelectorAll('#ao3-egg-change, #ao3-egg-change-status, #ao3-egg-note').forEach((el) => el.remove());
        container.querySelectorAll('#cloud-weight-note').forEach((el) => el.remove());
        container.querySelectorAll('a').forEach((a) => {
            a.style.borderBottom = 'none';
            a.style.textDecoration = 'none';
            a.style.color = '#900';
        });

        container.querySelectorAll('.ao3-bar-fill').forEach((el) => {
            const t = parseFloat(el.getAttribute('data-target') || '0');
            el.style.transition = 'none';
            el.style.width = t + '%';
        });

        container.querySelectorAll('.ao3-count').forEach((el) => {
            const t = parseInt(el.getAttribute('data-target') || '0', 10);
            const s = el.getAttribute('data-suffix') || '';
            el.textContent = t.toLocaleString() + s;
        });

        container.querySelectorAll('.ao3-pie-svg').forEach((svg) => {
            const wrap = svg.closest('[data-pie-cx]');
            if (!wrap) return;
            const cx = parseFloat(wrap.getAttribute('data-pie-cx'));
            const cy = parseFloat(wrap.getAttribute('data-pie-cy'));
            const r = parseFloat(wrap.getAttribute('data-pie-r'));
            svg.querySelectorAll('.ao3-pie-slice').forEach((el) => {
                if (el.tagName.toLowerCase() === 'circle') return;
                const a1 = parseFloat(el.getAttribute('data-a1'));
                const a2 = parseFloat(el.getAttribute('data-a2'));
                if (isNaN(a1) || isNaN(a2)) return;
                const rad1 = (a1 * Math.PI) / 180;
                const rad2 = (a2 * Math.PI) / 180;
                const x1 = cx + r * Math.cos(rad1);
                const y1 = cy + r * Math.sin(rad1);
                const x2 = cx + r * Math.cos(rad2);
                const y2 = cy + r * Math.sin(rad2);
                const angle = a2 - a1;
                const largeArc = angle > 180 ? 1 : 0;
                el.setAttribute('d',
                    `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`
                );
            });
        });

        document.body.appendChild(container);
        await sleep(500);

        await convertSvgToImage(container);

        let canvas = null;
        try {
            const ok = await tryLoadHtml2Canvas();
            if (ok) {
                canvas = await window.html2canvas(container, {
                    backgroundColor: '#ffffff',
                    scale: 2,
                    useCORS: true,
                    logging: false,
                    windowWidth: W,
                    width: W,
                });
            }
        } catch (e) { console.warn(e); }

        if (!canvas) {
            try { canvas = await svgFallback(container); } catch (e) { console.warn(e); }
        }

        container.remove();

        if (!canvas) {
            alert('生成失败 请刷新重试');
            return;
        }

        if (options.returnCanvas) return canvas;
        showPreview(canvas, originalUsername, getPageShortName(), {
            mode: mode,
            renderer: (nextMode) => exportSinglePage(nextMode, { returnCanvas: true }),
        });
        return null;
    }

        function chooseSections(sections) {
        return new Promise((resolve) => {
            const old = document.getElementById('ao3-sec-choose');
            if (old) old.remove();

            const isZh = LANG === 'zh';

            const overlay = document.createElement('div');
            overlay.id = 'ao3-sec-choose';
            overlay.style.cssText = `
                position: fixed; top:0; left:0; width:100vw; height:100vh;
                background: rgba(0,0,0,.5); z-index: 2147483647;
                display:flex; align-items:center; justify-content:center;
                padding:20px; box-sizing:border-box;
                font-family: Georgia, "Songti SC", serif;
                animation: ao3PageFadeIn 0.3s ease both;
            `;

            const box = document.createElement('div');
            box.style.cssText = `
                background:#fff; border:2px solid #900; border-radius:10px;
                width:440px; max-width:100%; max-height:82vh; overflow:hidden;
                display:flex; flex-direction:column;
                box-shadow:0 12px 48px rgba(0,0,0,.5);
            `;

            box.innerHTML = `
                <div style="background:#900;color:#fff;padding:14px 20px;
                            display:flex;justify-content:space-between;align-items:center;
                            flex-shrink:0;">
                    <b style="font-size:16px;">${isZh ? '选择导出内容' : 'Select sections'}</b>
                    <span id="ao3-sec-x" style="cursor:pointer;font-size:20px;line-height:1;">×</span>
                </div>
                <div id="ao3-sec-list" style="padding:16px 20px;overflow-y:auto;flex:1;
                            font-size:14px;color:#333;line-height:2.1;">
                    ${sections.map((s, i) => `
                        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                            <input type="checkbox" data-idx="${i}" checked
                                   style="width:16px;height:16px;accent-color:#900;flex-shrink:0;">
                            <span>${s.label}</span>
                        </label>
                    `).join('')}
                </div>
                <div style="padding:12px 20px;border-top:1px solid #eee;background:#fafafa;
                            display:flex;gap:10px;justify-content:space-between;align-items:center;
                            flex-shrink:0;">
                    <div style="display:flex;gap:10px;">
                        <button id="ao3-sec-all"
                            style="padding:6px 14px;cursor:pointer;background:#fff;color:#900;
                                   border:1px solid #900;border-radius:4px;font-size:13px;
                                   font-family:inherit;">
                            ${isZh ? '全选' : 'All'}
                        </button>
                        <button id="ao3-sec-none"
                            style="padding:6px 14px;cursor:pointer;background:#fff;color:#900;
                                   border:1px solid #900;border-radius:4px;font-size:13px;
                                   font-family:inherit;">
                            ${isZh ? '全不选' : 'None'}
                        </button>
                    </div>
                    <button id="ao3-sec-ok"
                        style="padding:8px 28px;cursor:pointer;background:#900;color:#fff;
                               border:none;border-radius:4px;font-size:14px;font-family:inherit;">
                        ${isZh ? '导出' : 'Export'}
                    </button>
                </div>
            `;

            overlay.appendChild(box);
            document.body.appendChild(overlay);

            const listEl = box.querySelector('#ao3-sec-list');
            const boxes = () => Array.from(listEl.querySelectorAll('input[type=checkbox]'));

            box.querySelector('#ao3-sec-all').onclick = () => boxes().forEach((b) => b.checked = true);
            box.querySelector('#ao3-sec-none').onclick = () => boxes().forEach((b) => b.checked = false);
            box.querySelector('#ao3-sec-x').onclick = () => { overlay.remove(); resolve(null); };

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) { overlay.remove(); resolve(null); }
            });

            box.querySelector('#ao3-sec-ok').onclick = () => {
                const chosen = boxes().filter((b) => b.checked)
                    .map((b) => sections[parseInt(b.getAttribute('data-idx'), 10)]);
                if (!chosen.length) {
                    alert(isZh ? '请至少选择一个板块' : 'Please select at least one section');
                    return;
                }
                overlay.remove();
                resolve(chosen);
            };
        });
    }

    async function exportLongImage(mode = 'full', options = {}) {
        const statusEl = document.getElementById('ao3-report-export-status');
        const setStatus = (t) => { if (statusEl) statusEl.textContent = t; };

        setStatus(t('preparing'));

        const r = reportData;
        const originalUsername = reportUsername;
        const username = exportDisplayUsername(originalUsername, mode);
        const W = 580;

        const container = document.createElement('div');
        container.style.cssText = `
            position: fixed; left: -99999px; top: 0;
            width: ${W}px; background: #fff; color: #222;
            font-family: Georgia, "Songti SC", serif;
        `;

        const cloudHtml = await renderCloud(r.cloudData, { animate: false, mode: CLOUD_MODE });

        const pageStyle = `
            .hl { color: #900; font-weight: bold; font-size: 24px; }
            .hl-lg { color: #900; font-weight: bold; font-size: 28px; }
            .story-line { font-size: 19px; line-height: 2.2; margin: 18px 0; color: #333; }
            .section-title {
                font-size: 32px; font-weight: bold; color: #900;
                border-left: 6px solid #900; padding-left: 14px; margin-bottom: 26px;
            }
            .note { font-size: 13px; color: #777; font-weight: normal; }
            .note-block { font-size: 14px; color: #777; line-height: 1.7; }
            .export-page { padding: 40px 36px; }
            .murmur-export {
                font-size: 17px; color: #555; font-weight: 600; font-style: italic;
                margin: 7px 0 22px 0; padding-left: 12px;
                border-left: 3px solid #e8c8c8; line-height: 1.9;
            }
        `;

        const cloudMurmurHtml = (r.cloudData && r.cloudData.length > 0)
            ? `<p class="murmur-export">${r.murmurs.cloud || ''}</p>`
            : '';

        const cloudPageHtml = `
            <div class="section-title">☁️ 年度云图</div>
            <p class="story-line note-block">看看你这一年在 AO3 的关键词吧</p>
            <div style="display:flex;justify-content:space-around;margin:16px 0;
                        background:#fdf5f5;border-radius:8px;padding:12px 4px;">
                ${(() => {
                    const keywords = [];
                    if (r.topRelation) keywords.push({ label: 'Relationship', value: r.topRelation[0] });
                    if (r.topCategory) keywords.push({ label: 'Categories', value: r.topCategory[0] });
                    if (r.topFandom) keywords.push({ label: 'Fandom', value: r.topFandom[0] });
                    return keywords.map((k) => `
                        <div style="text-align:center;flex:1;padding:8px;">
                            <div style="font-size:16px;color:#777;letter-spacing:2px;">${k.label}</div>
                            <div style="font-size:19px;font-weight:bold;color:#900;margin-top:8px;
                                        word-break:break-word;line-height:1.4;">${k.value}</div>
                        </div>
                    `).join('');
                })()}
            </div>
            ${cloudHtml}
            ${cloudMurmurHtml}
        `;

        const topCPExportList = CP_SORT === 'words' ? r.topCPsByWords : r.topCPsByCount;
        const topCPExportHtml = `
            <div class="section-title">💕 年度十大 CP</div>
            ${topCPExportList && topCPExportList.length ? `
                <p class="story-line note-block">（${CP_SORT === 'words' ? '按字数' : '按篇数'}排序）</p>
                ${topCPExportList.map((entry, i) => {
                    const cpNameSize = entry.cp.length > 45 ? '20px' : (entry.cp.length > 28 ? '22px' : '24px');
                    return `
                    <div style="padding:12px 0;border-bottom:1px solid #f0e0e0;">
                        <div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 8px;
                                    overflow-wrap:anywhere;word-break:break-word;">
                            <span style="font-size:${cpNameSize};line-height:1.35;font-weight:700;color:#900;overflow-wrap:anywhere;word-break:break-word;">${i + 1}. ${escapeHtml(entry.cp)}</span>
                            <span style="font-size:15px;line-height:1.5;color:#222;">
                                ${entry.count.toLocaleString()} 篇 · ${entry.words.toLocaleString()} 字
                            </span>
                        </div>
                    </div>
                `;
                }).join('')}
            ` : '<p class="story-line">今年没有可以统计的 CP 关系。</p>'}
        `;

        const cpSummaryHtml = `
            <div class="section-title">💕 年度 CP </div>
            ${r.cpSummary ? `
                <div style="text-align:center;padding:20px 10px;">
                    <div style="font-size:14px;color:#777;letter-spacing:3px;">YOUR ANNUAL CP</div>
                    <div style="font-size:40px;font-weight:bold;color:#900;margin-top:18px;
                                line-height:1.3;word-break:break-word;">${r.cpSummary.cp}</div>
                    <div style="margin-top:32px;display:flex;gap:16px;justify-content:center;">
                        <div style="flex:1;max-width:200px;background:#fdf5f5;border-radius:10px;
                                    padding:22px 14px;border:1px solid #f0dcdc;">
                            <div style="font-size:16px;color:#900;letter-spacing:2px;">做饭</div>
                            <div style="font-size:36px;font-weight:bold;color:#900;margin-top:10px;">
                                ${r.cpSummary.writeWorks}
                            </div>
                            <div style="font-size:13px;color:#777;margin-top:2px;">篇</div>
                            <div style="font-size:15px;color:#333;margin-top:14px;">
                                <b style="color:#900;">${r.cpSummary.writeWords.toLocaleString()}</b> 字
                            </div>
                        </div>
                        <div style="flex:1;max-width:200px;background:#fdf5f5;border-radius:10px;
                                    padding:22px 14px;border:1px solid #f0dcdc;">
                            <div style="font-size:16px;color:#900;letter-spacing:2px;">食用</div>
                            <div style="font-size:36px;font-weight:bold;color:#900;margin-top:10px;">
                                ${r.cpSummary.readWorks}
                            </div>
                            <div style="font-size:13px;color:#777;margin-top:2px;">篇</div>
                            <div style="font-size:15px;color:#333;margin-top:14px;">
                                <b style="color:#900;">${r.cpSummary.readWords.toLocaleString()}</b> 字
                            </div>
                        </div>
                    </div>
                    <div style="margin-top:28px;font-size:16px;color:#333;line-height:2;">
                        ${r.cpSummary.writeWorks > 0 ? r.murmurs.cpSummaryWrite + '<br>' : ''}
                        ${r.cpSummary.readWorks > 0 ? r.murmurs.cpSummaryRead : ''}
                    </div>
                    <div style="margin-top:18px;font-size:20px;color:#900;font-weight:bold;">
                        ${r.cpSummary.cp}，是你的年度 CP ！
                    </div>
                </div>
            ` : `<p class="story-line">今年没有可以统计的 CP 关系。</p>`}
        `;

        const murmurExport = (text) => text
            ? `<p style="font-size:17px;color:#555;font-weight:600;font-style:italic;
                         margin:7px 0 22px 0;padding-left:12px;
                         border-left:3px solid #e8c8c8;line-height:1.9;">${text}</p>`
            : '';

        const eggTexts = r.easterEgg
            ? (r.easterEgg.texts || [{ text: r.easterEgg.text, chapterLabel: r.easterEgg.chapterLabel }])
            : [];

        const easterEggHtml = r.easterEgg ? `
            <div class="section-title">🎁 彩蛋：你还记得这段话吗？</div>
            <div style="padding:20px 6px;">
                ${eggTexts.map((p) => `
                    <div style="background:#fdf5f5;border-left:4px solid #900;border-radius:6px;
                                padding:26px 22px;font-size:20px;line-height:2;color:#333;
                                font-family:Georgia, "Songti SC", serif;margin-bottom:14px;">
                        ${p.text}
                        <div style="text-align:right;margin-top:10px;font-size:13px;color:#888;">
                            ——《${r.easterEgg.title}》 ${p.chapterLabel}
                        </div>
                    </div>
                `).join('')}
                <div style="margin-top:26px;font-size:16px;color:#333;line-height:2;">
                    ${r.murmurs.easterEggOpening}
                </div>
                <div style="margin-top:8px;font-size:14px;color:#777;line-height:1.9;">
                    这篇《${r.easterEgg.title}》你写了 ${r.easterEgg.workWords.toLocaleString()} 字，
                    共 ${r.easterEgg.workChapters} 章。
                </div>
                ${murmurExport(r.murmurs.easterEggEnding)}
            </div>
        ` : '';

        const hasWriting = (r.totalWorks || 0) > 0
            || (r.totalChapters || 0) > 0
            || (r.yearWorksForSort && r.yearWorksForSort.length > 0);
        const hasReading = (r.readWorks || 0) > 0;
        const sections = [
            { id: 'welcome',    label: LANG === 'zh' ? '欢迎页' : 'Welcome',              html: () => pageWelcome(r, username, true) },
            { id: 'cooking',    label: LANG === 'zh' ? '做饭记录' : 'Cooking',            html: () => pageCookingFull(r) },
            { id: 'harvest',    label: LANG === 'zh' ? '收获记录' : 'Harvest',            html: () => pageHarvestExport(r) },
            { id: 'topworks',   label: LANG === 'zh' ? '高光作品' : 'Top Works',          html: () => pageTopWorksExport(r) },
            { id: 'ratio',      label: LANG === 'zh' ? '赞阅指数' : 'Kudos Ratio',        html: () => pageRatioExport(r) },
            { id: 'reading',    label: LANG === 'zh' ? '食用记录' : 'Reading',            html: () => pageReadingFullExport(r) },
            { id: 'reread',     label: LANG === 'zh' ? '反复回看' : 'Reread',             html: () => pageRereadExport(r) },
            { id: 'gender',     label: LANG === 'zh' ? '偏好分布' : 'Preferences',        html: () => pageGenderExport(r) },
            { id: 'readfandom', label: LANG === 'zh' ? '年度 Reading Fandoms' : 'Annual Reading Fandoms', html: () => pageReadFandomsExport(r) },
            { id: 'topcp',      label: LANG === 'zh' ? '年度十大 CP' : 'Top 10 CP',        html: () => topCPExportHtml },
            { id: 'cp',         label: LANG === 'zh' ? '年度 CP' : 'Annual CP',           html: () => cpSummaryHtml },
            { id: 'cloud',      label: LANG === 'zh' ? '年度云图' : 'Word Cloud',         html: () => cloudPageHtml },
            { id: 'numbers',    label: LANG === 'zh' ? '年度数字总结' : 'Numbers',        html: () => numberSummaryHtml },
        ].filter((section) => {
            if (['cooking', 'harvest', 'topworks', 'ratio'].includes(section.id)) return hasWriting;
            if (['reading', 'readfandom', 'reread'].includes(section.id)) return hasReading;
            if (section.id === 'welcome') return true;
            return hasWriting || hasReading;
        });
        if (r.easterEgg) {
            sections.push({ id: 'egg', label: LANG === 'zh' ? '彩蛋' : 'Easter Egg',html: () => easterEggHtml });
        }

        const allNumberCells = [
            { num: r.totalHits, label: 'Hits' },
            { num: r.totalKudos, label: 'Kudos' },
            { num: r.totalComments, label: '评论' },
            { num: r.totalBookmarks, label: '收藏' },
            { num: r.totalWorks, label: '作品' },
            { num: r.totalWords, label: '字' },
            { num: r.totalChapters, label: '章节' },
            { num: r.completedWorks, label: '完结' },
            { num: r.subscriptions, label: '作品订阅' },
            { num: r.readWorks, label: '阅读篇数' },
            { num: r.readWords, label: '阅读字数' },
        ].filter((c) => c.num > 0);

        const numberCell = (c) => `
            <div style="flex:1;text-align:center;padding:18px 6px;">
                <div style="font-size:34px;font-weight:bold;color:#900;line-height:1.2;
                            font-family:Georgia,serif;">
                    ${c.num.toLocaleString()}
                </div>
                <div style="font-size:14px;color:#777;margin-top:8px;letter-spacing:1px;">${c.label}</div>
            </div>
        `;

        let numberRowsHtml = '';
        for (let i = 0; i < allNumberCells.length; i += 2) {
            numberRowsHtml += '<div style="display:flex;">';
            numberRowsHtml += numberCell(allNumberCells[i]);
            if (allNumberCells[i + 1]) numberRowsHtml += numberCell(allNumberCells[i + 1]);
            else numberRowsHtml += '<div style="flex:1;"></div>';
            numberRowsHtml += '</div>';
        }

        let numberSummaryHtml = `<div class="section-title">📈 年度数字总结</div>`;
        if (allNumberCells.length === 0) {
            numberSummaryHtml += `<p class="story-line">今年没有可以统计的数据。</p>`;
        } else {
            numberSummaryHtml += `
                <div style="background:#fdf5f5;border-radius:10px;padding:8px 6px;margin:8px 0 20px;">
                    ${numberRowsHtml}
                </div>
            `;
            numberSummaryHtml += `<p class="murmur-export">${r.murmurs.numberSummary || ''}</p>`;
        }

        setStatus(LANG === 'zh' ? '请选择导出内容…' : 'Select sections...');
        let chosen;
        if (Array.isArray(options.chosenIds)) {
            const wanted = new Set(options.chosenIds);
            chosen = sections.filter((section) => wanted.has(section.id));
        } else {
            chosen = await chooseSections(sections);
            if (!chosen) {
                setStatus('');
                return;
            }
        }
        const chosenIds = chosen.map((section) => section.id);
        setStatus(t('preparing'));

        container.innerHTML = `
            <style>${pageStyle}</style>
            <div style="background:#900;color:#fff;padding:50px 24px;text-align:center;">
                <div style="font-size:16px;letter-spacing:6px;opacity:.85;">ANNUAL REPORT</div>
                <div style="font-size:40px;font-weight:bold;margin-top:16px;font-family:Georgia,serif;">
                    AO3 ${TARGET_YEAR}
                </div>
                <div style="font-size:18px;margin-top:12px;opacity:.9;">${username ? `${username} 的年度报告` : '年度报告'}</div>
            </div>
            ${chosen.map((s) => `<div class="export-page">${s.html()}</div>`).join('')}
            <div style="padding:44px 36px;background:#fff;text-align:center;border-top:1px dashed #eee;">
                <div style="font-size:20px;line-height:1.9;color:#333;">
                    ${r.summary}
                </div>
                <div style="font-size:18px;color:#900;font-weight:bold;margin-top:22px;line-height:1.9;">
                    感谢你在 AO3 留下的点点滴滴<br>我们明年再见
                </div>
            </div>
            <div style="padding:44px 36px;background:#900;color:#fff;text-align:center;">
                <div style="font-size:26px;font-weight:bold;font-family:Georgia,serif;">Archive of Our Own</div>
                <div style="font-size:13px;opacity:.8;margin-top:8px;">archiveofourown.org</div>
            </div>
        `;

        container.querySelectorAll('.ao3-count').forEach((el) => {
            const t = parseInt(el.getAttribute('data-target') || '0', 10);
            const s = el.getAttribute('data-suffix') || '';
            el.textContent = t.toLocaleString() + s;
        });

        container.querySelectorAll('.ao3-bar-fill').forEach((el) => {
            const t = parseFloat(el.getAttribute('data-target') || '0');
            el.style.transition = 'none';
            el.style.width = t + '%';
        });

        container.querySelectorAll('.ao3-pie-svg').forEach((svg) => {
            const wrap = svg.closest('[data-pie-cx]');
            if (!wrap) return;
            const cx = parseFloat(wrap.getAttribute('data-pie-cx'));
            const cy = parseFloat(wrap.getAttribute('data-pie-cy'));
            const r = parseFloat(wrap.getAttribute('data-pie-r'));
            svg.querySelectorAll('.ao3-pie-slice').forEach((el) => {
                if (el.tagName.toLowerCase() === 'circle') return;
                const a1 = parseFloat(el.getAttribute('data-a1'));
                const a2 = parseFloat(el.getAttribute('data-a2'));
                if (isNaN(a1) || isNaN(a2)) return;
                const rad1 = (a1 * Math.PI) / 180;
                const rad2 = (a2 * Math.PI) / 180;
                const x1 = cx + r * Math.cos(rad1);
                const y1 = cy + r * Math.sin(rad1);
                const x2 = cx + r * Math.cos(rad2);
                const y2 = cy + r * Math.sin(rad2);
                const angle = a2 - a1;
                const largeArc = angle > 180 ? 1 : 0;
                el.setAttribute('d',
                    `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`
                );
            });
        });

        document.body.appendChild(container);

        await sleep(500);

        await convertSvgToImage(container);

        let canvas = null;
        try {
            setStatus(t('loadingShot'));
            const ok = await tryLoadHtml2Canvas();
            if (ok) {
                setStatus(t('generatingImg'));
                canvas = await window.html2canvas(container, {
                    backgroundColor: '#ffffff',
                    scale: 2,
                    useCORS: true,
                    logging: false,
                    windowWidth: W,
                    width: W,
                });
            }
        } catch (e) { console.warn(e); }

        if (!canvas) {
            try {
                setStatus(t('fallbackImg'));
                canvas = await svgFallback(container);
            } catch (e) { console.warn(e); }
        }

        container.remove();

        if (!canvas) {
            setStatus(t('genFailed'));
            return;
        }

        if (options.returnCanvas) {
            setStatus('');
            return canvas;
        }
        setStatus('');
        showPreview(canvas, originalUsername, t('fullReport'), {
            mode: mode,
            renderer: (nextMode) => exportLongImage(nextMode, {
                returnCanvas: true,
                chosenIds: chosenIds,
            }),
        });
        return null;
    }

    // 19.导出长图合并 预览

    function pageCookingFull(r) {
        let html = `<div class="section-title">🍳 做饭记录</div>`;
        const lines = [];

        let firstLine = `这一年，你在 <b class="hl">${r.totalWorks}</b> 个作品里发布了 <b class="hl">${r.totalChapters}</b> 个新章节，写下了 <b class="hl">${r.totalWords.toLocaleString()}</b> 字`;
        if (r.avgWordsPerChapter > 0) {
            firstLine += `，平均每章 <b class="hl">${r.avgWordsPerChapter.toLocaleString()}</b> 字`;
        }
        firstLine += '。';
        lines.push(firstLine);
        if (r.anonymousWorkCount > 0) {
            lines.push(`其中，有 <b class="hl">${r.anonymousWorkCount}</b> 个是匿名作品。`);
        }

        lines.push(`今年，你一共完结了 <b class="hl">${r.completedWorks}</b> 个作品。`);

        if (r.longestWork) {
            lines.push(`你写下最多字的作品是《<b class="hl">${r.longestWork.title}</b>》，足足 <b class="hl">${r.longestWork.words.toLocaleString()}</b> 字。`);
        }

        if (r.firstWork) {
            const d = (r.firstWork.publishedDate || r.firstWork.dateText || '').replace(/-/g, '.');
            const isFinished = !!r.firstWork.completedInYear;
            const tail = isFinished ? '，已经完结啦。' : '，还没有完结，要记得填坑哦，大家还在等你。';
            lines.push(`《<b class="hl">${r.firstWork.title}</b>》是你今年的第一篇作品，发布于 <b class="hl">${d}</b>${tail}`);
        }

        lines.forEach((l) => { html += `<p class="story-line">${l}</p>`; });
        html += `<p class="murmur-export">${r.murmurs.complete || ''}</p>`;

        const lines2 = [];
        if (r.updateDays > 0) {
            lines2.push(`这一年，你有 <b class="hl">${r.updateDays}</b> 天发布了新章节。`);
        }
        if (r.longestUpdateSpan) {
            const spanWork = r.longestUpdateSpan;
            const start = (spanWork.firstAnnualChapterDate || '').replace(/-/g, '.');
            const end = (spanWork.lastAnnualChapterDate || '').replace(/-/g, '.');
            lines2.push(`更新跨度最长的是《<b class="hl">${spanWork.title}</b>》，从 <b class="hl">${start}</b> 到 <b class="hl">${end}</b>，共 <b class="hl">${spanWork.annualUpdateSpanDays}</b> 天。`);
        }
        if (r.topCP) {
            lines2.push(`你写得最多的 CP 是 <b class="hl">${r.topCP}</b>。`);
            lines2.push(`你为 TA 们写了 <b class="hl">${r.topCPWorks}</b> 篇作品，一共 <b class="hl">${r.topCPWords.toLocaleString()}</b> 字。`);
        }
        if (r.matureCount > 0) {
            lines2.push(`你写的 <b class="hl">${r.totalWorks}</b> 本作品里，有 <b class="hl">${r.matureCount}</b> 本带有车🚗 <span class="note">（Mature or Explicit）</span>。`);
        }
        lines2.forEach((l) => { html += `<p class="story-line">${l}</p>`; });
        html += `<p class="murmur-export">${r.murmurs.cooking || ''}</p>`;
        return html;
    }

    function pageHarvestExport(r) {
        let html = `<div class="section-title">✨ 收获记录</div>`;
        const parts = [];
        if (r.totalHits > 0) parts.push(`<b class="hl">${r.totalHits.toLocaleString()}</b> 次 Hits`);
        if (r.totalKudos > 0) parts.push(`<b class="hl">${r.totalKudos.toLocaleString()}</b> 个 Kudos`);
        if (r.totalComments > 0) parts.push(`<b class="hl">${r.totalComments.toLocaleString()}</b> 条评论`);
        if (r.totalBookmarks > 0) parts.push(`<b class="hl">${r.totalBookmarks.toLocaleString()}</b> 次 Bookmarks`);
        if (r.subscriptions > 0) parts.push(`<b class="hl">${r.subscriptions.toLocaleString()}</b> 次订阅`);
        if (parts.length) {
            html += `<p class="story-line">这一年，你的作品一共收获了：${parts.join('、')}。</p>`;
        }
        if (r.mostPopular) {
            html += `<p class="story-line">其中最受欢迎的是《<b class="hl">${r.mostPopular.title}</b>》，它获得了 <b class="hl">${r.mostPopular.kudos.toLocaleString()}</b> 个 Kudos。</p>`;
        }
        if (r.murmurs.harvest) html += `<p class="murmur-export">${r.murmurs.harvest}</p>`;

        if (r.topFan) {
            html += `<p class="story-line" style="margin-top:18px;"><b class="hl">${r.topFan.name}</b> 是你今年最忠实的读者，TA 为你留下了 <b class="hl">${r.topFan.kudos}</b> 个 Kudos 和 <b class="hl">${r.topFan.comments}</b> 条评论，明年还要一起玩耍呀。</p>`;
            if (r.otherFans && r.otherFans.length) {
                const names = r.otherFans.map((f) => f.name).join(' 和 ');
                html += `<p class="story-line" style="font-size:18px;color:#666;">还有 ${names} ，他们也有在默默关注你的作品。</p>`;
            }
        }
        return html;
    }

    function pageTopWorksExport(r) {
        let html = `<div class="section-title">🏆 你的高光作品</div>`;
        html += `<p class="story-line note-block">（按 Hits 排序的前五名）</p>`;
        html += r.topHits.map((w, i) => `
            <div style="padding:12px 0;border-bottom:1px solid #f0e0e0;">
                <div style="font-weight:bold;color:#900;font-size:20px;">
                    ${i + 1}. ${w.title}
                </div>
                <div style="font-size:11px;color:#666;margin-top:6px;">
                    ${w.chapters} 章 · ${w.words.toLocaleString()} 字 · Hits ${w.hits.toLocaleString()} · Kudos ${w.kudos.toLocaleString()} · Comments ${w.comments.toLocaleString()} · Bookmarks ${w.bookmarks.toLocaleString()}
                </div>
            </div>
        `).join('');
        if (r.murmurs.topWorks) html += `<p class="murmur-export">${r.murmurs.topWorks}</p>`;
        return html;
    }

    function pageRatioExport(r) {
        let html = `<div class="section-title">📊 赞阅指数 Top 5</div>`;
        html += `<p class="story-line note-block">（Kudos/(Hits/sqrt(Chapters))，不是传统意义上的赞阅比，数据仅供参考。仅统计 Hits ≥ 150 的作品）</p>`;
        const maxRatio = r.topRatio.length ? r.topRatio[0].ratio : 1;
        html += r.topRatio.map((w, i) => {
            const val = w.ratio.toFixed(2);
            const width = (w.ratio / maxRatio) * 100;
            return `
                <div style="margin:18px 0;">
                    <div style="font-size:20px;font-weight:600;color:#333;margin-bottom:8px;">
                        ${i + 1}. ${w.title}
                    </div>
                    <div style="display:flex;align-items:center;">
                        <div class="ao3-bar-fill" data-target="${width}" style="height:26px;border-radius:3px;"></div>
                        <span style="color:#900;font-weight:bold;font-size:18px;margin-left:10px;white-space:nowrap;">${val}</span>
                    </div>
                    <div style="font-size:11px;color:#777;margin-top:5px;">
                        ${w.chapters} 章 · Kudos ${w.kudos.toLocaleString()} · Hits ${w.hits.toLocaleString()}
                    </div>
                </div>
            `;
        }).join('');
        if (r.murmurs.ratio) html += `<p class="murmur-export">${r.murmurs.ratio}</p>`;
        return html;
    }

    function pageGenderExport(r) {
        let html = `<div class="section-title">❤️ 偏好分布</div>`;

        if (r.genderTotal) {
            html += `<div style="font-size:19px;font-weight:bold;color:#222;margin:16px 0 8px;">Categories</div>`;
            html += `<p class="story-line note-block">（统计你今年写和读的作品性别分类标签）</p>`;
            html += r.genderList.map((g) => `
                <div style="margin:22px 0;">
                    <div style="display:flex;justify-content:space-between;align-items:baseline;
                                font-size:19px;font-weight:600;margin-bottom:8px;">
                        <span>${g.label}</span>
                        <span style="color:#900;font-weight:bold;font-size:18px;">
                            ${g.pct.toFixed(1)}%<span class="note" style="margin-left:4px;">（${g.count} 个）</span>
                        </span>
                    </div>
                    <div style="height:26px;background:#f0e0e0;border-radius:5px;overflow:hidden;">
                        <div class="ao3-bar-fill" data-target="${g.pct}" style="background:#900;"></div>
                    </div>
                </div>
            `).join('');
        }

        if (r.murmurs.gender) html += `<p class="murmur-export">${r.murmurs.gender}</p>`;

        if (r.ratingList && r.ratingList.length) {
            html += `<div style="font-size:19px;font-weight:bold;color:#222;margin:25px 0 8px;">Rating</div>`;
            html += `<p class="story-line note-block">（统计你今年写和读的作品分级）</p>`;
            html += renderPie(r.ratingList);
        }

        if (!r.genderTotal && (!r.ratingList || !r.ratingList.length)) {
            html += `<p class="story-line">今年没有可统计的分类标签。</p>`;
        }

        return html;
    }

    function pageReadingFullExport(r) {
        let html = `<div class="section-title">🍽️ 食用记录</div>`;
        html += `<p class="story-line">这一年，你阅读了 <b class="hl">${r.readWorks.toLocaleString()}</b> 篇故事，大致浏览了 <b class="hl">${r.readWords.toLocaleString()}</b> 字。</p>`;

        html += `<p class="story-line" style="margin-top:22px;">你的阅读量大约相当于：</p>`;
        html += r.pickedBooks.map((b) =>
            `<p class="story-line" style="margin:8px 0 8px 24px;">· <b class="hl">${b.count}</b> 本《${b.name}》</p>`
        ).join('');

        html += `<p class="story-line" style="margin-top:18px;">这些文字，你大概要花 <b class="hl">${r.readMinutes.toLocaleString()}</b> 分钟读完。</p>`;
        html += `<p class="story-line">相当于：</p>`;
        html += r.pickedEvents.map((e) =>
            `<p class="story-line" style="margin:8px 0 8px 24px;">· ${e.verb} <b class="hl">${e.count.toLocaleString()}</b> ${e.unit}</p>`
        ).join('');
        if (r.murmurs.reading) html += `<p class="murmur-export">${r.murmurs.reading}</p>`;

        if (r.yesContinueCount > 0) {
            const note = r.yesContinueMethod === 'visited'
                ? '（按你读过的 Mature or Explicit 分级作品的访问次数累加）'
                : '（按你读过的 Mature or Explicit 分级作品数量估算）';
            html += `<p class="story-line" style="margin-top:24px;">这一年，你一共点击了 <b class="hl-lg">${r.yesContinueCount.toLocaleString()}</b> 次 <b class="hl">「Yes, Continue」</b><span class="note">${note}</span>。</p>`;
            if (r.murmurs.yes) html += `<p class="murmur-export">${r.murmurs.yes}</p>`;
        }

        if (r.bookmarkCount > 0) {
            html += `<p class="story-line" style="margin-top:18px;">你收藏了 <b class="hl">${r.bookmarkCount.toLocaleString()}</b> 篇别人的作品。</p>`;
            if (r.murmurs.bookmark) html += `<p class="murmur-export">${r.murmurs.bookmark}</p>`;
        }

        if (r.topAuthor) {
            html += `<p class="story-line" style="margin-top:18px;">你最爱的产出老师是 <b class="hl">${r.topAuthor.name}</b>，你读了 TA 的 <b class="hl">${r.topAuthor.count}</b> 篇作品，共翻开了 <b class="hl">${r.topAuthor.visits}</b> 次。</p>`;
            if (r.topAuthor.bestWork) {
                html += `<p class="story-line">其中，你读得最多的是《<b class="hl">${r.topAuthor.bestWork.title}</b>》，这篇作品，你反复点开回味了 <b class="hl">${r.topAuthor.bestWork.visited}</b> 次。</p>`;
            }
        }
        return html;
    }

    function pageReadFandomsExport(r) {
        let html = `<div class="section-title">📚 年度 Reading Fandoms</div>`;
        const list = FANDOM_SORT === 'words'
            ? r.topReadFandomsByWords
            : r.topReadFandoms;
        if (!list || !list.length) {
            html += `<p class="story-line">今年没有读过带 fandom 标签的作品。</p>`;
            return html;
        }
        html += `<p class="story-line note-block">（${FANDOM_SORT === 'words' ? '按阅读字数' : '按阅读篇数'}排序的前五）</p>`;
        const max = Math.max(1, list[0][FANDOM_SORT]);
        html += list.map((f, i) => {
            const metric = FANDOM_SORT === 'words' ? f.words : f.count;
            const width = Math.max(2, (metric / max) * 100);
            const fandomNameSize = f.name.length > 45 ? '16px' : '18px';
            return `
                <div style="margin:18px 0;">
                    <div style="margin-bottom:8px;overflow-wrap:anywhere;word-break:break-word;">
                        <span style="display:block;font-size:${fandomNameSize};line-height:1.45;font-weight:600;color:#333;">${i + 1}. ${escapeHtml(f.name)}</span>
                        <span style="display:block;font-size:13px;line-height:1.5;color:#555;font-weight:400;margin-top:2px;">
                            阅读 ${f.count.toLocaleString()} 篇 · ${f.words.toLocaleString()} 字
                        </span>
                    </div>
                    <div style="display:flex;align-items:center;">
                        <div class="ao3-bar-fill" data-target="${width}" style="height:18px;border-radius:3px;"></div>
                        <span style="color:#900;font-weight:bold;font-size:16px;margin-left:10px;white-space:nowrap;">
                            ${FANDOM_SORT === 'words' ? `${f.words.toLocaleString()} 字` : `${f.count} 篇`}
                        </span>
                    </div>
                </div>
            `;
        }).join('');
        return html;
    }

    function pageRereadExport(r) {
        let html = `<div class="section-title">🔁 你反复回看的作品</div>`;
        if (!r.topRead.length) {
            html += `<p class="story-line">今年没有重读记录。</p>`;
            return html;
        }
        html += `<p class="story-line note-block">（按访问次数排序的前五）</p>`;
        html += r.topRead.map((h, i) => `
            <div style="padding:12px 0;border-bottom:1px solid #f0e0e0;">
                <div style="font-weight:bold;color:#900;font-size:18px;">
                    ${i + 1}. ${h.title}
                </div>
                <div style="font-size:12px;color:#666;margin-top:6px;">
                    ${h.author ? '作者 ' + h.author + ' · ' : ''}点进 ${h.visited || 1} 次 · ${h.words.toLocaleString()} 字
                </div>
            </div>
        `).join('');
        if (r.murmurs.reread) html += `<p class="murmur-export">${r.murmurs.reread}</p>`;
        return html;
    }

    async function svgFallback(node) {
        const width = node.scrollWidth;
        const height = node.scrollHeight;
        const scale = 2;

        const clone = node.cloneNode(true);
        clone.style.position = 'static';
        clone.style.left = '0';

        const wrapper = document.createElement('div');
        wrapper.style.cssText = `width:${width}px;height:${height}px;background:#fff;`;
        wrapper.appendChild(clone);

        const html = new XMLSerializer().serializeToString(wrapper);

        const svg = `
            <svg xmlns="http://www.w3.org/2000/svg"
                 width="${width * scale}" height="${height * scale}">
                <foreignObject width="100%" height="100%">
                    <div xmlns="http://www.w3.org/1999/xhtml"
                         style="width:${width}px;height:${height}px;
                                transform:scale(${scale});transform-origin:0 0;
                                background:#fff;font-family: Georgia, "Songti SC", serif;">
                        ${html}
                    </div>
                </foreignObject>
            </svg>
        `;

        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });

        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        return canvas;
    }

    function canvasToBlob(canvas) {
        return new Promise((resolve) => {
            if (canvas.toBlob) canvas.toBlob(resolve, 'image/png');
            else {
                const dataUrl = canvas.toDataURL('image/png');
                const b64 = dataUrl.split(',')[1];
                const bin = atob(b64);
                const arr = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                resolve(new Blob([arr], { type: 'image/png' }));
            }
        });
    }

    const PAGE_NAME_MAP = {
        0: '欢迎',
        1: '做饭记录1',
        2: '做饭记录2',
        3: '收获记录',
        4: '高光作品',
        5: '赞阅指数',
        6: '食用记录1',
        7: '食用记录2',
        8: '阅读Fandom',
        9: '反复回看',
        10: '偏好分布',
        11: '年度CP',
        12: '年度云图',
        13: '年度数字总结',
    };

    function getPageLabel(i) {
        const map = {
            pageWelcome: LANG === 'zh' ? '欢迎页' : 'Welcome',
            pageCooking1: LANG === 'zh' ? '做饭记录' : 'Cooking',
            pageCooking2: LANG === 'zh' ? '做饭记录 2' : 'Cooking 2',
            pageHarvest: LANG === 'zh' ? '收获记录' : 'Harvest',
            pageTopWorks: LANG === 'zh' ? '高光作品' : 'Top Works',
            pageRatio: LANG === 'zh' ? '赞阅指数' : 'Kudos Ratio',
            pageReading1: LANG === 'zh' ? '食用记录' : 'Reading',
            pageReading2: LANG === 'zh' ? '食用记录 2' : 'Reading 2',
            pageReadFandoms: LANG === 'zh' ? '年度 Reading Fandoms' : 'Annual Reading Fandoms',
            pageReread: LANG === 'zh' ? '反复回看' : 'Reread',
            pageGender: LANG === 'zh' ? '偏好分布' : 'Preferences',
            pageTopCP: LANG === 'zh' ? '年度十大 CP' : 'Top 10 CP',
            pageCpSummary: LANG === 'zh' ? '年度 CP' : 'Annual CP',
            pageCloud: LANG === 'zh' ? '年度云图' : 'Word Cloud',
            pageNumberSummary: LANG === 'zh' ? '年度数字总结' : 'Numbers',
            pageEasterEgg: LANG === 'zh' ? '彩蛋' : 'Easter Egg',
            pageSummary: LANG === 'zh' ? '总结' : 'Summary',
            pageNoActivity: LANG === 'zh' ? '暂无记录' : 'No Activity',
        };
        const source = PAGE_RENDERERS[i] ? PAGE_RENDERERS[i].toString() : '';
        const name = (source.match(/page[A-Za-z0-9]+(?=\()/) || [])[0];
        if (name && map[name]) return map[name];
        if (i === PAGE_RENDERERS.length - 1) return LANG === 'zh' ? '总结' : 'Summary';
        return LANG === 'zh' ? `第 ${i + 1} 页` : `Page ${i + 1}`;
    }

    function getPageShortName() {
        const shortMap = {
            pageWelcome: '欢迎', pageCooking1: '做饭记录1', pageCooking2: '做饭记录2',
            pageHarvest: '收获记录', pageTopWorks: '高光作品', pageRatio: '赞阅指数',
            pageReading1: '食用记录1', pageReading2: '食用记录2',
            pageReadFandoms: '年度ReadingFandoms', pageReread: '反复回看',
            pageGender: '偏好分布', pageTopCP: '年度十大CP', pageCpSummary: '年度CP', pageCloud: '年度云图',
            pageNumberSummary: '年度数字总结', pageEasterEgg: '彩蛋',
            pageSummary: '总结', pageNoActivity: '暂无记录',
        };
        const source = PAGE_RENDERERS[currentPage] ? PAGE_RENDERERS[currentPage].toString() : '';
        const name = (source.match(/page[A-Za-z0-9]+(?=\()/) || [])[0];
        return shortMap[name] || `第${currentPage + 1}页`;
    }

    async function showPreview(canvas, username, pageName, options = {}) {
        const old = document.getElementById('ao3-report-preview');
        if (old) {
            if (old._ao3Close) old._ao3Close();
            else old.remove();
        }

        const renderer = options.renderer;
        const pageSuffix = pageName ? `-${pageName}` : '';
        const stableTimestamp = timestamp();
        const blobCache = new Map();
        let currentMode = options.mode || 'full';
        let switching = false;
        let closed = false;
        let pointerDownOnBackdrop = false;
        let pointerUpOnBackdrop = false;

        const currentFilename = (mode) =>
            `AO3-${TARGET_YEAR}-${exportFileIdentity(username, mode)}${pageSuffix}-${stableTimestamp}.png`;
        const modeLabel = (mode) => {
            if (mode === 'tail') return `图片署名：${exportDisplayUsername(username, 'tail')}`;
            if (mode === 'hidden') return '图片署名：不显示';
            return '图片署名：完整用户名';
        };

        const initialBlob = await canvasToBlob(canvas);
        blobCache.set(currentMode, {
            blob: initialBlob,
            url: URL.createObjectURL(initialBlob),
        });

        const preview = document.createElement('div');
        preview.id = 'ao3-report-preview';
        preview.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            z-index: 2147483647; background: rgba(0,0,0,.85);
            display: flex; align-items: center; justify-content: center;
            padding: 20px; box-sizing: border-box;
            cursor: pointer;
        `;
        preview.innerHTML = `
            <div id="ao3-preview-inner"
                 style="width:min(680px,100%);max-height:100%;display:flex;flex-direction:column;
                        align-items:center;cursor:default;">
                <div style="color:#fff;margin-bottom:12px;font-size:14px;font-family:Georgia,serif;">
                    ${t('imgGenerated')}
                </div>
                <div style="width:min(620px,100%);background:#fff;border-radius:11px;padding:12px 16px;
                            margin-bottom:12px;box-shadow:0 5px 18px rgba(0,0,0,.3);">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
                        <div style="min-width:0;color:#4a3732;">
                            <b style="display:block;font-size:14px;font-family:Georgia,'Microsoft YaHei',serif;">导出图片里的用户名</b>
                            <span style="display:block;margin-top:3px;color:#897c76;font-size:11px;">点击右侧按钮切换三种显示方式</span>
                        </div>
                        <button id="ao3-preview-mode"
                            style="flex:0 0 auto;min-width:172px;padding:10px 14px;border-radius:8px;
                                   border:1px solid #900;background:#fff;color:#900;cursor:pointer;
                                   font:700 14px Georgia,'Microsoft YaHei',serif;display:flex;
                                   align-items:center;justify-content:center;gap:8px;">
                            <span id="ao3-preview-mode-text" style="white-space:nowrap;"></span>
                            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
                                <path d="M13 5.5A5.5 5.5 0 1 0 13.3 9M13 2.5v3h-3"
                                      fill="none" stroke="currentColor" stroke-width="1.7"
                                      stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        </button>
                    </div>
                    <div id="ao3-preview-filename"
                         style="margin-top:8px;text-align:center;color:#897c76;font:11px Consolas,monospace;
                                overflow-wrap:anywhere;"></div>
                </div>
                <div style="position:relative;flex:1;min-height:0;overflow:auto;background:#fff;
                            border-radius:6px;box-shadow:0 8px 40px rgba(0,0,0,.6);
                            max-width:100%;-webkit-overflow-scrolling:touch;">
                    <img id="ao3-preview-image" src="${blobCache.get(currentMode).url}"
                         style="display:block;max-width:100%;height:auto;">
                    <div id="ao3-preview-loading"
                         style="display:none;position:absolute;inset:0;background:rgba(255,255,255,.82);
                                align-items:center;justify-content:center;color:#900;font-size:14px;
                                font-family:Georgia,'Microsoft YaHei',serif;">
                        正在切换显示方式…
                    </div>
                </div>
                <div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap;justify-content:center;">
                    <button id="ao3-preview-save"
                        style="padding:10px 30px;cursor:pointer;background:#900;color:#fff;
                               border:none;border-radius:4px;font-size:14px;font-family:Georgia,serif;">
                        ${t('saveImg')}
                    </button>
                    <button id="ao3-preview-close"
                        style="padding:10px 30px;cursor:pointer;background:#fff;color:#900;
                               border:1px solid #fff;border-radius:4px;font-size:14px;font-family:Georgia,serif;">
                        ${t('close')}
                    </button>
                </div>
                <div style="color:#bbb;font-size:11px;margin-top:10px;font-family:Georgia,serif;text-align:center;">
                    ${t('saveHint')}
                </div>
            </div>
        `;
        document.body.appendChild(preview);

        const modeButton = document.getElementById('ao3-preview-mode');
        const modeText = document.getElementById('ao3-preview-mode-text');
        const filenameEl = document.getElementById('ao3-preview-filename');
        const imageEl = document.getElementById('ao3-preview-image');
        const loadingEl = document.getElementById('ao3-preview-loading');

        const updateModeUi = () => {
            modeText.textContent = modeLabel(currentMode);
            filenameEl.textContent = `保存文件名：${currentFilename(currentMode)}`;
            imageEl.src = blobCache.get(currentMode).url;
        };
        updateModeUi();

        const closePreview = () => {
            if (closed) return;
            closed = true;
            document.removeEventListener('keydown', onKeyDown);
            for (const item of blobCache.values()) URL.revokeObjectURL(item.url);
            preview.remove();
        };
        preview._ao3Close = closePreview;

        const onKeyDown = (event) => {
            if (event.key === 'Escape') closePreview();
        };
        document.addEventListener('keydown', onKeyDown);

        preview.addEventListener('pointerdown', (event) => {
            pointerDownOnBackdrop = event.target === preview;
        });
        preview.addEventListener('pointerup', (event) => {
            pointerUpOnBackdrop = event.target === preview;
        });
        preview.addEventListener('pointercancel', () => {
            pointerDownOnBackdrop = false;
            pointerUpOnBackdrop = false;
        });
        preview.addEventListener('click', (event) => {
            if (event.target === preview && pointerDownOnBackdrop && pointerUpOnBackdrop) {
                closePreview();
            }
            pointerDownOnBackdrop = false;
            pointerUpOnBackdrop = false;
        });

        modeButton.onclick = async () => {
            if (switching || typeof renderer !== 'function') return;
            const index = EXPORT_USERNAME_MODES.indexOf(currentMode);
            const nextMode = EXPORT_USERNAME_MODES[(index + 1) % EXPORT_USERNAME_MODES.length];
            switching = true;
            modeButton.disabled = true;
            modeButton.style.opacity = '0.65';
            loadingEl.style.display = 'flex';
            try {
                if (!blobCache.has(nextMode)) {
                    const nextCanvas = await renderer(nextMode);
                    if (!nextCanvas) throw new Error('render failed');
                    const nextBlob = await canvasToBlob(nextCanvas);
                    const item = { blob: nextBlob, url: URL.createObjectURL(nextBlob) };
                    if (closed) {
                        URL.revokeObjectURL(item.url);
                        return;
                    }
                    blobCache.set(nextMode, item);
                }
                currentMode = nextMode;
                updateModeUi();
            } catch (e) {
                console.warn('[AO3 Report] 切换导出署名模式失败', e);
                alert(t('genFailed'));
            } finally {
                switching = false;
                modeButton.disabled = false;
                modeButton.style.opacity = '';
                loadingEl.style.display = 'none';
            }
        };

        document.getElementById('ao3-preview-save').onclick = async () => {
            const item = blobCache.get(currentMode);
            const filename = currentFilename(currentMode);
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
            const file = new File([item.blob], filename, { type: 'image/png' });

            if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ files: [file], title: 'AO3 年度报告' });
                    return;
                } catch (e) { /* ignore */ }
            }

            const link = document.createElement('a');
            link.download = filename;
            link.href = item.url;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        };
        document.getElementById('ao3-preview-close').onclick = closePreview;
    }

    //20. 好戏开始了。tmd我累了。开始页 抓取 报告生成

    async function useCachedReport(username, cached, options) {
        setBody(`
            <div style="text-align:center;padding:30px;">
                <div style="color:#900;font-size:15px;margin-bottom:16px;">
                    ${t('doneGenerating')}
                </div>
                <div style="height:10px;background:#f0e0e0;border-radius:5px;overflow:hidden;
                            max-width:340px;margin:0 auto;">
                    <div style="height:100%;width:100%;background:#900;"></div>
                </div>
            </div>
        `, { countUp: false, fade: false });
        await sleep(1000);

        const stats = cached.stats || null;
        const joinYear = cached.joinYear || null;
        const works = cached.works || [];
        const history = cached.history || [];
        const kudosMapByYear = cached.kudosMapByYear || {};
        const commentMap = cached.commentMap || {};

        reportData = buildReport(
            username, works, history, 0,
            stats, joinYear, kudosMapByYear, commentMap
        );

        const yearWorks = reportData.yearWorksForSort || [];
        const egg = options && options.skipNetwork ? null : await buildEasterEgg(yearWorks);
        reportData.easterEgg = egg;
        hasEasterEgg = !!egg;

        PAGE_RENDERERS = buildPageRenderers();
        currentPage = 0;
        await renderPage();
    }

    async function runReport() {
        cancelled = false;
        currentPage = 0;
        reportData = null;
        injectStyles();
        createPanel();

        const username = getCurrentUsername();
        if (!username) {
            setBody('<span style="color:#900;">' + t('noLogin') + '</span>');
            return;
        }
        reportUsername = username;
        reportAvatar = getUserAvatar();

        const avatarHtml = reportAvatar
            ? `<img src="${reportAvatar}" style="width:56px;height:56px;border-radius:50%;
                 object-fit:cover;border:2px solid #900;display:block;margin:0 auto 10px;">`
            : '';

        setBody(`
            <div style="text-align:center;padding:60px 10px 10px;">
                <div style="margin-bottom:26px;">
                    ${avatarHtml}
                    <div style='font-size:20px;color:#444;font-family:-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif;'>
                    Hi,&nbsp ${username}!</div>
                </div>
                <div style="color:#999;font-size:14px;margin-top:40px;">
                    ${t('readingYear')}<span class="ao3-spinner"></span>
                </div>
            </div>
        `, { countUp: false, fade: false });
        setFooter(0, 0);

        const base = `https://archiveofourown.org/users/${username}`;

        let statsOverview = null;
        let joinYearForYear = null;
        try {
            const statDoc = await fetchDoc(`${base}/stats`);
            const parsedStats = parseStatistics(statDoc);
            statsOverview = parsedStats.recognized ? parsedStats : null;
        } catch (e) { /* ignore */ }
        try {
            const profileDoc = await fetchDoc(`${base}/profile`);
            joinYearForYear = parseJoinYear(profileDoc);
        } catch (e) { /* ignore */ }

        await showUsageNotice();

        const yearSet = new Set();
        if (statsOverview && Array.isArray(statsOverview.years)) {
            statsOverview.years.forEach((year) => yearSet.add(parseInt(year, 10)));
        }
        if (joinYearForYear) {
            for (let y = joinYearForYear; y <= DEFAULT_YEAR; y++) yearSet.add(y);
        }
        if (yearSet.size === 0) yearSet.add(DEFAULT_YEAR);
        const availableYears = Array.from(yearSet).sort((a, b) => b - a);

        let selectedDefault = DEFAULT_YEAR;
        if (!availableYears.includes(selectedDefault)) {
            selectedDefault = availableYears[0];
        }
        TARGET_YEAR = selectedDefault;

        const renderYearPickerStep = () => {
            let pickerHtml = '';
            if (availableYears.length > 1) {
                pickerHtml = `
                    <div style="font-size:14px;color:#666;margin-bottom:14px;">
                        ${t('chooseYear')}
                    </div>
                    <select id="ao3-report-year"
                        style="font-size:20px;padding:8px 16px;border:1px solid #900;
                               border-radius:4px;color:#900;font-family:Georgia,serif;
                               background:#fff;cursor:pointer;outline:none;
                               text-align:center;">
                        ${availableYears.map((y) => `<option value="${y}"${y === TARGET_YEAR ? ' selected' : ''}>${y}</option>`).join('')}
                    </select>
                    <div style="font-size:11px;color:#999;margin-top:10px;">
                        ${t('yearRange')}${availableYears[availableYears.length - 1]} - ${availableYears[0]}${t('yearRangeTail')}
                    </div>
                `;
            } else {
                pickerHtml = `
                    <div style="font-size:14px;color:#666;margin-bottom:14px;">
                        ${t('onlyYear')} <b style="color:#900;">${availableYears[0]}</b> ${t('onlyYearTail')}
                    </div>
                `;
            }

            setBody(`
                <div style="text-align:center;padding:30px 10px 10px;">
                    <div style="margin-bottom:26px;">
                        ${avatarHtml}
                        <div style='font-size:20px;color:#444;font-family:-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif;'>Hi,&nbsp ${username}!</div>
                    </div>
                    ${pickerHtml}
                    <button id="ao3-report-pick-confirm"
                        style="display:block; margin:36px auto 0;padding:12px 42px;cursor:pointer;
                               background:#900;color:#fff;border:none;border-radius:4px;
                               font-size:17px;font-family:Georgia,serif;
                               min-width:200px;">
                        ${t('confirmBtn')}
                    </button>
                </div>
            `, { countUp: false, fade: false });
            setFooter(0, 0);

            const pickConfirmBtn = document.getElementById('ao3-report-pick-confirm');
            if (pickConfirmBtn) {
                pickConfirmBtn.onclick = async () => {
                    const sel = document.getElementById('ao3-report-year');
                    if (sel) TARGET_YEAR = parseInt(sel.value, 10);
                    renderConfirmStep();
                };
            }
        };

        const renderConfirmStep = () => {
            setBody(`
                <div style="text-align:center;padding:30px 10px 10px;">
                    <div style="margin-bottom:26px;">
                        ${avatarHtml}
                        <div style='font-size:23px;color:#555;
                                    font-family:-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif;'>
                        Hi,&nbsp ${username}!
                        </div>
                    </div>
                    <div style="font-size:20px;margin-bottom:24px;line-height:1.9;">
                        ${t('confirmAsk')}<br>
                        <b style="color:#900;font-size:26px;">AO3 ${TARGET_YEAR} ${t('confirmTail')}</b>
                    </div>

                    <div style='background:#FFE151;
                                border:2px solid #CE9E4F;
                                box-shadow:inset 3px 3px 2px rgba(0,0,0,0.65);
                                border-radius:4px;
                                padding:10px 10px;text-align:left;font-size:14px;
                                line-height:1.7;color:#333;margin-bottom:26px;
                                font-family:-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif;'>
                        This report may contain personal content. If you continue, you have agreed that you are willing to see such content.
                    </div>

                    <div style="display:flex;gap:12px;justify-content:center;">
                        <button id="ao3-report-yes"
                            style='flex:1;max-width:120px;padding:8px 10px;cursor:pointer;
                                   background:linear-gradient(to bottom,#ffffff 0%,#f5f5f5 50%,#e4e4e4 100%);
                                   border:1px solid #b0b0b0;border-radius:4px;
                                   color:#555;font-size:15px; font-family:-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif;
                                   box-shadow:0 1px 2px rgba(0,0,0,.1);
                                   transition:all .12s;'>
                            Yes, Continue
                        </button>
                        <button id="ao3-report-no"
                            style='flex:1;max-width:120px;padding:8px 10px;cursor:pointer;
                                   background:linear-gradient(to bottom,#ffffff 0%,#f5f5f5 50%,#e4e4e4 100%);
                                   border:1px solid #b0b0b0;border-radius:4px;
                                   color:#555;font-size:15px; font-family:-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif;
                                   box-shadow:0 1px 2px rgba(0,0,0,.1);
                                   transition:all .12s;'>
                            No, Go Back
                        </button>
                    </div>
                </div>
            `, { countUp: false, fade: false });
            setFooter(0, 0);

            const yesBtn = document.getElementById('ao3-report-yes');
            const noBtn = document.getElementById('ao3-report-no');

            const bindHover = (btn) => {
                btn.addEventListener('mousedown', () => {
                    btn.style.transform = 'translateY(1px)';
                    btn.style.filter = 'brightness(0.96)';
                });
                btn.addEventListener('mouseup', () => {
                    btn.style.transform = '';
                    btn.style.filter = '';
                });
                btn.addEventListener('mouseleave', () => {
                    btn.style.transform = '';
                    btn.style.filter = '';
                });
            };
            bindHover(yesBtn);
            bindHover(noBtn);

            noBtn.onclick = () => {
                renderYearPickerStep();
            };

            yesBtn.onclick = async () => {
                try {
                    const cached = readCache(username, TARGET_YEAR);
                    if (cached) {
                        const msg =
                            `${t('cacheFound')}\n` +
                            `${t('cacheInfo')} ${formatCacheTime(cached.timestamp)}\n\n` +
                            `「确定」= ${t('cacheUse')}\n` +
                            `「取消」= ${t('cacheRefetch')}`;
                        const useCache = confirm(msg);
                        if (useCache) {
                            await useCachedReport(username, cached);
                            return;
                        }
                    }

                    let resumeProgress = null;
                    const savedProgress = await readScanProgress(username, TARGET_YEAR);
                    if (savedProgress) {
                        const savedLabel = savedProgress.label || '数据读取';
                        const savedPct = Math.round(Number(savedProgress.percent) || 0);
                        const expiredText = savedProgress.expired
                            ? `\n\n上次进度已经超过 7 天，数据可能有点旧。`
                            : '';
                        const resumeMsg = `上次 ${TARGET_YEAR} 年报告抓到一半了：${savedLabel}（约 ${savedPct}%）。${expiredText}\n\n「确定」继续上次进度\n「取消」丢掉进度，从头开始`;
                        if (confirm(resumeMsg)) {
                            resumeProgress = savedProgress;
                        } else {
                            await clearScanProgress(username, TARGET_YEAR);
                        }
                    }
                    await startFetchAndReport(
                        base, username, statsOverview, joinYearForYear, resumeProgress
                    );
                } catch (e) {
                    console.error('[AO3 Report] 生成流程发生未知错误', e);
                    setBody(`<div style="text-align:center;padding:30px;color:#900;">${t('genFailed')}</div>`, { countUp: false });
                    setFooter(0, 0);
                }
            };
        };

        renderYearPickerStep();
    }

    function runReportSafely() {
        runReport().catch((e) => {
            console.error('[AO3 Report] 入口流程发生未知错误', e);
            if (document.getElementById('ao3-report-body')) {
                setBody(`<div style="text-align:center;padding:30px;color:#900;">${t('genFailed')}</div>`, { countUp: false });
                setFooter(0, 0);
            }
        });
    }

    async function startFetchAndReport(base, username, statsPrefetched, joinYearPrefetched, resumeProgress) {
        const scanProgress = resumeProgress || {
            version: CACHE_VERSION,
            username: username,
            year: TARGET_YEAR,
            data: {
                stats: null,
                works: null,
                collected: null,
                pages: {},
                chapterDates: {},
                details: {},
                comments: null,
                history: null,
                historyDisabled: false,
            },
        };
        if (!scanProgress.data.pages) scanProgress.data.pages = {};
        let currentPct = Math.max(0, Math.min(90, Number(scanProgress.percent) || 0));
        let targetPct = currentPct;
        let animTimer = null;
        const fetchStartTime = Date.now();

        const updateEta = () => {
            const etaEl = document.getElementById('ao3-progress-eta');
            if (!etaEl) return;
            if (targetPct <= 1 || targetPct >= 99) {
                etaEl.textContent = '';
                return;
            }
            const elapsed = (Date.now() - fetchStartTime) / 1000;
            const remaining = elapsed * (100 - targetPct) / Math.max(targetPct, 1);
            if (remaining <= 0 || !isFinite(remaining) || remaining > 3600) {
                etaEl.textContent = '';
                return;
            }
            const m = Math.floor(remaining / 60);
            const s = Math.round(remaining % 60);
            const txt = m > 0 ? `${m}m ${s}s` : `${s}s`;
            etaEl.textContent = (LANG === 'zh' ? '预计剩余 ' : 'ETA ') + txt;
        };

        const startAnim = () => {
            if (animTimer) return;
            animTimer = setInterval(() => {
                if (Math.abs(currentPct - targetPct) < 0.3) {
                    currentPct = targetPct;
                } else {
                    currentPct += (targetPct - currentPct) * 0.08;
                }
                const bar = document.getElementById('ao3-progress-bar');
                const heart = document.getElementById('ao3-progress-heart');
                const pctEl = document.getElementById('ao3-progress-pct-num');
                if (bar) bar.style.width = currentPct.toFixed(2) + '%';
                if (heart) heart.style.left = currentPct.toFixed(2) + '%';
                if (pctEl) pctEl.textContent = Math.round(currentPct) + '%';
                updateEta();
            }, 40);
        };

        const stopAnim = () => {
            if (animTimer) { clearInterval(animTimer); animTimer = null; }
        };

        let lastStatusLine1 = t('preparing');
        let lastStatusLine2 = '';
        const displayStatus = (line1, line2) => {
            const el1 = document.getElementById('ao3-progress-line1');
            const el2 = document.getElementById('ao3-progress-line2');
            if (el1) el1.textContent = line1;
            if (el2) el2.textContent = line2 || '';
        };
        const setStatus = (line1, line2) => {
            lastStatusLine1 = line1;
            lastStatusLine2 = line2 || '';
            displayStatus(line1, line2);
        };

        const renderProgress = () => {
            setBody(`
                <div style="text-align:center;padding:30px 10px;">
                    <div style="color:#900;font-size:15px;margin-bottom:28px;">
                        <span id="ao3-progress-line1">${t('preparing')}</span><span class="ao3-spinner"></span>
                    </div>
                    <div class="ao3-progress-row">
                        <div class="ao3-progress-track">
                            <div id="ao3-progress-bar" class="ao3-progress-fill"></div>
                            <div id="ao3-progress-heart" class="ao3-progress-heart">❤</div>
                        </div>
                        <span id="ao3-progress-pct-num" class="ao3-progress-pct">0%</span>
                    </div>
                    <div id="ao3-progress-line2" style="font-size:12px;color:#999;margin-top:18px;"></div>
                    <div id="ao3-progress-eta" style="font-size:12px;color:#999;margin-top:6px;"></div>
                </div>
            `, { countUp: false, fade: false });
            startAnim();
        };

        const onStats = () => {
            targetPct = Math.max(targetPct, 4);
            setStatus(t('readingStats'), '');
        };
        const onProfile = () => {
            targetPct = Math.max(targetPct, 7);
            setStatus(t('readingProfile'), '');
        };
        const onWorksList = (page) => {
            targetPct = Math.max(targetPct, Math.min(20, 8 + page * 2));
            setStatus(t('readingWorks'), `works page ${page}`);
        };
        const onKudos = (i, total) => {
            targetPct = Math.max(targetPct, 35 + (i / Math.max(total, 1)) * 20);
            setStatus(t('collectingWorks'), `works ${i}/${total}`);
        };
        const onChapterDates = (i, total) => {
            targetPct = Math.max(targetPct, 20 + (i / Math.max(total, 1)) * 15);
            setStatus(
                LANG === 'zh' ? '正在读取年度章节发布日期' : 'Reading annual chapter publication dates...',
                `chapters ${i}/${total}`
            );
        };
        const onComments = (page) => {
            targetPct = Math.max(targetPct, 55 + Math.min(20, page * 2));
            setStatus(t('collectingComments'), `inbox page ${page}`);
        };
        const onHistory = (label, page) => {
            targetPct = Math.max(targetPct, 75 + Math.min(25, page * 3));
            setStatus(t('readingHistory'), `readings page ${page}`);
        };

        renderProgress();
        if (resumeProgress) {
            setStatus('继续上次进度', scanProgress.label || '');
            targetPct = currentPct;
        }
        NETWORK_STATUS_UI = {
            wait: (line1, line2) => displayStatus(line1, line2),
            restore: () => displayStatus(lastStatusLine1, lastStatusLine2),
        };

        let totalTimedOut = false;
        const totalTimer = setTimeout(() => {
            totalTimedOut = true;
            cancelled = true;
            console.warn('[AO3 Report] 总超时');
        }, 1800000);

        let works = [], history = [], joinYear = joinYearPrefetched;
        let stats = scanProgress.data.stats || (statsPrefetched
            && statsPrefetched.byYear
            && statsPrefetched.byYear[String(TARGET_YEAR)]
            ? statsPrefetched
            : null);
        let targetStats = null;
        const kudosMapByYear = {};
        let commentMap = {};
        const optionalWarnings = [];
        const addOptionalWarning = (key, error) => {
            const label = t(key);
            console.warn(`[AO3 Report] 可选数据读取失败: ${label}`, error);
            if (!optionalWarnings.includes(label)) optionalWarnings.push(label);
        };
        let fatalError = null;
        let currentFetchStage = '报告数据';
        let historyWasDisabled = false;
        const saveProgress = async (label) => {
            scanProgress.percent = Math.max(
                Number(scanProgress.percent) || 0,
                Math.round(Math.min(95, targetPct))
            );
            scanProgress.label = label || scanProgress.label || '正在读取数据';
            await writeScanProgress(scanProgress);
        };
        const makePageCheckpoint = (pagesKey) => {
            if (!scanProgress.data.pages[pagesKey]) scanProgress.data.pages[pagesKey] = {};
            return {
                pages: scanProgress.data.pages[pagesKey],
                save: async (page, record) => {
                    scanProgress.data.pages[pagesKey][page] = record;
                    await saveProgress(`${lastStatusLine1}${lastStatusLine2 ? ' · ' + lastStatusLine2 : ''}`);
                },
                clear: async () => {
                    delete scanProgress.data.pages[pagesKey];
                    scanProgress.data.pages[pagesKey] = {};
                    await saveProgress('列表发生变化，正在重新读取当前部分');
                },
            };
        };
        const previousReportCache = readCache(username, TARGET_YEAR)
            || readFallbackCache(username, TARGET_YEAR);
        const fallbackToPreviousReport = async (failure) => {
            if (!previousReportCache || !document.getElementById('ao3-report-panel')) return false;
            alert(
                `这次没能把新数据抓取完整。\n${failure.title}\n${failure.advice}\n\n` +
                `旧缓存还没有删除，先继续给你看上次生成的报告。\n` +
                `上次生成时间：${formatCacheTime(previousReportCache.timestamp)}`
            );
            cancelled = false;
            try {
                await useCachedReport(username, previousReportCache, { skipNetwork: true });
                return true;
            } catch (e) {
                console.warn('[AO3 Report] 回退旧报告失败', e);
                return false;
            }
        };

        try {
            if (!stats) {
                currentFetchStage = 'AO3 年度统计';
                onStats();
                const statDoc = await fetchDocWithRetry(
                    `${base}/stats?flat_view=true&year=${encodeURIComponent(TARGET_YEAR)}`,
                    4
                );
                const parsedStats = parseStatistics(statDoc, TARGET_YEAR);
                if (!parsedStats.recognized) {
                    const err = new Error('AO3 年度统计页结构无法识别，或目标年份已回退到 All Years（可换梯子刷新重试）');
                    err.code = 'PAGE_STRUCTURE';
                    throw err;
                }
                stats = parsedStats;
                scanProgress.data.stats = stats;
                await saveProgress('已保存 AO3 年度统计');
            }
            targetStats = stats && stats.byYear ? stats.byYear[String(TARGET_YEAR)] || null : null;
            if (!targetStats) {
                const err = new Error('AO3 年度统计中没有可用于当前年份的数据');
                err.code = 'PAGE_STRUCTURE';
                throw err;
            }
            const targetWorkIds = new Set(
                Array.isArray(targetStats.workIds)
                    ? targetStats.workIds.map(String)
                    : []
            );
            if (!joinYear) {
                onProfile();
                try {
                    const profileDoc = await fetchDocWithRetry(`${base}/profile`, 4);
                    joinYear = parseJoinYear(profileDoc);
                } catch (e) {
                    if (!cancelled) addOptionalWarning('optionalProfile', e);
                }
            }

            currentFetchStage = '普通作品列表';
            if (Array.isArray(scanProgress.data.works)) {
                works = scanProgress.data.works;
                targetPct = Math.max(targetPct, 20);
                setStatus(t('readingWorks'), '已沿用上次进度');
            } else {
                works = await fetchAllPages(`${base}/works`, parseWorks, 'works', (label, page) => {
                    onWorksList(page);
                }, makePageCheckpoint('worksPages'));
                scanProgress.data.works = works;
                await saveProgress('普通作品列表已读取完成');
            }

            // 匿名作品
            currentFetchStage = 'Collected Works 列表';
            if (Array.isArray(scanProgress.data.collected)) {
                mergeCollectedWorks(works, scanProgress.data.collected);
                setStatus(t('readingWorks'), '已沿用 Collected Works 进度');
            } else {
                const collected = await fetchAllPages(
                    `${base}/works/collected`,
                    parseWorks,
                    'works',
                    (label, page) => onWorksList(page),
                    makePageCheckpoint('collectedPages')
                );
                scanProgress.data.collected = collected;
                mergeCollectedWorks(works, collected);
                await saveProgress('Collected Works 列表已读取完成');
            }

            // 依旧匿名
            if (targetStats.workStats) {
                const knownIds = new Set(works.filter((w) => w.workId).map((w) => String(w.workId)));
                let missingStatsWorks = 0;
                Object.entries(targetStats.workStats).forEach(([workId, s]) => {
                    if (knownIds.has(String(workId))) return;
                    works.push({
                        workId: String(workId),
                        title: s.title || '未知作品',
                        link: `https://archiveofourown.org/works/${workId}`,
                        author: '',
                        isAnonymous: false,
                        year: TARGET_YEAR,
                        dateText: '',
                        rating: '',
                        isMature: false,
                        words: s.words || 0,
                        chapters: 0,
                        totalChapters: 0,
                        kudos: s.kudos || 0,
                        comments: s.comments || 0,
                        hits: s.hits || 0,
                        bookmarks: s.bookmarks || 0,
                        relationships: [],
                        fandoms: [],
                        categories: [],
                        additional: [],
                        series: [],
                        fromStatistics: true,
                    });
                    knownIds.add(String(workId));
                    missingStatsWorks++;
                });
                if (missingStatsWorks > 0 && !cancelled) {
                    addOptionalWarning('optionalCollected', `${missingStatsWorks} 个年度统计作品缺少列表详情`);
                }
            }
            targetPct = Math.max(targetPct, 20);
            const targetWorks = works.filter((w) =>
                w.workId && targetWorkIds.has(String(w.workId))
            );
            currentFetchStage = '年度章节发布日期';
            for (let i = 0; i < targetWorks.length; i++) {
                if (cancelled) break;
                const w = targetWorks[i];
                onChapterDates(i + 1, targetWorks.length);
                let chapterDates = scanProgress.data.chapterDates[String(w.workId)];
                if (!Array.isArray(chapterDates)) {
                    chapterDates = await fetchWorkChapterDates(w.workId);
                    scanProgress.data.chapterDates[String(w.workId)] = chapterDates;
                    await saveProgress(`章节发布日期 ${i + 1}/${targetWorks.length}`);
                }
                const annualDates = chapterDates.filter((date) =>
                    date.startsWith(`${TARGET_YEAR}-`)
                );
                if (annualDates.length === 0) {
                    const err = new Error(`作品 ${w.workId} 的年度章节日期与 AO3 年度统计不一致`);
                    err.code = 'PAGE_STRUCTURE';
                    throw err;
                }
                const first = annualDates[0];
                const last = annualDates[annualDates.length - 1];
                const span = Math.round(
                    (Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`))
                    / (24 * 60 * 60 * 1000)
                ) + 1;
                w.chapterDates = chapterDates;
                w.annualChapterDates = annualDates;
                w.annualChapters = annualDates.length;
                w.firstAnnualChapterDate = first;
                w.lastAnnualChapterDate = last;
                w.annualUpdateDays = new Set(annualDates).size;
                w.annualUpdateSpanDays = Math.max(1, span);
            }
            targetPct = Math.max(targetPct, 35);

            let failedWorkDetails = 0;
            currentFetchStage = '作品详情';
            for (let i = 0; i < targetWorks.length; i++) {
                if (cancelled) break;
                const w = targetWorks[i];
                if (!w.link) {
                    failedWorkDetails++;
                    continue;
                }
                onKudos(i + 1, targetWorks.length);
                let details = scanProgress.data.details[String(w.workId)];
                if (!details) {
                    try {
                        details = await fetchWorkDetails(w.link);
                        scanProgress.data.details[String(w.workId)] = details;
                        await saveProgress(`作品详情 ${i + 1}/${targetWorks.length}`);
                    } catch (e) {
                        failedWorkDetails++;
                        console.warn(`[AO3 Report] 作品详情读取失败: ${w.link}`, e);
                        await sleep(1000);
                        continue;
                    }
                }
                w.publishedDate = details.publishedDate;
                if (details.chapters != null) w.chapters = details.chapters;
                if (details.totalChapters != null) w.totalChapters = details.totalChapters;
                if (details.completed) w.isCompletedNow = true;
                const meta = details.metadata;
                if (meta) {
                    if (!w.rating && meta.rating) w.rating = meta.rating;
                    if (!w.fandoms || w.fandoms.length === 0) w.fandoms = meta.fandoms;
                    if (!w.relationships || w.relationships.length === 0) w.relationships = meta.relationships;
                    if (!w.categories || w.categories.length === 0) w.categories = meta.categories;
                    if (!w.additional || w.additional.length === 0) w.additional = meta.additional;
                    if (!w.series || w.series.length === 0) w.series = meta.series;
                    if (!w.rating && meta.rating) w.isMature = meta.isMature;
                }
                const kudosYears = new Set();
                if (w.year) kudosYears.add(w.year);
                if (w.workId && targetWorkIds.has(String(w.workId))) {
                    kudosYears.add(TARGET_YEAR);
                }
                kudosYears.forEach((y) => {
                    if (!kudosMapByYear[y]) kudosMapByYear[y] = {};
                    details.kudosNames.forEach((name) => {
                        kudosMapByYear[y][name] = (kudosMapByYear[y][name] || 0) + 1;
                    });
                });
                await sleep(800);
            }
            targetWorks.forEach((w) => {
                if (!w.chapters && w.chapterDates && w.chapterDates.length > 0) {
                    w.chapters = w.chapterDates.length;
                }
                if (w.chapters > 0 && w.totalChapters > 0 && w.chapters === w.totalChapters) {
                    w.isCompletedNow = true;
                }
                const lastChapterDate = w.chapterDates && w.chapterDates.length > 0
                    ? w.chapterDates[w.chapterDates.length - 1]
                    : '';
                w.completedInYear = !!w.isCompletedNow
                    && !!lastChapterDate
                    && lastChapterDate.startsWith(`${TARGET_YEAR}-`);
            });
            if (failedWorkDetails > 0 && !cancelled) {
                addOptionalWarning('optionalWorkDetails', `${failedWorkDetails} 个作品详情读取失败`);
            }
            await saveProgress('作品年度信息整理完成');
            targetPct = Math.max(targetPct, 55);

            if (scanProgress.data.comments && typeof scanProgress.data.comments === 'object') {
                commentMap = scanProgress.data.comments;
            } else {
                try {
                    commentMap = await fetchInboxCommenters(base, username, onComments);
                    scanProgress.data.comments = commentMap;
                    await saveProgress('评论收件箱读取完成');
                } catch (e) {
                    if (!cancelled) addOptionalWarning('optionalComments', e);
                }
            }
            targetPct = Math.max(targetPct, 75);

            currentFetchStage = '阅读历史';
            let historyDisabled = !!scanProgress.data.historyDisabled;
            historyWasDisabled = historyDisabled;
            if (scanProgress.data.history === 'disabled') {
                history = [];
                historyDisabled = true;
            } else if (Array.isArray(scanProgress.data.history)) {
                history = scanProgress.data.history;
                setStatus(t('readingHistory'), '已沿用上次进度');
            } else {
                const historyResult = await fetchAllPages(
                    `${base}/readings`, parseHistory, 'readings', onHistory,
                    makePageCheckpoint('historyPages'),
                    (doc) => isHistoryDisabledPage(doc, username) ? { disabled: true } : null
                );
                if (historyResult && historyResult.disabled) {
                    history = [];
                    historyDisabled = true;
                    scanProgress.data.history = 'disabled';
                    scanProgress.data.historyDisabled = true;
                    setStatus('阅读历史没有开启', '这次先显示写作部分');
                } else {
                    history = historyResult;
                    scanProgress.data.history = history;
                }
                await saveProgress('阅读历史读取完成');
            }
            historyWasDisabled = historyDisabled;
            targetPct = Math.max(targetPct, 95);

        } catch (e) {
            fatalError = e;
            if (!cancelled) console.warn('[AO3 Report] 核心数据抓取中断', e);
        }
        clearTimeout(totalTimer);
        NETWORK_STATUS_UI = null;

        if (cancelled) {
            if (totalTimedOut && await fallbackToPreviousReport({
                title: '抓取等待时间过长，已中止',
                advice: '可能是网络或代理不稳定，或 AO3 长时间限制请求。请切换稳定节点、稍后重试。',
            })) return;
            stopAnim();
            setBody(`<div style="text-align:center;padding:30px;color:#900;">
                ${totalTimedOut ? '抓取等待时间过长，已中止' : t('fetchingAborted')}<br>
                <span style="font-size:13px;color:#666;">
                    ${totalTimedOut
                        ? '可能是网络或代理不稳定，或 AO3 长时间限制请求。请切换稳定节点、稍后重试，慢慢来不急……可以徐徐而尝试之；本次不会写入缓存。'
                        : `已抓 ${works.length} 个作品 ${history.length} 条历史`}
                </span>
            </div>`, { countUp: false });
            return;
        }

        if (fatalError) {
            stopAnim();
            const failure = formatFetchFailure(fatalError, currentFetchStage);
            if (await fallbackToPreviousReport(failure)) return;
            setBody(`<div style="text-align:center;padding:30px;color:#900;">
                ${failure.title}<br>
                <span style="display:block;max-width:440px;margin:12px auto 0;font-size:14px;color:#555;line-height:1.7;">
                    ${failure.advice}
                </span>
            </div>`, { countUp: false });
            setFooter(0, 0);
            return;
        }

        try {
            targetPct = 100;
            setStatus(t('doneGenerating'), '');
            await sleep(1000);
            stopAnim();

            setBody(`
                <div style="text-align:center;padding:30px;">
                    <div style="color:#900;font-size:15px;margin-bottom:16px;">
                        ${t('doneGenerating')}
                    </div>
                    <div style="height:10px;background:#f0e0e0;border-radius:5px;overflow:hidden;
                                max-width:340px;margin:0 auto;">
                        <div style="height:100%;width:100%;background:#900;"></div>
                    </div>
                </div>
            `, { countUp: false, fade: false });
            await sleep(800);

            reportData = buildReport(username, works, history, 0, stats, joinYear, kudosMapByYear, commentMap);

            const yearWorks = reportData.yearWorksForSort || [];
            const egg = await buildEasterEgg(yearWorks);
            reportData.easterEgg = egg;
            hasEasterEgg = !!egg;

            PAGE_RENDERERS = buildPageRenderers();

            currentPage = 0;
            await renderPage();

            if (optionalWarnings.length === 0) {
                const cacheStored = writeCache(username, TARGET_YEAR, {
                    stats: stats,
                    joinYear: joinYear,
                    works: works,
                    history: history,
                    kudosMapByYear: kudosMapByYear,
                    commentMap: commentMap,
                });
                if (cacheStored) await clearScanProgress(username, TARGET_YEAR);
            } else {
                alert(
                    `${t('incompleteTitle')}\n` +
                    optionalWarnings.map((label) => `· ${label}`).join('\n') +
                    `\n\n${t('incompleteCacheSkipped')}`
                );
            }
            if (historyWasDisabled) {
                alert(
                    'AO3 的阅读历史现在没有开启，所以这次只能统计写作部分。\n' +
                    '如果想看阅读数据，可以去 AO3 的 Preferences 打开 Reading History，再回来重新生成。'
                );
            }
        } catch (e) {
            stopAnim();
            console.error('[AO3 Report] 报告生成失败', e);
            if (await fallbackToPreviousReport(formatFetchFailure(e, '报告生成'))) return;
            reportData = null;
            PAGE_RENDERERS = [];
            setBody(`<div style="text-align:center;padding:30px;color:#900;">${t('genFailed')}</div>`, { countUp: false });
            setFooter(0, 0);
        }
    }
    function showUsageNotice() {
        return new Promise((resolve) => {
            const old = document.getElementById('ao3-report-notice');
            if (old) old.remove();

            const overlay = document.createElement('div');
            overlay.id = 'ao3-report-notice';
            overlay.style.cssText = `
                position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
                background: rgba(0,0,0,.5);
                z-index: 2147483647;
                display: flex; align-items: center; justify-content: center;
                padding: 20px; box-sizing: border-box;
                font-family: Georgia, "Songti SC", serif;
                animation: ao3PageFadeIn 0.3s ease both;
            `;

            const box = document.createElement('div');
            box.style.cssText = `
                background: #fff;
                border: 2px solid #900;
                border-radius: 10px;
                width: 500px; max-width: 100%;
                max-height: 82vh;
                overflow: hidden;
                display: flex; flex-direction: column;
                box-shadow: 0 12px 48px rgba(0,0,0,.5);
            `;

            box.innerHTML = `
                <div id="ao3-notice-header"
                     style="background:#900;color:#fff;padding:14px 20px;
                            display:flex;justify-content:space-between;align-items:center;
                            position:relative;flex-shrink:0;">
                    <span id="ao3-notice-lang"
                          style="cursor:pointer;font-size:13px;font-weight:bold;line-height:1;
                                 padding:4px 10px;border:1px solid rgba(255,255,255,.6);
                                 border-radius:4px;user-select:none;z-index:2;">中</span>
                    <b id="ao3-notice-title"
                       style="font-size:16px;position:absolute;left:50%;
                              transform:translateX(-50%);white-space:nowrap;
                              pointer-events:none;">${t('noticeTitle')}</b>
                    <span id="ao3-notice-x"
                          style="cursor:pointer;font-size:20px;line-height:1;z-index:2;">×</span>
                </div>
                <div id="ao3-notice-body"
                     style="padding:20px 22px;overflow-y:auto;flex:1;
                            font-size:13px;color:#444;line-height:1.9;">
                    ${renderNoticeBody()}
                </div>
                <div style="padding:14px 22px;border-top:1px solid #eee;
                            background:#fafafa;text-align:center;flex-shrink:0;">
                    <button id="ao3-notice-ok"
                        style="padding:8px 36px;cursor:pointer;
                               background:#900;color:#fff;border:none;border-radius:4px;
                               font-size:14px;font-family:inherit;">
                        ${t('noticeOk')}
                    </button>
                </div>
            `;

            overlay.appendChild(box);
            document.body.appendChild(overlay);

            const close = () => {
                overlay.remove();
                resolve();
            };

            document.getElementById('ao3-notice-ok').onclick = close;
            document.getElementById('ao3-notice-x').onclick = close;
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) close();
            });

            const langBtn = document.getElementById('ao3-notice-lang');
            const titleEl = document.getElementById('ao3-notice-title');
            const bodyEl = document.getElementById('ao3-notice-body');
            const okBtn = document.getElementById('ao3-notice-ok');

            const applyNoticeLang = () => {
                langBtn.textContent = LANG === 'zh' ? 'EN' : '中';
                titleEl.textContent = t('noticeTitle');
                bodyEl.innerHTML = renderNoticeBody();
                okBtn.textContent = t('noticeOk');
            };

            langBtn.onclick = (e) => {
                e.stopPropagation();
                LANG = LANG === 'zh' ? 'en' : 'zh';
                applyNoticeLang();
            };

            applyNoticeLang();
        });
    }

    function renderNoticeBody() {
        const block = (title, list) => `
            <div style="margin-bottom:18px;">
                <div style="font-size:13px;font-weight:bold;color:#900;
                            letter-spacing:1px;margin-bottom:8px;
                            border-left:3px solid #900;padding-left:8px;">
                    ${title}
                </div>
                <ul style="margin:0;padding-left:20px;">
                    ${list.map((s) => `<li style="margin-bottom:4px;">${s}</li>`).join('')}
                </ul>
            </div>
        `;
        return (
            block(t('noticeSource'), I18N[LANG].noticeSourceList) +
            block(t('noticeAccuracy'), I18N[LANG].noticeAccuracyList) +
            block(t('noticePrivacy'), I18N[LANG].noticePrivacyList) +
            block(t('noticeOther'), I18N[LANG].noticeOtherList)
        );
    }

    // 21.入口 按钮 初始化

    function injectNavButton() {
        if (document.getElementById('ao3-report-nav')) return true;

        let menuUl = null;
        let skinsLi = null;

        const dash = document.querySelector('#dashboard, .dashboard');
        if (dash) {
            const uls = dash.querySelectorAll('ul');
            for (const ul of uls) {
                const links = ul.querySelectorAll('a');
                for (const a of links) {
                    if (a.textContent.trim() === 'Skins') {
                        skinsLi = a.closest('li');
                        menuUl = ul;
                        break;
                    }
                }
                if (skinsLi) break;
            }
        }

        if (!menuUl) {
            const greeting = document.getElementById('greeting');
            if (!greeting) return false;
            menuUl = greeting.closest('ul') || greeting;
        }

        const li = document.createElement('li');
        li.id = 'ao3-report-nav';
        const a = document.createElement('a');
        a.href = 'javascript:void(0)';
        a.textContent = 'Annual Report';
        a.style.cssText = `
            cursor:pointer;font-weight:bold;color:#333;
            background:#fdf0f0;
            padding:3px 10px;
            border-radius:4px;
            display:inline-block;
        `;
        a.onclick = runReportSafely;
        li.appendChild(a);

        if (skinsLi && skinsLi.parentNode === menuUl) {
            skinsLi.insertAdjacentElement('afterend', li);
        } else {
            menuUl.appendChild(li);
        }
        return true;
    }

    function injectFloatButton() {
        const existing = document.getElementById('ao3-report-float');
        if (existing && existing.dataset.version === '41') return;
        if (existing) existing.remove();

        const btn = document.createElement('div');
        btn.id = 'ao3-report-float';
        btn.dataset.version = '41';
        btn.textContent = '📊 Annual Report';
        btn.style.cssText = `
            position: fixed !important; top: 90px !important; right: 20px !important;
            z-index: 2147483647 !important;
            background: #900 !important; color: #fff !important;
            padding: 12px 20px !important; border-radius: 12px !important;
            cursor: pointer !important; font-size: 14px !important;
            font-weight: bold !important; box-shadow: 0 3px 14px rgba(0,0,0,.5) !important;
            font-family: Georgia, serif !important; border: 1px solid #600 !important;
        `;
        btn.onclick = runReportSafely;
        (document.body || document.documentElement).appendChild(btn);
    }

    function init() {
        if (!document.body) { setTimeout(init, 200); return; }
        let tries = 0;
        const t = setInterval(() => {
            if (injectNavButton() || tries++ > 30) clearInterval(t);
        }, 300);
        injectFloatButton();

        document.addEventListener('keydown', (e) => {
            const panel = document.getElementById('ao3-report-panel');
            if (!panel) return;

            const tag = (document.activeElement && document.activeElement.tagName) || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            if (!reportData || !PAGE_RENDERERS.length) return;

            const lastPage = PAGE_RENDERERS.length - 1;

            if (e.key === 'ArrowLeft' && currentPage > 0) {
                currentPage--;
                renderPage();
                e.preventDefault();
            } else if (e.key === 'ArrowRight' && currentPage < lastPage) {
                currentPage++;
                renderPage();
                e.preventDefault();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    setTimeout(() => {
        if (!document.getElementById('ao3-report-float')) injectFloatButton();
    }, 1500);
})();
