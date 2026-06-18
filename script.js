pdfjsLib.GlobalWorkerOptions.workerSrc =
    "./libs/pdf.worker.min.js";

let pdfDoc = null;
let pdfBytes = null;
let currentPage = 1;
let pdfFile = null;
let notoFontBytes = null;
let previewPdfUrl = null;
let presets = {};

const pdfInput = document.getElementById("pdfInput");

const originalCanvas = document.getElementById("originalCanvas");
const previewCanvas = document.getElementById("previewCanvas");

const originalCtx = originalCanvas.getContext("2d");
const previewCtx = previewCanvas.getContext("2d");

const pageInfo = document.getElementById("pageInfo");
const statusBox = document.getElementById("status");

const splitCheckbox = document.getElementById("splitPages");

pdfInput.addEventListener("change", loadPdf);

splitCheckbox.addEventListener("change", updateUI);

document.getElementById("prevPage")
    .addEventListener("click", () => {
        if (!pdfDoc) return;
        if (currentPage > 1) {
            currentPage--;
            renderCurrentPage();
        }
    });

document.getElementById("nextPage")
    .addEventListener("click", () => {
        if (!pdfDoc) return;
        if (currentPage < pdfDoc.numPages) {
            currentPage++;
            renderCurrentPage();
        }
    });

document.getElementById("openPdfButton")
    .addEventListener("click", () => {

        console.log(
            "clicked",
            previewPdfUrl
        );

        if (!previewPdfUrl) {

            alert(
                "previewPdfUrl is null"
            );

            return;
        }

        const w =
            window.open(
                previewPdfUrl,
                "_blank"
            );

        console.log(
            "window",
            w
        );
    });

document.getElementById("savePreset")
    .addEventListener("click", () => {

        const name =
            document.getElementById(
                "presetSelect"
            ).value;

        if (
            !name
        ) {
            return;
        }

        if (
            presets[name]
            .builtIn
        ) {

            alert(
                "組み込みプリセットは上書きできません"
            );

            return;
        }

        presets[name]
            .settings =
            collectSettings();

        savePresets();
    });

document.getElementById("saveAsPreset")
    .addEventListener("click", () => {

        const name =
            prompt(
                "プリセット名"
            );

        if (
            !name
        ) {
            return;
        }

        if (
            presets[name]
        ) {

            alert(
                "同名のプリセットが存在します"
            );

            return;
        }

        presets[name] = {

            builtIn: false,

            settings:
                collectSettings()
        };

        savePresets();

        refreshPresetList();

        document
            .getElementById(
                "presetSelect"
            )
            .value =
            name;
    });

document.getElementById("renamePreset")
    .addEventListener("click", () => {

        const oldName =
            document.getElementById(
                "presetSelect"
            ).value;

        if (
            !oldName
        ) {
            return;
        }

        const newName =
            prompt(
                "新しい名前",
                oldName
            );

        if (
            !newName ||
            newName === oldName
        ) {
            return;
        }

        if (
            presets[newName]
        ) {

            alert(
                "同名のプリセットが存在します"
            );

            return;
        }

        presets[newName] =
            presets[oldName];

        delete presets[oldName];

        savePresets();

        refreshPresetList();

        document
            .getElementById(
                "presetSelect"
            )
            .value =
            newName;
    });

document.getElementById("deletePreset")
    .addEventListener("click", () => {

        const name =
            document.getElementById(
                "presetSelect"
            ).value;

        if (
            !name
        ) {
            return;
        }

        if (
            presets[name]
            .builtIn
        ) {

            alert(
                "組み込みプリセットは削除できません"
            );

            return;
        }

        if (
            !confirm(
                `"${name}" を削除しますか？`
            )
        ) {
            return;
        }

        delete presets[name];

        savePresets();

        refreshPresetList();
    });

document.getElementById("presetSelect")
    .addEventListener("change", () => {

        const name =
            document.getElementById(
                "presetSelect"
            ).value;

        if (
            presets[name]
        ) {

            applySettings(
                presets[name]
                .settings
            );
        }
    });

document.getElementById("refreshPreview")
    .addEventListener("click", renderCurrentPage);

