
"use strict";

/* ======================================
   BUILDLY STUDIO - MAIN APPLICATION
====================================== */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const STORAGE_KEY = "buildly_studio_project_v2";

let editor = null;
let currentFile = "index.html";
let files = {};
let models = {};
let previewTimer = null;
let toastTimer = null;
let livePreview = true;
let autoSave = true;
let previewVisible = true;

const defaultFiles = {
  "index.html": `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Website</title>
</head>
<body>

  <header>
    <h1>Salom, dunyo!</h1>
    <p>Buildly Studio yordamida yaratilgan saytim.</p>
  </header>

  <main>
    <h2>Mening birinchi loyiham</h2>
    <p>HTML, CSS va JavaScript bilan ishlashni boshlang.</p>
    <button id="helloButton">Meni bosing</button>
  </main>

</body>
</html>`,

  "style.css": `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  min-height: 100vh;
  background: #101426;
  color: white;
  font-family: Arial, sans-serif;
  display: grid;
  place-items: center;
  text-align: center;
}

header {
  padding: 30px;
}

h1 {
  font-size: 55px;
  color: #987aff;
  margin-bottom: 15px;
}

p {
  color: #b7bfd3;
  line-height: 1.7;
}

main {
  padding: 35px;
  background: #1b2340;
  border: 1px solid #394467;
  border-radius: 18px;
  max-width: 550px;
}

h2 {
  margin-bottom: 15px;
}

button {
  margin-top: 25px;
  padding: 13px 25px;
  border: none;
  border-radius: 8px;
  background: #8a6cff;
  color: white;
  font-size: 15px;
  cursor: pointer;
  transition: .2s;
}

button:hover {
  background: #6d4de0;
  transform: translateY(-2px);
}`,

  "app.js": `const button = document.getElementById("helloButton");

if (button) {
  button.addEventListener("click", () => {
    alert("Buildly Studio ishlayapti!");
  });
}

console.log("Website successfully loaded!");`
};

/* ======================================
   STORAGE
====================================== */

function loadProject() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const data = JSON.parse(saved);

      if (data.files && typeof data.files === "object") {
        files = {};

        Object.entries(data.files).forEach(([name, content]) => {
          if (
            typeof name === "string" &&
            typeof content === "string" &&
            name.length < 120
          ) {
            files[name] = content;
          }
        });

        if (Object.keys(files).length) return;
      }
    }
  } catch (error) {
    console.warn("Saved project could not be loaded:", error);
  }

  files = {...defaultFiles};
}

function saveProject() {
  if (editor && currentFile) {
    files[currentFile] = editor.getValue();
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      files,
      currentFile,
      updatedAt: new Date().toISOString()
    }));

    $("#saveStatus").textContent = "All changes saved";
    return true;
  } catch (error) {
    console.error("Save error:", error);
    showToast("Saqlash amalga oshmadi. Xotira to‘lgan bo‘lishi mumkin.");
    return false;
  }
}

/* ======================================
   TOAST
====================================== */

function showToast(message) {
  const element = $("#toast");

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 2500);
}

/* ======================================
   FILE SYSTEM
====================================== */

function getLanguage(filename) {
  const extension = filename.split(".").pop().toLowerCase();

  const languages = {
    html: "html",
    htm: "html",
    css: "css",
    js: "javascript",
    json: "json",
    txt: "plaintext",
    md: "markdown"
  };

  return languages[extension] || "plaintext";
}

function getFileIcon(filename) {
  const extension = filename.split(".").pop().toLowerCase();

  if (extension === "html" || extension === "htm") {
    return '<span class="file-icon html-icon">5</span>';
  }

  if (extension === "css") {
    return '<span class="file-icon css-icon">#</span>';
  }

  if (extension === "js") {
    return '<span class="file-icon js-icon">JS</span>';
  }

  return '<span class="file-icon">▤</span>';
}

function renderFileList() {
  const list = $("#fileList");

  list.innerHTML = "";

  Object.keys(files).forEach(filename => {
    const button = document.createElement("button");

    button.className = "file-item" +
      (filename === currentFile ? " active" : "");

    button.dataset.file = filename;

    const icon = document.createElement("span");
    icon.innerHTML = getFileIcon(filename);

    const label = document.createElement("span");
    label.textContent = filename;

    button.append(icon.firstElementChild, label);

    button.addEventListener("click", () => openFile(filename));

    list.appendChild(button);
  });
}

