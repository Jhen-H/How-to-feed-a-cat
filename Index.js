const SAVE_KEY = 'myCatSave';     // 遊戲存檔
const REPORT_THRESHOLD = 30;      // 成功互動幾次後開放成果報告
let gameStarted = false;          // 按下花費確認後才開始扣能量

let catInterval;
let isProcessing = false;
let isBusy = false;
let currentCat = '#myCat';
const catActions = ['#myCat', '#myCatRight', '#myCatLeft', '#myCatIn', '#myCatUp'];
let gameStats = {
    foodClicks: 0,
    litterClicks: 0,
    foodLimit: 6,
    litterLimit: 5,
    isLocked: false
};

// 統計遊戲數據
let hasRecordedLowEnergy = false;
let gameAudit = {
    totalClicks: 0,
    timesSick: 0,
    lowEnergyCount: 0,
     initialCost: 0
};

   // 存檔：能量、花費、物資與統計全部保留
function saveGame() {
    if (!gameStarted) return;
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({
            stats: stats,
            foodClicks: gameStats.foodClicks,
            litterClicks: gameStats.litterClicks,
            audit: gameAudit,
            hasRecordedLowEnergy: hasRecordedLowEnergy
        }));
    } catch (e) {
        console.warn("無法儲存遊戲紀錄", e);
    }
}

function readSave() {
    try {
        const data = JSON.parse(localStorage.getItem(SAVE_KEY));
        return data && data.stats && data.audit ? data : null;
    } catch (e) {
        return null;
    }
}
 
// 接續上次的紀錄
function restoreGame(data) {
    Object.assign(stats, data.stats);
    Object.assign(gameAudit, data.audit);
    gameStats.foodClicks = data.foodClicks || 0;
    gameStats.litterClicks = data.litterClicks || 0;
    hasRecordedLowEnergy = !!data.hasRecordedLowEnergy;
    gameStarted = true;
 
    $("#money").text(stats.money);
    ['full', 'clean', 'health', 'happy'].forEach(function (type) {
        $(`#${type}bar`).css("width", stats[type] + "%")
            .closest('.energybar').toggleClass("danger", stats[type] < 30);
    });
 
    refreshLock();
}

function trackEvent(type, value = 1) {
    if (type === 'click') gameAudit.totalClicks += value;
    if (type === 'seedoctor') gameAudit.timesSick += value;
    if (type === 'lowEnergy') gameAudit.lowEnergyCount += value;
    
     saveGame();
}
 
// 成果報告按鈕：未達門檻顯示灰底與進度
function updateReportButton() {
    const ready = gameAudit.totalClicks >= REPORT_THRESHOLD;
    $("#showReportLink").toggleClass("waiting", !ready);
    $("#reportLink")
        .text(ready ? "查看養貓成果報告" : `成果報告（${gameAudit.totalClicks}/${REPORT_THRESHOLD}）`);
}
 
// 初始花費選單
function setupCostPicker() {
    const $items = $("#costModal .costitem");
 
    function refresh() {
        let total = 0;
        $items.each(function () {
            const $item = $(this);
            const checked = $item.find("input").prop("checked");
            const value = Number($item.data("value"));
            $item.toggleClass("off", !checked);
            $item.find(".costvalue").text(value.toLocaleString());
            $item.find(".minus").prop("disabled", !checked || value <= Number($item.data("min")));
            $item.find(".plus").prop("disabled", !checked || value >= Number($item.data("max")));
            if (checked) total += value;
        });
        $("#costTotal").text(total.toLocaleString());
        return total;
    }
 
    $items.find("input").on("change", refresh);
    $items.find(".minus, .plus").on("click", function () {
        const $item = $(this).closest(".costitem");
        const step = $(this).hasClass("plus") ? 100 : -100;
        const next = Number($item.data("value")) + step;
        $item.data("value", Math.min(Number($item.data("max")), Math.max(Number($item.data("min")), next)));
        refresh();
    });
 
    $("#costConfirm").on("click", function () {
        if (gameStarted) return;
        gameAudit.initialCost = refresh();
        stats.money = gameAudit.initialCost;
        $("#money").text(stats.money);
        gameStarted = true;
        saveGame();
        $("#costModal").fadeOut();
    });
 
    refresh();
}


function monitorStats() {
    const watchList = ['full', 'health', 'clean', 'happy'];
    let isAnyLow = watchList.some(type => stats[type] < 50);

    if (isAnyLow) {
        if (!hasRecordedLowEnergy) {
            trackEvent('lowEnergy', 1);
            hasRecordedLowEnergy = true; // 鎖定，避免重複加分
        }
    } else {
        hasRecordedLowEnergy = false;
    }
}