document.getElementById("exportPdf")
    .addEventListener("click", exportPdf);

document.getElementById("syncUpperLower")
    .addEventListener("change",updateSyncState);

const fields = [
    "Left",
    "Right",
    "Top",
    "Bottom"
];

for (const name of fields) {

    document.getElementById("upper" + name)
        .addEventListener("input", () => {

            syncField(
                "upper" + name,
                "lower" + name
            );

            if (pdfDoc) {
                renderCurrentPage();
            }
        });

    document.getElementById("lower" + name)
        .addEventListener("input", () => {

            if (pdfDoc) {
                renderCurrentPage();
            }
        });
}

const defaultPresets = {

    "空白": {

        builtIn: true,

        settings: {

            crop: {

                split: false,

                upper: {
                    left: 0,
                    right: 100,
                    top: 0,
                    bottom: 100
                },

                lower: {
                    left: 0,
                    right: 100,
                    top: 0,
                    bottom: 100
                }
            },

            text: {

                titleText: "",

                titleTextPosition:
                    "top-center",

                pageNumberEnabled:
                    false,

                pageNumberPosition:
                    "bottom-right"
            }
        }
    },

    "CG": {

        builtIn: true,

        settings: {

            crop: {

                split: true,

                upper: {
                    left: 15,
                    right: 85,
                    top: 21,
                    bottom: 97
                },

                lower: {
                    left: 15,
                    right: 85,
                    top: 8,
                    bottom: 84
                }
            },

            text: {

                titleText:
                    "CG 第N回",

                titleTextPosition:
                    "bottom-left",

                pageNumberEnabled:
                    true,

                pageNumberPosition:
                    "bottom-right"
            }
        }
    }
};

async function loadPdf(event) {

    pdfFile = event.target.files[0];

    if (!pdfFile) return;

    const rawBytes = await pdfFile.arrayBuffer();

    pdfBytes = new Uint8Array(rawBytes);

    pdfDoc = await pdfjsLib.getDocument({
        data: pdfBytes.slice()
    }).promise;

    currentPage = 1;

    statusBox.textContent =
        `PDF読込完了 (${pdfDoc.numPages}ページ)`;

    renderCurrentPage();
}

function getCropSettings() {

    return {

        split:
            document.getElementById(
                "splitPages"
            ).checked,

        upper: {

            left:
                Number(
                    document.getElementById(
                        "upperLeft"
                    ).value
                ),

            right:
                Number(
                    document.getElementById(
                        "upperRight"
                    ).value
                ),

            top:
                Number(
                    document.getElementById(
                        "upperTop"
                    ).value
                ),

            bottom:
                Number(
                    document.getElementById(
                        "upperBottom"
                    ).value
                )
        },

        lower: {

            left:
                Number(
                    document.getElementById(
                        "lowerLeft"
                    ).value
                ),

            right:
                Number(
                    document.getElementById(
                        "lowerRight"
                    ).value
                ),

            top:
                Number(
                    document.getElementById(
                        "lowerTop"
                    ).value
                ),

            bottom:
                Number(
                    document.getElementById(
                        "lowerBottom"
                    ).value
                )
        }
    };
}

function getTextSettings() {

    return {

        titleText:
            document.getElementById(
                "titleText"
            ).value,

        titleTextPosition:
            document.getElementById(
                "titleTextPosition"
            ).value,

        pageNumberEnabled:
            document.getElementById(
                "enablePageNumber"
            ).checked,

        pageNumberPosition:
            document.getElementById(
                "pageNumberPosition"
            ).value
    };
}

function collectSettings() {

    return {

        crop:
            getCropSettings(),

        text:
            getTextSettings()
    };
}