function renderTabs() {
  const tabs = $("#editorTabs");

  tabs.innerHTML = "";

  Object.keys(files).forEach(filename => {
    const button = document.createElement("button");

    button.className = "editor-tab" +
      (filename === currentFile ? " active" : "");

    button.dataset.file = filename;

    const icon = document.createElement("span");
    icon.innerHTML = getFileIcon(filename);

    const label = document.createElement("span");
    label.textContent = filename;

    const close = document.createElement("span");
    close.className = "tab-close";
    close.textContent = "×";
    close.title = "Close tab";

    button.append(icon.firstElementChild, label, close);

    button.addEventListener("click", event => {
      if (event.target === close) {
        closeFile(filename);
      } else {
        openFile(filename);
      }
    });

    tabs.appendChild(button);
  });
}

function updateNavigation() {
  renderFileList();
  renderTabs();

  $("#breadcrumb").innerHTML = "";

  const folder = document.createElement("span");
  folder.textContent = "MY-FIRST-PROJECT";

  const separator = document.createElement("span");
  separator.textContent = "›";

  const filename = document.createElement("span");
  filename.textContent = currentFile;

  $("#breadcrumb").append(folder, separator, filename);

  $("#languageStatus").textContent =
    getLanguage(currentFile).toUpperCase();

  $("#cursorPosition").textContent = "Ln 1, Col 1";
}

function openFile(filename) {
  if (!(filename in files)) return;

  if (editor && currentFile) {
    files[currentFile] = editor.getValue();
  }

  currentFile = filename;

  if (editor) {
    if (!models[filename]) {
      models[filename] = monaco.editor.createModel(
        files[filename],
        getLanguage(filename)
      );
    }

    editor.setModel(models[filename]);
  } else {
    $("#fallbackEditor").value = files[filename];
  }

  updateNavigation();
  updateStatus();
}

function closeFile(filename) {
  const names = Object.keys(files);

  if (names.length <= 1) {
    showToast("Kamida bitta fayl ochiq qolishi kerak.");
    return;
  }

  if (editor && filename === currentFile) {
    files[filename] = editor.getValue();
  }

  delete files[filename];

  if (models[filename]) {
    models[filename].dispose();
    delete models[filename];
  }

  if (currentFile === filename) {
    currentFile = names.find(name => name !== filename);
    openFile(currentFile);
  } else {
    updateNavigation();
  }

  saveProject();
  showToast("Fayl yopildi.");
}

function createFile(filename) {
  filename = filename.trim();

  if (!filename) {
    showToast("Fayl nomini kiriting.");
    return;
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    showToast("Fayl nomida faqat harf, raqam, nuqta, _ va - ishlating.");
    return;
  }

  if (filename.startsWith(".") || filename.endsWith(".")) {
    showToast("Fayl nomi noto‘g‘ri.");
    return;
  }

  if (filename in files) {
    showToast("Bunday fayl allaqachon mavjud.");
    return;
  }

  files[filename] = "";

  if (editor) {
    models[filename] = monaco.editor.createModel(
      "",
      getLanguage(filename)
    );
  }

  closeModal("newFileModal");
  $("#newFileName").value = "";

  openFile(filename);
  saveProject();

  showToast(filename + " yaratildi!");
}

/* ======================================
   MONACO EDITOR
====================================== */