function lockGame(msg, reason) {
    gameStats.isLocked = true;
    gameStats.lockReason = reason;
     $("#message").stop(true, true);
    $("#megText").html(msg);
    $("#message").fadeIn();
    checkCostButtons(); // 鎖定當下就啟用按鈕並滑出選單
}

function unlockGame() {
    gameStats.isLocked = false;
    gameStats.lockReason = null; // 確保原因被清空
    $("#message").stop(true, true).fadeOut(100, function () {
    $("#megText").html(""); // 徹底清空視窗內容
    });
}

// 依目前物資與健康狀況決定要鎖定或解鎖
function refreshLock() {
    if (gameStats.foodClicks >= gameStats.foodLimit) {
        lockGame("飼料吃完了！<br> 快幫小貓買新乾乾", 'food');
    } else if (gameStats.litterClicks >= gameStats.litterLimit) {
        lockGame("貓砂不夠了！ <br> 趕快買回來補充", 'litter');
    } else if ($(".energybar").hasClass("danger")) {
        lockGame("貓咪現在生病中，請先去獸醫檢查！", 'sick');
    } else {
        unlockGame();
    }
    checkCostButtons();
}

function resetCat() {
    $(".allCat").not("#playing").not("#playing1").stop(true, true).hide();
}

function finishAction() {
    $("#playing, #playing1").stop(true, true).hide();
    isBusy = false;
    $(".funButton").removeClass("busy"); // 動畫結束，恢復按鈕
    resetCat();
    $('#myCat').fadeIn("slow");
    currentCat = '#myCat';
    checkCostButtons();
    catwhere();
}

let stats = {
    full: 80,
    clean: 80,
    health: 80,
    happy: 80,
    money: 0
};

// 能量更新函式
function updateStats(updates, checkUI = true) {
    for (let type in updates) {
        let change = updates[type];
        if (type === 'money') {
            stats.money += change;
            $("#money").text(stats.money);
            continue;
        }

        let $thisbar = $(`#${type}bar`).closest('.energybar');
        let $fill = $(`#${type}bar`);

        stats[type] = Math.min(100, Math.max(0, stats[type] + change));
        $fill.css("width", stats[type] + "%");

        // 僅保留視覺晃動，不跳視窗
        if (change > 0 && stats[type] > 100) {
            $thisbar.addClass("shaking");
            setTimeout(() => $thisbar.removeClass("shaking"), 300);
        }

        // 危險模式檢查
        if (stats[type] < 30 && ['full', 'health', 'clean', 'happy'].includes(type)) {
            $thisbar.addClass("danger");

            const typeNames = {
                'full': '餓太久',
                'health': '疏於照顧',
                'clean': '環境髒亂',
                'happy': '太憂鬱'
            };

            if (!gameStats.isLocked) {
                gameStats.isLocked = true;
                lockGame("注意！貓咪" + typeNames[type] + "生病了！<br> 請務必帶牠去獸醫檢查", 'sick');
            }
        } else {
            // 這裡不要移除鎖定，因為遊戲被鎖定通常需要手動去看醫生來解鎖
            $thisbar.removeClass("danger");
        }
    }
        checkCostButtons();
        monitorStats();
        saveGame();
}

// 物資檢查
function checkStatus(action) {
    if (action === 'eat') {
        gameStats.foodClicks++;
        if (gameStats.foodClicks >= gameStats.foodLimit) {
            lockGame("飼料吃完了！<br> 快幫小貓買新乾乾", 'food');
            saveGame();
            return false; // 代表「不能繼續」
        }
    }
    // 檢查貓砂
    if (action === 'clean') {
        gameStats.litterClicks++;
        if (gameStats.litterClicks >= gameStats.litterLimit) {
            lockGame("貓砂不夠了！ <br> 趕快買回來補充", 'litter');
            saveGame();
            return false;
        }
    }
    return true; // 代表「可以繼續」
}

//左側選單切換使用狀態
function checkCostButtons() {
    let isEmergency = $(".energybar").hasClass("danger");
    // 這裡我們直接計算，不用 if 判斷，toggleClass 的第二個參數就是布林值
    $("#buyFood").toggleClass("enabled", gameStats.foodClicks >= gameStats.foodLimit);
    $("#buyLitter").toggleClass("enabled", gameStats.litterClicks >= gameStats.litterLimit);
    $("#doctor").toggleClass("enabled", isEmergency);
    // 只要有任何按鈕可用，左側選單就自動滑出
    $(".cost").toggleClass("open", $(".cost li.enabled").length > 0);
}