function applySettings(settings) {

    document.getElementById(
        "splitPages"
    ).checked =
        settings.crop.split;

    document.getElementById(
        "upperLeft"
    ).value =
        settings.crop.upper.left;

    document.getElementById(
        "upperRight"
    ).value =
        settings.crop.upper.right;

    document.getElementById(
        "upperTop"
    ).value =
        settings.crop.upper.top;

    document.getElementById(
        "upperBottom"
    ).value =
        settings.crop.upper.bottom;

    document.getElementById(
        "lowerLeft"
    ).value =
        settings.crop.lower.left;

    document.getElementById(
        "lowerRight"
    ).value =
        settings.crop.lower.right;

    document.getElementById(
        "lowerTop"
    ).value =
        settings.crop.lower.top;

    document.getElementById(
        "lowerBottom"
    ).value =
        settings.crop.lower.bottom;

    document.getElementById(
        "titleText"
    ).value =
        settings.text.titleText;

    document.getElementById(
        "titleTextPosition"
    ).value =
        settings.text.titleTextPosition;

    document.getElementById(
        "enablePageNumber"
    ).checked =
        settings.text.pageNumberEnabled;

    document.getElementById(
        "pageNumberPosition"
    ).value =
        settings.text.pageNumberPosition;

        document.getElementById(
            "syncUpperLower"
        ).checked = false;

    updateUI();

    if (pdfDoc) {

        renderCurrentPage();
    }
}

async function renderCurrentPage() {

    if (!pdfDoc) return;

    const page = await pdfDoc.getPage(currentPage);

    const viewport = page.getViewport({
        scale: 1.4
    });

    originalCanvas.width = viewport.width;
    originalCanvas.height = viewport.height;

    await page.render({
        canvasContext: originalCtx,
        viewport
    }).promise;

    drawPreview();

    pageInfo.textContent =
        `ページ ${currentPage} / ${pdfDoc.numPages}`;
}

function drawPreview() {

    let upperX1, upperY1, upperX2, upperY2;
    let lowerX1, lowerY1, lowerX2, lowerY2;
    let half;

    let x1, y1, x2, y2;

    const settings = getCropSettings();

    previewCanvas.width = originalCanvas.width;
    previewCanvas.height = originalCanvas.height;

    previewCtx.clearRect(
        0,
        0,
        previewCanvas.width,
        previewCanvas.height
    );

    previewCtx.drawImage(
        originalCanvas,
        0,
        0
    );

    const w = previewCanvas.width;
    const h = previewCanvas.height;

    if (!settings.split) {

        const crop = settings.upper;

        x1 = w * crop.left / 100;
        x2 = w * crop.right / 100;

        y1 = h * crop.top / 100;
        y2 = h * crop.bottom / 100;

        drawMaskRegion(
            x1,
            y1,
            x2,
            y2,
            0,
            h,
        );

    } else {

        half = h / 2;

        const upper = settings.upper;
        const lower = settings.lower;

        upperX1 =
            w * upper.left / 100;

        upperX2 =
            w * upper.right / 100;

        upperY1 =
            half * upper.top / 100;

        upperY2 =
            half * upper.bottom / 100;

        lowerX1 =
            w * lower.left / 100;

        lowerX2 =
            w * lower.right / 100;

        lowerY1 =
            half * lower.top / 100;

        lowerY2 =
            half * lower.bottom / 100;

        drawMaskRegion(
            upperX1,
            upperY1,
            upperX2,
            upperY2,
            0,
            half,
        );

        drawMaskRegion(
            lowerX1,
            half + lowerY1,
            lowerX2,
            half + lowerY2,
            half,
            h,
        );
    }

    drawTextPreview(
        settings,
        w,
        h,

        settings.split
            ? {
                upperX1,
                upperY1,
                upperX2,
                upperY2,

                lowerX1,
                lowerY1,
                lowerX2,
                lowerY2,

                half
            }
            : {
                x1,
                y1,
                x2,
                y2
            }
    );
}