function initializeMonaco() {
  if (!window.require || !window.require.config) {
    initializeFallback();
    return;
  }

  require.config({
    paths: {
      vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs"
    }
  });

  require(["vs/editor/editor.main"], function() {
    try {
      monaco.editor.defineTheme("buildly-dark", {
        base: "vs-dark",
        inherit: true,
        rules: [
          {token: "tag", foreground: "569CD6"},
          {token: "attribute.name", foreground: "9CDCFE"},
          {token: "attribute.value", foreground: "CE9178"},
          {token: "string", foreground: "CE9178"},
          {token: "keyword", foreground: "C586C0"},
          {token: "comment", foreground: "6A9955", fontStyle: "italic"}
        ],
        colors: {
          "editor.background": "#1E1E1E",
          "editor.foreground": "#D4D4D4",
          "editorLineNumber.foreground": "#858585",
          "editorLineNumber.activeForeground": "#FFFFFF",
          "editorCursor.foreground": "#AEAFAD",
          "editor.selectionBackground": "#264F78",
          "editor.lineHighlightBackground": "#252526",
          "editorWidget.background": "#252526"
        }
      });

      monaco.editor.defineTheme("buildly-light", {
        base: "vs",
        inherit: true,
        rules: [],
        colors: {
          "editor.background": "#FFFFFF",
          "editor.foreground": "#222222"
        }
      });

      Object.keys(files).forEach(filename => {
        models[filename] = monaco.editor.createModel(
          files[filename],
          getLanguage(filename)
        );
      });

      editor = monaco.editor.create($("#monacoEditor"), {
        model: models[currentFile],
        theme: document.body.classList.contains("light")
          ? "buildly-light"
          : "buildly-dark",
        fontSize: Number($("#fontSize").value),
        fontFamily: "Consolas, 'Courier New', monospace",
        automaticLayout: true,
        minimap: {enabled: true},
        scrollBeyondLastLine: false,
        wordWrap: "off",
        tabSize: 2,
        insertSpaces: true,
        formatOnPaste: true,
        formatOnType: true,
        renderWhitespace: "selection",
        smoothScrolling: true,
        cursorBlinking: "smooth",
        padding: {top: 12, bottom: 12},
        suggestOnTriggerCharacters: true,
        quickSuggestions: true
      });

      $("#monacoEditor").style.display = "block";
      $("#loadingEditor").style.display = "none";

      $("#fallbackEditor").style.display = "none";

      editor.onDidChangeModelContent(() => {
        handleCodeChange();
      });

      editor.onDidChangeCursorPosition(event => {
        $("#cursorPosition").textContent =
          `Ln ${event.position.lineNumber}, Col ${event.position.column}`;
      });

      editor.addCommand(
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
        () => saveProject()
      );

      editor.addCommand(
        monaco.KeyCode.F5,
        () => renderPreview()
      );

      updateNavigation();
      renderPreview();

      showToast("VS Code editor tayyor!");

    } catch (error) {
      console.error("Monaco error:", error);
      initializeFallback();
    }
  });
}

/* ======================================
   FALLBACK EDITOR
====================================== */