// 玩耍動畫
function startPlaySequence(onFinished) { //回調函數 確保動畫已結束
    $("#playing, #playing1").stop(true, true).finish();
    $("#playing").css({ display: "none", opacity: 0 });
    //透明度設為1 不透明 避免出現時閃現
    $("#playing1").css({ display: "none", opacity: 1 }).removeClass("blur-wiggle");

    $("#playing")
        .css({ bottom: "-20%", display: "block", transform: "translateX(-50%) scale(0.8)" })
        .animate({
            bottom: "27%"
        }, 500, "swing"); //緩動函數 動畫會先慢、中間快、最後慢

    $("#playing").animate({ opacity: 1 }, {
        step: function (now, fx) { //現在屬性值,動畫的進度
            let scaleValue = 1.0 + (0.05 * fx.pos); // 從 1 變到 1.05
            $(this).css('transform', 'translateX(-50%) scale(' + scaleValue + ')');
        },
        duration: 500
    });

    setTimeout(function () {
        $("#playing").fadeOut("fast", function () {
            $("#playing1")
                .css({ bottom: "12%", left: "50%", opacity: 1, display: "block", transform: "translateX(-50%)" })
                .animate({ left: "68%" }, 400, function () {
                    // 加入晃動特效
                    $(this).addClass("blur-wiggle");

                    setTimeout(function () {
                        $("#playing1")
                            .removeClass("blur-wiggle")
                            .fadeOut("slow", function () {
                                $(this).css({ display: "none", transform: "translateX(-50%)" });
                                if (typeof onFinished === 'function') onFinished(); //確保是可執行的函式
                            });
                    }, 2000);
                });
        });
    }, 900);
}

// 貓咪狀態轉換
function changeState(action) {

    if (gameStats.isLocked) {
        let msg = "目前無法進行此動作，請檢查狀態！"; // 預設值

        switch (gameStats.lockReason) {
            case 'food': msg = "飼料吃完了！<br> 快幫小貓買新乾乾"; break;
            case 'litter': msg = "貓砂不夠了！ <br> 趕快買回來補充"; break;
            case 'sick': msg = "貓咪現在生病中，請先去獸醫檢查！"; break;
        }

        $("#megText").html(msg);
        $("#message").fadeIn();
        return;
    }

    if (isBusy) return; // 如果已經有人執行動畫 中斷函式

    // 先檢查是否吃飽，吃飽時不消耗飼料
    if (action === 'eat' && stats.full >= 100) {
        $("#megText").html("吃太多囉!!<br>要變阿嬤養的貓了>_<");
        $("#message").fadeIn();
        return;
    }
    
     //檢查物資是否足夠
    if (!checkStatus(action)) return;

    isBusy = true;
     $(".funButton").addClass("busy"); // 動畫期間按鈕變淡、不可點
    resetCat();
    trackEvent('click', 1);           // 只計算成功的動作
    updateReportButton();

    if (action === 'eat') {
        updateStats({ full: 15, health: 3, happy: 3 }, false);
        $("#myCatEat").css({ "left": "54.5%", "bottom": "23%" });
        $("#myCatEat").fadeIn("slow", function () {
            setTimeout(function () {
                $("#myCatEat").fadeOut("slow", function () { finishAction(); });
            }, 2000);
        });
    } else if (action === 'clean') {
        updateStats({ clean: 15, health: 3, happy: 2 }, false);
        $("#myCatPupu").fadeIn("slow", function () {
            setTimeout(function () {
                $("#myCatPupu").fadeOut("slow", function () { finishAction(); });
            }, 2000);
        });
    } else if (action === 'play') {
        updateStats({ happy: 15, health: 2 });
        // 把 finishAction 傳入，動畫結束時自動觸發
        startPlaySequence(finishAction);
    } else if (action === 'drink') {
        updateStats({ clean: 8, health: 5 });
        $("#myCatEat").css({ "left": "63%", "bottom": "26%", "width": "12%" });
        $("#myCatEat").fadeIn("slow", function () {
            setTimeout(function () {
                $("#myCatEat").fadeOut("slow", function () {
                    $(this).css("width", "11%");
                    finishAction();
                });
            }, 2000);
        });
    }
}