function drawTextPreview(
    settings,
    w,
    h,
    cropInfo
) {

    const textSettings =
        getTextSettings();

    if (
        !textSettings.titleText &&
        !textSettings.pageNumberEnabled
    ) {
        return;
    }

    if (textSettings.titleText) {

        if (!settings.split) {

            drawTextArea(
                cropInfo.x1,
                cropInfo.y1,
                cropInfo.x2,
                cropInfo.y2,
                textSettings.titleTextPosition,
                "rgba(255,255,0,0.25)"
            );

        } else {

            drawTextArea(
                cropInfo.upperX1,
                cropInfo.upperY1,
                cropInfo.upperX2,
                cropInfo.upperY2,
                textSettings.titleTextPosition,
                "rgba(255,255,0,0.25)"
            );

            drawTextArea(
                cropInfo.lowerX1,
                cropInfo.half + cropInfo.lowerY1,
                cropInfo.lowerX2,
                cropInfo.half + cropInfo.lowerY2,
                textSettings.titleTextPosition,
                "rgba(255,255,0,0.25)"
            );

        }
    }

    if (textSettings.pageNumberEnabled) {

        if (!settings.split) {

            drawTextArea(
                cropInfo.x1,
                cropInfo.y1,
                cropInfo.x2,
                cropInfo.y2,
                textSettings.pageNumberPosition,
                "rgba(0,0,255,0.25)"
            );

        } else {

            drawTextArea(
                cropInfo.upperX1,
                cropInfo.upperY1,
                cropInfo.upperX2,
                cropInfo.upperY2,
                textSettings.pageNumberPosition,
                "rgba(0,0,255,0.25)"
            );

            drawTextArea(
                cropInfo.lowerX1,
                cropInfo.half + cropInfo.lowerY1,
            cropInfo.lowerX2,
            cropInfo.half + cropInfo.lowerY2,
            textSettings.pageNumberPosition,
            "rgba(0,0,255,0.25)"
        );

    }
}

}

function drawTextArea(
    x1,
    y1,
    x2,
    y2,
    position,
    color
) {

    const areaWidth =
        x2 - x1;

    const areaHeight =
        y2 - y1;

    const boxWidth = 80;
    const boxHeight = 20;

    let x;
    let y;

    switch(position) {

        case "top-left":

            x = x1 + 10;
            y = y1 + 10;
            break;

        case "top-center":

            x =
                x1 +
                (areaWidth - boxWidth)
                / 2;

            y = y1 + 10;
            break;

        case "top-right":

            x =
                x2 -
                boxWidth -
                10;

            y = y1 + 10;
            break;

        case "bottom-left":

            x = x1 + 10;

            y =
                y2 -
                boxHeight -
                10;

            break;

        case "bottom-center":

            x =
                x1 +
                (areaWidth - boxWidth)
                / 2;

            y =
                y2 -
                boxHeight -
                10;

            break;

        case "bottom-right":

            x =
                x2 -
                boxWidth -
                10;

            y =
                y2 -
                boxHeight -
                10;

            break;
    }

    previewCtx.fillStyle =
        color;

    previewCtx.fillRect(
        x,
        y,
        boxWidth,
        boxHeight
    );
}

function drawMaskRegion(
    x1,
    y1,
    x2,
    y2,
    regionTop,
    regionBottom,
) {

    previewCtx.fillStyle =
        "rgba(255,0,0,0.15)";

    previewCtx.fillRect(
        0,
        regionTop,
        previewCanvas.width,
        y1 - regionTop
    );

    previewCtx.fillRect(
        0,
        y2,
        previewCanvas.width,
        regionBottom - y2
    );

    previewCtx.fillRect(
        0,
        y1,
        x1,
        y2 - y1
    );

    previewCtx.fillRect(
        x2,
        y1,
        previewCanvas.width - x2,
        y2 - y1
    );
}