function initializeFallback() {
  $("#loadingEditor").style.display = "none";
  $("#monacoEditor").style.display = "none";

  const fallback = $("#fallbackEditor");

  fallback.style.display = "block";
  fallback.value = files[currentFile] || "";

  fallback.addEventListener("input", handleCodeChange);

  fallback.addEventListener("keydown", event => {
    if (event.key === "Tab") {
      event.preventDefault();

      const start = fallback.selectionStart;
      const end = fallback.selectionEnd;

      fallback.setRangeText("  ", start, end, "end");
    }

    if ((event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "s") {
      event.preventDefault();
      saveProject();
      showToast("Loyiha saqlandi!");
    }
  });

  updateNavigation();
  renderPreview();

  showToast("Internet mavjud emas. Oddiy editor ishga tushdi.");
}

/* ======================================
   CODE CHANGE
====================================== */

function handleCodeChange() {
  files[currentFile] = editor
    ? editor.getValue()
    : $("#fallbackEditor").value;

  $("#editorStatus").textContent = "● Modified";
  $("#saveStatus").textContent = "Unsaved changes";

  if (autoSave) {
    clearTimeout(window.autoSaveTimer);

    window.autoSaveTimer = setTimeout(() => {
      saveProject();
    }, 700);
  }

  if (livePreview) {
    clearTimeout(previewTimer);

    previewTimer = setTimeout(() => {
      renderPreview();
    }, 400);
  }
}

function updateStatus() {
  $("#editorStatus").textContent = "Ready";
  $("#saveStatus").textContent = "All changes saved";
}

/* ======================================
   LIVE PREVIEW
====================================== */

function renderPreview() {
  if (editor && currentFile) {
    files[currentFile] = editor.getValue();
  } else if (!editor) {
    files[currentFile] = $("#fallbackEditor").value;
  }

  const html = files["index.html"] || "";
  const css = files["style.css"] || "";
  const js = files["app.js"] || "";

  const styleTag = `
<style>
${css.replace(/<\/style/gi, "<\\/style")}
</style>`;

  const scriptTag = `
<script>
${js.replace(/<\/script/gi, "<\\/script")}
<\/script>`;

  let output = html;

  if (/<\/head>/i.test(output)) {
    output = output.replace(/<\/head>/i, styleTag + "\n</head>");
  } else {
    output = styleTag + output;
  }

  if (/<\/body>/i.test(output)) {
    output = output.replace(/<\/body>/i, scriptTag + "\n</body>");
  } else {
    output += scriptTag;
  }

  $("#previewFrame").srcdoc = output;

  $("#editorStatus").textContent = "✓ Preview updated";
}

/* ======================================
   EXPORT PROJECT
====================================== */

function downloadFile(filename, content) {
  const blob = new Blob([content], {
    type: "text/plain;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function exportProject() {
  if (editor) files[currentFile] = editor.getValue();
  else files[currentFile] = $("#fallbackEditor").value;

  saveProject();

  const html = files["index.html"] || "";
  const css = files["style.css"] || "";
  const js = files["app.js"] || "";

  let finalHTML = html;

  if (/<\/head>/i.test(finalHTML)) {
    finalHTML = finalHTML.replace(
      /<\/head>/i,
      '<link rel="stylesheet" href="style.css">\n</head>'
    );
  }

  if (/<\/body>/i.test(finalHTML)) {
    finalHTML = finalHTML.replace(
      /<\/body>/i,
      '<script src="app.js"></script>\n</body>'
    );
  }

  downloadFile("index.html", finalHTML);
  setTimeout(() => downloadFile("style.css", css), 300);
  setTimeout(() => downloadFile("app.js", js), 600);

  showToast("Loyiha fayllari eksport qilinmoqda!");
}

/* ======================================
   PREVIEW CONTROLS
====================================== */

$("#runBtn").addEventListener("click", () => {
  renderPreview();
  showToast("Sayt ishga tushirildi!");
});

$("#refreshBtn").addEventListener("click", () => {
  renderPreview();
  showToast("Preview yangilandi!");
});

$("#togglePreview").addEventListener("click", () => {
  previewVisible = !previewVisible;

  $("#previewPanel").classList.toggle(
    "hidden",
    !previewVisible
  );
});

$("#closePreviewBtn").addEventListener("click", () => {
  previewVisible = false;
  $("#previewPanel").classList.add("hidden");
});

$("#openPreviewBtn").addEventListener("click", () => {
  const frame = $("#previewFrame");

  const newWindow = window.open("about:blank", "_blank");

  if (!newWindow) {
    showToast("Brauzer yangi oynani ochishga ruxsat bermadi.");
    return;
  }

  newWindow.document.open();
  newWindow.document.write(frame.srcdoc);
  newWindow.document.close();
});

/* ======================================
   FILE ACTIONS
====================================== */

$("#newFileBtn").addEventListener("click", () => {
  openModal("newFileModal");
  $("#newFileName").focus();
});

$("#createFileBtn").addEventListener("click", () => {
  createFile($("#newFileName").value);
});

$("#newFileName").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    createFile(event.target.value);
  }
});

$("#saveBtn").addEventListener("click", () => {
  if (saveProject()) {
    showToast("Loyiha muvaffaqiyatli saqlandi!");
  }
});

$("#downloadBtn").addEventListener("click", exportProject);

$("#collapseSidebar").addEventListener("click", () => {
  $("#sidebar").classList.toggle("collapsed");
});

/* ======================================
   THEME
====================================== */

function changeTheme() {
  const light = document.body.classList.toggle("light");

  localStorage.setItem(
    "buildly_studio_theme",
    light ? "light" : "dark"
  );

  if (editor) {
    monaco.editor.setTheme(
      light ? "buildly-light" : "buildly-dark"
    );
  }

  $("#themeBtn").textContent = light ? "☾" : "☼";
}

$("#themeBtn").addEventListener("click", changeTheme);