// 貓咪輪播函式
function catwhere() {
    clearInterval(catInterval);

    catInterval = setInterval(function () {
        if (isBusy) return;
        $(".allCat").stop(true, true).fadeOut("fast");

        let nextCat;
        do {
            const randomIndex = Math.floor(Math.random() * catActions.length);
            nextCat = catActions[randomIndex];
        } while (nextCat === currentCat); // 如果貓咪一樣就重做一次迴圈
        currentCat = nextCat;
        $(nextCat).fadeIn("slow");
    }, 6000);
}


$(document).ready(function () {
    // 動作按鈕
    $('#food').off("click").on("click", () => changeState('eat'));
    $('#clean').off("click").on("click", () => changeState('clean'));
    $('#toy').off("click").on("click", () => changeState('play'));
    $('#water').off("click").on("click", () => changeState('drink'));

    // 購買行為統一處理
    $('#buyFood').off("click").on("click", function () {
        if (isProcessing) return;
        isProcessing = true;
        gameStats.foodClicks = 0;
        updateStats({ money: 150 });
        refreshLock(); // 如果還在生病或缺其他物資，維持鎖定

        setTimeout(() => {
            checkCostButtons();
        }, 50);

        setTimeout(() => {
            isProcessing = false;
        }, 300);
    });

    $('#buyLitter').off("click").on("click", function () {
        if (isProcessing) return;
        isProcessing = true;
        gameStats.litterClicks = 0;
        updateStats({ money: 250 });
        refreshLock(); // 如果還在生病或缺其他物資，維持鎖定

        setTimeout(() => {
            checkCostButtons();
        }, 50);

        setTimeout(() => isProcessing = false, 300);
    });

    $('#doctor').off("click").on("click", function () {
        gameStats.isLocked = false;
        updateStats({ full: 100, clean: 100, health: 100, happy: 100 });
        $(".energybar").removeClass("danger");
        updateStats({ money: 2000 });
        refreshLock(); // 物資用完時仍需先購買
        setTimeout(() => {
            checkCostButtons();
        }, 50);
        trackEvent('seedoctor', 1);
    });


    // 能量條自動減少
    var energyDecay = { full: 5, clean: 4, happy: 4, health: 3 };

Object.keys(energyDecay).forEach(function (type) {
    setInterval(function () {
        // 尚未確認花費，或分頁在背景時暫停
        if (!gameStarted || document.hidden) return;
        if (stats[type] > 0) {
            let updateObj = {};
            updateObj[type] = -energyDecay[type];
            updateStats(updateObj, false);
        }
    }, 8000);
});

    $('#myCat').fadeIn("slow");
    currentCat = '#myCat';
    catwhere();





    //結算畫面用
   $("#reportLink").on("click", function (e) {
        if (gameAudit.totalClicks >= REPORT_THRESHOLD) {
            saveGame();
            return;
        }
        e.preventDefault();
        $("#megText").html(`再成功互動 ${REPORT_THRESHOLD - gameAudit.totalClicks} 次，就能看成果報告囉！`);
        $("#message").fadeIn();
    });

  // 點擊重新開始，開啟自訂彈窗
$("#restartBtn").on("click", function () {
    $("#resetModal").css("display", "flex");
});

// 點擊取消
$("#cancelReset").on("click", function () {
    $("#resetModal").hide();
});

// 點擊確認
$("#confirmReset").on("click", function () {

    gameStarted = false; // 避免重新載入前又存檔

    try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem('myCatGameStats');
    } catch (e) {
        console.warn("無法清除遊戲紀錄", e);
    }

    window.location.reload();
});
 
    // 紀錄被其他分頁修改時，這個分頁停止存檔，避免覆蓋
    window.addEventListener('storage', function (e) {
        if (e.key !== SAVE_KEY || $("#staleModal").length) return;
        gameStarted = false;
        $('<div id="staleModal" class="meg costmodal"><div class="megcontent">' +
            '<p>遊戲紀錄已在其他分頁更新</p><button type="button">在這裡繼續</button></div></div>')
            .appendTo(".roombackground")
            .find("button").on("click", () => window.location.reload());
    });
     // 按上一頁回到舊畫面時，重新讀取最新紀錄
    window.addEventListener('pageshow', function (e) {
        if (e.persisted) window.location.reload();
    });
 
    // 有紀錄就接續，沒有就先選初始花費
    setupCostPicker();
    const saved = readSave();
    if (saved) {
        restoreGame(saved);
    } else {
        $("#costModal").css("display", "flex");
    }
    updateReportButton();
});