async function exportPdf() {

    document.getElementById("pdfResult")
        .textContent = "PDF作成中...";

    document.getElementById("openPdfButton")
        .style.display = "none";

    const textSettings = getTextSettings();

    if (!pdfBytes) return;

    const settings = getCropSettings();

    const errors = validateSettings(settings);

    if (errors.length > 0) {

        alert(
            "入力エラー:\n\n" +
            errors.join("\n")
        );

        return;
    }

    statusBox.textContent =
        "PDF作成中...";

    const srcPdf =
        await PDFLib.PDFDocument.load(pdfBytes);

    if (!notoFontBytes) {

        notoFontBytes =
            await fetch(
                "fonts/NotoSansJP/NotoSansJP-Regular.ttf"
            ).then(
                r => r.arrayBuffer()
            );
    }

    const outPdf =
        await PDFLib.PDFDocument.create();

    outPdf.registerFontkit(fontkit);

    const font =
        await outPdf.embedFont(
            notoFontBytes
        );

    const pages = srcPdf.getPages();

    for (const page of pages) {

        const width = page.getWidth();
        const height = page.getHeight();

        if (!settings.split) {

            await addCropPage(
                srcPdf,
                outPdf,
                page,
                width,
                height,
                settings,
                outPdf.getPageCount() + 1,
                textSettings,
                font
            );

        } else {

            await addSplitPage(
                srcPdf,
                outPdf,
                page,
                width,
                height,
                settings,
                outPdf.getPageCount() + 1,
                textSettings,
                font,
                true
            );


            await addSplitPage(
                srcPdf,
                outPdf,
                page,
                width,
                height,
                settings,
                outPdf.getPageCount() + 1,
                textSettings,
                font,
                false
            );
        }

    }

    const bytes = await outPdf.save();

        const blob =
            new Blob(
                [bytes],
                {
                    type:
                        "application/pdf"
                }
            );

        if (previewPdfUrl) {

            URL.revokeObjectURL(
                previewPdfUrl
            );
        }

        previewPdfUrl =
            URL.createObjectURL(
                blob
            );

        document.getElementById(
            "pdfResult"
        ).textContent =
            "PDF出力";

        document.getElementById(
            "openPdfButton"
        ).style.display =
            "inline-block";
}

async function addCropPage(
    srcPdf,
    outPdf,
    srcPage,
    width,
    height,
    settings,
    pageNumber,
    textSettings,
    font
) {

    const crop = settings.upper;

    const [embedded] =
        await outPdf.embedPages([srcPage]);

    const x =
        width * crop.left / 100;

    const cropWidth =
        width *
        (crop.right - crop.left)
        / 100;

    const y =
        height *
        (100 - crop.bottom)
        / 100;

    const cropHeight =
        height *
        (crop.bottom - crop.top)
        / 100;

    const newPage =
        outPdf.addPage([
            cropWidth,
            cropHeight
        ]);

    newPage.drawPage(embedded,{
        x: -x,
        y: -y
    });

    addPageDecorations(
        newPage,
        pageNumber,
        textSettings,
        font
    );
}

async function addSplitPage(
    srcPdf,
    outPdf,
    srcPage,
    width,
    height,
    settings,
    pageNumber,
    textSettings,
    font,
    upper
) {

    const crop =
    upper
        ? settings.upper
        : settings.lower;

    const [embedded] =
        await outPdf.embedPages([srcPage]);

    const half = height / 2;

    const cropX =
        width * crop.left / 100;

    const cropWidth =
        width *
        (crop.right - crop.left)
        / 100;

    const cropHeight =
        half *
        (crop.bottom - crop.top)
        / 100;

    let srcY;

    if (upper) {

        srcY =
            half +
            half *
            (100 - crop.bottom)
            / 100;

    } else {

        srcY =
            half *
            (100 - crop.bottom)
            / 100;
    }

    const newPage =
        outPdf.addPage([
            cropWidth,
            cropHeight
        ]);

    newPage.drawPage(
        embedded,
        {
            x: -cropX,
            y: -srcY
        }
    );

    addPageDecorations(
        newPage,
        pageNumber,
        textSettings,
        font
    );
}

function validateSettings(settings) {

    const errors = [];

    function validateCrop(name, crop) {

        if (crop.left >= crop.right) {

            errors.push(
                `${name}: 左端は右端より小さくしてください`
            );
        }

        if (crop.top >= crop.bottom) {

            errors.push(
                `${name}: 上端は下端より小さくしてください`
            );
        }

        if (
            crop.left < 0 ||
            crop.right > 100 ||
            crop.top < 0 ||
            crop.bottom > 100
        ) {

            errors.push(
                `${name}: 値は0～100の範囲で入力してください`
            );
        }

        const width =
            crop.right - crop.left;

        const height =
            crop.bottom - crop.top;

        if (width < 1) {

            errors.push(
                `${name}: 横幅が小さすぎます`
            );
        }

        if (height < 1) {

            errors.push(
                `${name}: 高さが小さすぎます`
            );
        }
    }

    validateCrop(
        "上ページ",
        settings.upper
    );

    if (settings.split) {

        validateCrop(
            "下ページ",
            settings.lower
        );
    }

    return errors;
}