if (localStorage.getItem("buildly_studio_theme") === "light") {
  document.body.classList.add("light");
  $("#themeBtn").textContent = "☾";
}

/* ======================================
   SETTINGS
====================================== */

$("#livePreviewToggle").addEventListener("change", event => {
  livePreview = event.target.checked;

  if (livePreview) renderPreview();

  showToast(
    livePreview
      ? "Live Preview yoqildi"
      : "Live Preview o‘chirildi"
  );
});

$("#autoSaveToggle").addEventListener("change", event => {
  autoSave = event.target.checked;

  showToast(
    autoSave
      ? "Avtomatik saqlash yoqildi"
      : "Avtomatik saqlash o‘chirildi"
  );
});

$("#fontSize").addEventListener("change", event => {
  if (editor) {
    editor.updateOptions({
      fontSize: Number(event.target.value)
    });
  }
});

/* ======================================
   MODALS
====================================== */

function openModal(id) {
  $("#" + id).classList.add("open");
}

function closeModal(id) {
  $("#" + id).classList.remove("open");
}

$$("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.dataset.close);
  });
});

$$(".modal-overlay").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.classList.remove("open");
    }
  });
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    $$(".modal-overlay.open").forEach(modal => {
      modal.classList.remove("open");
    });
  }
});

/* ======================================
   SEARCH
====================================== */

function openSearch() {
  openModal("searchModal");
  $("#searchInput").value = "";
  $("#searchResults").innerHTML = "";
  $("#searchInput").focus();
}

function searchFiles(query) {
  const results = $("#searchResults");

  results.innerHTML = "";

  const filtered = Object.keys(files).filter(filename =>
    filename.toLowerCase().includes(query.toLowerCase())
  );

  if (!filtered.length) {
    results.textContent = "Fayl topilmadi.";
    return;
  }

  filtered.forEach(filename => {
    const button = document.createElement("button");

    button.className = "search-result";
    button.textContent = "▤  " + filename;

    button.addEventListener("click", () => {
      openFile(filename);
      closeModal("searchModal");
    });

    results.appendChild(button);
  });
}

$("#searchInput").addEventListener("input", event => {
  searchFiles(event.target.value);
});

$("#searchActivity").addEventListener("click", openSearch);

/* ======================================
   ACTIVITY BAR
====================================== */

$("#runActivity").addEventListener("click", () => {
  renderPreview();
  showToast("Run completed!");
});

$("#settingsActivity").addEventListener("click", () => {
  openModal("settingsModal");
});

/* ======================================
   MENU ACTIONS
====================================== */

$("#fileMenu").addEventListener("click", () => {
  const choice = prompt(
    "File menyusi:\n1 - New File\n2 - Save\n3 - Export\n4 - Search"
  );

  if (choice === "1") openModal("newFileModal");
  if (choice === "2") saveProject();
  if (choice === "3") exportProject();
  if (choice === "4") openSearch();
});

$("#editMenu").addEventListener("click", () => {
  if (editor) {
    editor.focus();
    showToast("Editor tanlandi. Ctrl+Z va Ctrl+Y dan foydalaning.");
  } else {
    $("#fallbackEditor").focus();
  }
});

$("#viewMenu").addEventListener("click", () => {
  previewVisible = !previewVisible;
  $("#previewPanel").classList.toggle("hidden", !previewVisible);
});

$("#helpMenu").addEventListener("click", () => {
  alert(
    "BUILDLY STUDIO\n\n" +
    "HTML, CSS va JavaScript online editor.\n\n" +
    "Ctrl + S — Saqlash\n" +
    "F5 — Preview yangilash\n" +
    "File — Fayllar bilan ishlash"
  );
});

/* ======================================
   INITIALIZATION
====================================== */

loadProject();

currentFile = files["index.html"]
  ? "index.html"
  : Object.keys(files)[0];

if (!currentFile) {
  files = {...defaultFiles};
  currentFile = "index.html";
}

updateNavigation();

initializeMonaco();

window.addEventListener("beforeunload", () => {
  if (editor && currentFile) {
    files[currentFile] = editor.getValue();
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      files,
      currentFile,
      updatedAt: new Date().toISOString()
    }));
  } catch (error) {
    console.warn("Could not save before closing:", error);
  }
});
