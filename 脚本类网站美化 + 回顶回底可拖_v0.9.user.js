// ==UserScript==
// @name         脚本类网站美化 + 回顶回底可拖动
// @namespace    https://scriptcat.org/zh-CN/users/224033
// @version      0.9.0
// @description  脚本猫、GreasyFork、SleazyFork、OpenUserJS 美化，带回顶回底；滚动途中点击另一按钮可切换方向，同按钮再次点击暂停；面板支持全局http/https开关 + 多行自定义域名；长按拖动按钮组，位置自动保存
// @author       浪进_
// @homepageURL  https://scriptcat.org/zh-CN/users/224033
// @homepageURL  https://greasyfork.org/zh-CN/users/1673002-%E6%B5%AA%E8%BF%9B
// @homepageURL  https://github.com/langjin-langjin
// @match        *://*/*
// @run-at       document-end
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function() {
    'use strict';

    const CONFIG = {
        allHttps: "scroll_all_https",
        allHttp: "scroll_all_http",
        customHosts: "scroll_custom_hosts",
        posX: "scroll_btn_pos_x",
        posY: "scroll_btn_pos_y"
    };

    let isScrolling = false;
    let targetType = null;
    let rafId = null;
    let btnWrap = null;
    let oTopBtn = null;
    let oBotBtn = null;

    // 拖动变量
    let drag = {
        active: false,
        startX: 0,
        startY: 0,
        originX: 0,
        originY: 0,
        timer: null
    };
    const LONG_PRESS_MS = 300;

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    function getConfig() {
        return {
            allHttps: GM_getValue(CONFIG.allHttps, false),
            allHttp: GM_getValue(CONFIG.allHttp, false),
            customHosts: GM_getValue(CONFIG.customHosts, "scriptcat.org\ngreasyfork.org\nsleazyfork.org\nopenuserjs.org"),
            posX: GM_getValue(CONFIG.posX, null),
            posY: GM_getValue(CONFIG.posY, null)
        };
    }

    function savePos(x, y) {
        GM_setValue(CONFIG.posX, x);
        GM_setValue(CONFIG.posY, y);
    }

    function shouldRun() {
        const cfg = getConfig();
        try {
            const loc = new URL(location.href);
            const proto = loc.protocol;
            if (cfg.allHttps && proto === "https:") return true;
            if (cfg.allHttp && proto === "http:") return true;
            const list = cfg.customHosts
                .split("\n")
                .map(s => s.trim())
                .filter(Boolean);
            const host = loc.hostname;
            return list.some(domain => host.includes(domain));
        } catch {
            return false;
        }
    }

    function stopScroll() {
        isScrolling = false;
        targetType = null;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    function scrollToTarget(type) {
        if (!isScrolling) {
            isScrolling = true;
            targetType = type;
        } else {
            if (targetType === type) {
                stopScroll();
                return;
            } else {
                stopScroll();
                isScrolling = true;
                targetType = type;
            }
        }

        const startY = window.scrollY;
        const endY = type === "top"
            ? 0
            : document.documentElement.scrollHeight - window.innerHeight;
        const duration = 300;
        const startTime = performance.now();

        function step(now) {
            if (!isScrolling) return;
            const t = Math.min(1, (now - startTime) / duration);
            const ease = 1 - Math.pow(1 - t, 3);
            window.scrollTo(0, startY + (endY - startY) * ease);

            if (t < 1) {
                rafId = requestAnimationFrame(step);
            } else {
                stopScroll();
            }
        }
        rafId = requestAnimationFrame(step);
    }

    function openSettingPanel() {
        const cfg = getConfig();

        const wrap = document.createElement("div");
        wrap.style.position = "fixed";
        wrap.style.inset = "0";
        wrap.style.background = "rgba(0,0,0,0.65)";
        wrap.style.zIndex = "999999999";
        wrap.style.display = "flex";
        wrap.style.alignItems = "center";
        wrap.style.justifyContent = "center";

        const box = document.createElement("div");
        box.style.background = "#fff";
        box.style.color = "#222";
        box.style.padding = "20px";
        box.style.borderRadius = "12px";
        box.style.width = "min(92%, 520px)";
        box.style.boxSizing = "border-box";

        const title = document.createElement("h3");
        title.textContent = "美化脚本设置";
        title.style.margin = "0 0 16px 0";
        box.appendChild(title);

        const row1 = document.createElement("div");
        row1.style.marginBottom = "10px";
        const cbHttps = document.createElement("input");
        cbHttps.type = "checkbox";
        cbHttps.checked = cfg.allHttps;
        const lbHttps = document.createElement("label");
        lbHttps.textContent = " 所有 https 网址适配";
        lbHttps.prepend(cbHttps);
        row1.appendChild(lbHttps);

        const row2 = document.createElement("div");
        row2.style.marginBottom = "14px";
        const cbHttp = document.createElement("input");
        cbHttp.type = "checkbox";
        cbHttp.checked = cfg.allHttp;
        const lbHttp = document.createElement("label");
        lbHttp.textContent = " 所有 http 网址适配";
        lbHttp.prepend(cbHttp);
        row2.appendChild(lbHttp);

        const labelTextarea = document.createElement("div");
        labelTextarea.textContent = "自定义域名（一行一个）：";
        labelTextarea.style.marginBottom = "6px";

        const ta = document.createElement("textarea");
        ta.value = cfg.customHosts;
        ta.style.width = "100%";
        ta.style.height = "180px";
        ta.style.boxSizing = "border-box";
        ta.style.padding = "8px";
        ta.style.fontSize = "14px";
        ta.style.marginBottom = "12px";

        const btnRow = document.createElement("div");
        btnRow.style.display = "flex";
        btnRow.style.gap = "10px";
        btnRow.style.justifyContent = "flex-end";

        const btnSave = document.createElement("button");
        btnSave.textContent = "确认保存";
        btnSave.style.padding = "7px 14px";
        btnSave.style.cursor = "pointer";

        const btnResetPos = document.createElement("button");
        btnResetPos.textContent = "重置按钮位置";
        btnResetPos.style.padding = "7px 14px";
        btnResetPos.style.cursor = "pointer";

        const btnCancel = document.createElement("button");
        btnCancel.textContent = "关闭";
        btnCancel.style.padding = "7px 14px";
        btnCancel.style.cursor = "pointer";

        btnSave.onclick = () => {
            GM_setValue(CONFIG.allHttps, cbHttps.checked);
            GM_setValue(CONFIG.allHttp, cbHttp.checked);
            GM_setValue(CONFIG.customHosts, ta.value.trim());
            wrap.remove();
            alert("已保存，刷新页面生效");
        };
        btnResetPos.onclick = () => {
            savePos(null, null);
            alert("位置已重置，刷新页面生效");
        };
        btnCancel.onclick = () => wrap.remove();

        btnRow.append(btnResetPos, btnSave, btnCancel);
        box.append(row1, row2, labelTextarea, ta, btnRow);
        wrap.appendChild(box);
        document.body.appendChild(wrap);

        wrap.onclick = (e) => {
            if (e.target === wrap) wrap.remove();
        };
    }

    function bindDrag(container) {
        const onStart = (clientX, clientY) => {
            drag.timer = setTimeout(() => {
                drag.active = true;
                drag.startX = clientX;
                drag.startY = clientY;
                drag.originX = container.offsetLeft;
                drag.originY = container.offsetTop;
                container.style.opacity = "0.7";
                container.style.transition = "none";
            }, LONG_PRESS_MS);
        };
        const onMove = (clientX, clientY) => {
            clearTimeout(drag.timer);
            if (!drag.active) return;
            const dx = clientX - drag.startX;
            const dy = clientY - drag.startY;

            const wW = window.innerWidth;
            const wH = window.innerHeight;
            const cW = container.offsetWidth;
            const cH = container.offsetHeight;

            let newX = drag.originX + dx;
            let newY = drag.originY + dy;
            newX = Math.max(0, Math.min(wW - cW, newX));
            newY = Math.max(0, Math.min(wH - cH, newY));

            container.style.left = newX + "px";
            container.style.bottom = "auto";
            container.style.right = "auto";
            container.style.top = newY + "px";
        };
        const onEnd = () => {
            clearTimeout(drag.timer);
            if (drag.active) {
                drag.active = false;
                container.style.opacity = "1";
                container.style.transition = "opacity .3s ease";
                savePos(parseFloat(container.style.left), parseFloat(container.style.top));
            }
        };

        // 触屏
        container.addEventListener("touchstart", (e) => {
            const t = e.touches[0];
            onStart(t.clientX, t.clientY);
        }, { passive: true });
        window.addEventListener("touchmove", (e) => {
            if (!drag.active) return;
            const t = e.touches[0];
            onMove(t.clientX, t.clientY);
        }, { passive: true });
        window.addEventListener("touchend", onEnd, { passive: true });

        // 鼠标
        container.addEventListener("mousedown", (e) => {
            onStart(e.clientX, e.clientY);
        });
        window.addEventListener("mousemove", (e) => onMove(e.clientX, e.clientY));
        window.addEventListener("mouseup", onEnd);
    }

    function createButtons() {
        const cfg = getConfig();
        btnWrap = document.createElement("div");
        btnWrap.className = "scroll-btn-wrap";
        document.body.appendChild(btnWrap);

        // 加载保存的位置
        if (cfg.posX !== null && cfg.posY !== null) {
            btnWrap.style.left = cfg.posX + "px";
            btnWrap.style.top = cfg.posY + "px";
            btnWrap.style.bottom = "auto";
            btnWrap.style.right = "auto";
        }

        const toTopDiv = document.createElement("div");
        toTopDiv.className = "back-to-top";
        toTopDiv.innerHTML = `<button title="返回顶部｜长按拖动整组">👆</button>`;
        btnWrap.appendChild(toTopDiv);

        const toBottomDiv = document.createElement("div");
        toBottomDiv.className = "back-to-bottom";
        toBottomDiv.innerHTML = `<button title="回到底部｜长按拖动整组">👇</button>`;
        btnWrap.appendChild(toBottomDiv);

        oTopBtn = toTopDiv.querySelector("button");
        oBotBtn = toBottomDiv.querySelector("button");

        oTopBtn.onclick = () => scrollToTarget("top");
        oBotBtn.onclick = () => scrollToTarget("bottom");

        bindDrag(btnWrap);
    }

    function getScrollTop() {
        return document.documentElement.scrollTop || document.body.scrollTop;
    }
    function getScrollHeight() {
        return Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    }
    function getClientHeight() {
        return document.documentElement.clientHeight || window.innerHeight;
    }

    function scrollHandle() {
        if (!oTopBtn || !oBotBtn) return;
        const scrollTopVal = getScrollTop();
        oTopBtn.style.opacity = scrollTopVal > 80 ? "1" : "0";
        oTopBtn.style.pointerEvents = scrollTopVal > 80 ? "auto" : "none";

        const isEnd = scrollTopVal + getClientHeight() >= getScrollHeight() - 20;
        oBotBtn.style.opacity = isEnd ? "0" : "1";
        oBotBtn.style.pointerEvents = isEnd ? "none" : "auto";
    }

    let scrollTimer;
    window.addEventListener('scroll', () => {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(scrollHandle, 20);
    });
    window.addEventListener('load', scrollHandle);

    GM_addStyle(`
    .light-layout {
        background-image: url(https://img30.360buyimg.com/pop/jfs/t1/103195/35/25753/886812/623dc5afE76b0f9fd/917d28dbcacb8348.jpg) !important;
        background-repeat: no-repeat !important;
        background-position: top !important;
        background-attachment: fixed !important;
    }
    .light-layout-header {
        background-color: rgba(255,255,255,0.6) !important;
    }
    .light-pagination-item,
    .light-pagination-item-link,
    .light-card,
    .light-collapse,
    .light-collapse-content {
        background-color: rgba(255,255,255,0.6) !important;
        border-radius: 10px !important;
    }
    .light-list-items>.mb-3,
    .light-menu-overflow,
    .dark-menu-overflow,
    .dark-input,
    .light-layout-header>.items-center {
        background: rgba(0,0,0,0) !important;
    }
    .dark-space-item,
    .light-space-item {
        cursor: pointer;
    }
    .dark-layout {
        background-image: url(https://pic.rmb.bdstatic.com/bjh/57d2014fbe2c4760c4e32a1fab25a799.jpeg) !important;
        background-repeat: no-repeat !important;
        background-position: top !important;
        background-attachment: fixed !important;
    }
    .dark-layout-header {
        background-color: rgba(30,30,30,0.3) !important;
    }
    .dark-list-items>.mb-3,
    .dark-pagination-item,
    .dark-pagination-item-link,
    .dark-card,
    .dark-collapse,
    .dark-collapse-content {
        background-color: rgba(30,30,30,0.6) !important;
        border-radius: 10px !important;
    }
    .dark-card-body>.text-center>.text-gray-500 {
        color: rgb(126 169 235) !important;
    }

    .scroll-btn-wrap{
        position: fixed;
        bottom: 20px;
        right:20px;
        z-index: 999999;
        display:flex;
        flex-direction:column;
        gap:12px;
        touch-action: none;
    }
    .back-to-top, .back-to-bottom {
        width: 80px;
        height: 80px;
        overflow: hidden;
    }
    .back-to-top button, .back-to-bottom button {
        background-color: rgb(31, 151, 217);
        width: 80px;
        height: 80px;
        border: none;
        outline: none;
        cursor: pointer;
        color: white;
        font-size: 50px;
        border-radius: 50%;
        transition: opacity .3s ease;
        opacity:0;
        pointer-events:none;
    }
    .back-to-top button:hover, .back-to-bottom button:hover {
        opacity: .7;
    }

    @media (max-width:768px){
        .scroll-btn-wrap{
            right:12px;
            bottom:16px;
            gap:8px;
        }
        .back-to-top, .back-to-bottom {
            width:50px;
            height:50px;
        }
        .back-to-top button, .back-to-bottom button{
            width:50px;
            height:50px;
            font-size:30px;
            border-radius:50%;
        }
    }
    `);

    GM_registerMenuCommand("⚙️ 打开设置面板", openSettingPanel);

    if (shouldRun()) {
        createButtons();
    }
})();