function addPageDecorations(
    newPage,
    outputPageNumber,
    settings,
    font
) {

    const width =
        newPage.getWidth();

    const height =
        newPage.getHeight();

    const fontSize = 10;

    if (settings.titleText) {
        
        const text = settings.titleText;

        const pos =
            getPosition(
                width,
                height,
                settings.titleTextPosition,
                font,
                text,
                fontSize
            );

        newPage.drawText(
            text,
            {
                x: pos.x,
                y: pos.y,
                size: fontSize,
                font
            }
        );
    }

    if (
        settings.pageNumberEnabled
    ) {

        const text = String(outputPageNumber);

        const pos =
            getPosition(
                width,
                height,
                settings.pageNumberPosition,
                font,
                text,
                fontSize
            );

        newPage.drawText(
            text,
            {
                x: pos.x,
                y: pos.y,
                size: fontSize,
                font
            }
        );
    }
}

function getPosition(
    width,
    height,
    position,
    font,
    text,
    size = 10
) {

    const margin = 10;

    const widthNoText = width - font.widthOfTextAtSize(text, size);

    switch (position) {

        case "top-left":
            return {
                x: margin,
                y: height - size - margin
            };

        case "top-center":
            return {
                x: widthNoText / 2,
                y: height - size - margin
            };

        case "top-right":
            return {
                x: widthNoText - margin,
                y: height - size - margin
            };

        case "bottom-left":
            return {
                x: margin,
                y: margin
            };

        case "bottom-center":
            return {
                x: widthNoText / 2,
                y: margin
            };

        case "bottom-right":
            return {
                x: widthNoText - margin,
                y: margin
            };
    }
}

function loadPresets() {

    const saved =
        localStorage.getItem(
            "pdfPresets"
        );

    if (saved) {

        presets =
            JSON.parse(saved);

        return;
    }

    presets =
        structuredClone(
            defaultPresets
        );

    savePresets();
}

function savePresets() {

    localStorage.setItem(
        "pdfPresets",
        JSON.stringify(
            presets
        )
    );
}

function refreshPresetList() {

    const select =
        document.getElementById(
            "presetSelect"
        );

    select.innerHTML = "";

    Object.keys(
        presets
    ).forEach(name => {

        const option =
            document.createElement(
                "option"
            );

        option.value =
            name;

        option.textContent =
            name;

        select.appendChild(
            option
        );
    });
}

function syncSingleValue(
    sourceId,
    targetId
) {

    if (
        !document.getElementById(
            "syncUpperLower"
        ).checked
    ) {
        return;
    }

    document.getElementById(
        targetId
    ).value =
        document.getElementById(
            sourceId
        ).value;
}

function syncField(
    sourceId,
    targetId
) {

    if (
        !document.getElementById(
            "syncUpperLower"
        ).checked
    ) {
        return;
    }

    document.getElementById(
        targetId
    ).value =
        document.getElementById(
            sourceId
        ).value;
}

function updateSyncState() {

    const synced =
        document.getElementById(
            "syncUpperLower"
        ).checked;

    const fields = [
        "Left",
        "Right",
        "Top",
        "Bottom"
    ];

    for (const name of fields) {

        document.getElementById(
            "lower" + name
        ).disabled = synced;
    }
}

function updateUI() {

    const split =
        document.getElementById(
            "splitPages"
        ).checked;

    document.getElementById(
        "lowerSettings"
    ).style.display =
        split ? "block" : "none";
}

loadPresets();
refreshPresetList();
updateSyncState();

applySettings(
    presets[
        Object.keys(
            presets
        )[0]
    ].settings
);

const firstPreset =
    Object.keys(
        presets
    )[0];

if (firstPreset) {

    document.getElementById(
        "presetSelect"
    ).value =
        firstPreset;

    applySettings(
        presets[
            firstPreset
        ].settings
    );
}

updateUI();
