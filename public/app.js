(function () {
  const apiUrl = window.PLEADING_CONFIG.apiBase;
  const pageWrap = document.querySelector(".page-wrap");
  const pageNavigator = document.getElementById("pageNavigator");
  const historyBack = document.getElementById("historyBack");
  const historyForward = document.getElementById("historyForward");
  const historyStatus = document.getElementById("historyStatus");
  const editorWorkspace = document.getElementById("editorWorkspace");
  const homeView = document.getElementById("homeView");
  const homeButton = document.getElementById("homeButton");
  const homeDocumentList = document.getElementById("homeDocumentList");
  const homeNewDocument = document.getElementById("homeNewDocument");
  const templateName = document.getElementById("templateName");
  const saveTemplateButton = document.getElementById("saveTemplate");
  const templateList = document.getElementById("templateList");
  const templateModal = document.getElementById("templateModal");
  const templateChoices = document.getElementById("templateChoices");
  const templateCancel = document.getElementById("templateCancel");
  const tagList = document.getElementById("tagList");
  const tagAddButton = document.getElementById("tagAddButton");
  const tagModal = document.getElementById("tagModal");
  const tagChoices = document.getElementById("tagChoices");
  const tagCancel = document.getElementById("tagCancel");
  const newTagName = document.getElementById("newTagName");
  const addTagInline = document.getElementById("addTagInline");
  const documentTitle = document.getElementById("documentTitle");
  const saveStatus = document.getElementById("saveStatus");
  const printButton = document.getElementById("printDoc");
  const cleanHtmlButton = document.getElementById("cleanHtml");
  const autosaveOverlay = document.getElementById("autosaveOverlay");
  const newDocumentButton = document.getElementById("newDocument");
  const addPageButton = document.getElementById("newDoc");
  const boldButton = document.getElementById("boldText");
  const spacingButton = document.getElementById("spacingToggle");
  const sourceModal = document.getElementById("sourceModal");
  const sourceTitle = document.getElementById("sourceTitle");
  const sourceEditor = document.getElementById("sourceEditor");
  const sourceCancel = document.getElementById("sourceCancel");
  const sourceApply = document.getElementById("sourceApply");
  const alignmentButtons = Array.from(document.querySelectorAll("[data-align]"));
  const alignmentClasses = ["align-left", "align-center", "align-right", "align-full"];
  const firstPageTemplate = document.getElementById("pleadingPage").cloneNode(true);
  const footerTemplate = firstPageTemplate.querySelector(".footer-area").cloneNode(true);
  const sourceButtons = new Map();
  let activeSourceTarget = null;
  let activePageIndex = 0;
  let draggedPageIndex = null;
  const initialParams = new URLSearchParams(window.location.search);
  const hasInitialDocumentId = initialParams.has("id");
  let documentId = initialParams.get("id") || "default";
  let hasSelectedDocument = hasInitialDocumentId;
  let saveTimer = null;
  let lastPayload = "";
  let printPages = null;
  let documents = [];
  let deletedDocuments = [];
  let templates = [];
  let currentTags = [];
  let historyVersions = [];
  let historyIndex = -1;
  let viewingHistory = false;
  let saveInFlight = null;
  let autosaveOverlayTimer = null;
  let lastEditorRange = null;

  function setStatus(text) {
    saveStatus.textContent = text;
  }

  function setDocumentTitle(value) {
    const title = String(value || "").replace(/\s+/g, " ").trim() || "[Case One] 25STCV26711";
    documentTitle.textContent = title;
    document.title = title;
  }

  function normalizeTag(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function getExistingTags() {
    const tags = new Set(currentTags);
    documents.forEach((documentRecord) => {
      (documentRecord.tags || []).forEach((tag) => {
        const cleanTag = normalizeTag(tag);
        if (cleanTag) {
          tags.add(cleanTag);
        }
      });
    });
    return Array.from(tags).sort((a, b) => a.localeCompare(b));
  }

  function renderTags() {
    tagList.innerHTML = "";
    const tags = currentTags.length > 0 ? currentTags : ["Unassigned"];
    tags.forEach((tag) => {
      const chip = document.createElement("span");
      chip.className = `tag-chip${tag === "Unassigned" ? " unassigned" : ""}`;
      chip.textContent = tag;
      tagList.appendChild(chip);
    });
  }

  function setDocumentTags(tags) {
    currentTags = Array.from(new Set((tags || []).map(normalizeTag).filter(Boolean).filter((tag) => tag !== "Unassigned")));
    renderTags();
  }

  function getPages() {
    return Array.from(pageWrap.querySelectorAll(".pleading-page"));
  }

  function getPageIndex(page) {
    return getPages().indexOf(page);
  }

  function getLineHeightPixels() {
    const page = getPages()[0];
    return parseFloat(window.getComputedStyle(page).lineHeight);
  }

  function setUniqueIds(page, index) {
    page.querySelectorAll("[id]").forEach((element) => {
      const baseId = element.id.replace(/-\d+$/, "");
      const nextId = `${baseId}-${index + 1}`;

      page.querySelectorAll(`label[for="${element.id}"]`).forEach((label) => {
        label.setAttribute("for", nextId);
      });

      element.id = nextId;
    });
  }

  function assignFooterActions(page) {
    page.querySelectorAll(".footer-link").forEach((button) => {
      const id = button.id.replace(/-\d+$/, "");
      if (id === "hideFooterPrint") {
        button.dataset.footerAction = "hide-text";
      } else if (id === "differentFooter") {
        button.dataset.footerAction = "different-footer";
      } else if (id === "resetPageNumber") {
        button.dataset.footerAction = "reset-page-number";
      } else if (id === "hidePageNumber") {
        button.dataset.footerAction = "hide-page-number";
      }
    });
  }

  function createLineNumbers() {
    const lineNumbers = document.createElement("div");
    lineNumbers.className = "line-numbers";
    lineNumbers.setAttribute("aria-hidden", "true");

    for (let line = 1; line <= 28; line += 1) {
      const number = document.createElement("span");
      number.textContent = String(line);
      lineNumbers.appendChild(number);
    }

    return lineNumbers;
  }

  function cloneFooter() {
    const footer = footerTemplate.cloneNode(true);
    footer.classList.remove("footer-text-hidden", "page-number-hidden", "different-footer");
    footer.querySelectorAll("input").forEach((input) => {
      input.value = "";
    });
    return footer;
  }

  function createFirstPage(index) {
    const page = firstPageTemplate.cloneNode(true);
    page.dataset.pageKind = "caption";
    page.setAttribute("aria-label", "Editable pleading paper page 1");
    setUniqueIds(page, index);
    assignFooterActions(page);
    return page;
  }

  function createBodyPage(index) {
    const page = document.createElement("article");
    page.className = "pleading-page body-page";
    page.dataset.pageKind = "body";
    page.setAttribute("aria-label", `Editable pleading paper page ${index + 1}`);
    page.appendChild(createLineNumbers());

    const content = document.createElement("section");
    content.className = "paper-content continuation-content";

    const body = document.createElement("div");
    body.className = "body-text editable";
    body.contentEditable = "true";
    body.dataset.field = "bodyText";
    body.setAttribute("aria-label", "Pleading body");
    body.setAttribute("spellcheck", "true");
    content.appendChild(body);

    page.appendChild(content);
    page.appendChild(cloneFooter());
    setUniqueIds(page, index);
    assignFooterActions(page);
    return page;
  }

  function syncFooterTitleCopy(page) {
    const footerTitle = page.querySelector('[data-value-field="footerTitle"]');
    const footerTitleCopy = page.querySelector(".footer-title-copy:not(.custom-footer-text)");
    if (footerTitle && footerTitleCopy) {
      footerTitleCopy.value = footerTitle.value;
    }
  }

  function syncPaperTitleToFooter(page) {
    const paperTitle = page.querySelector('[data-field="paperTitle"]');
    const footerTitle = page.querySelector('[data-value-field="footerTitle"]');
    if (!paperTitle || !footerTitle) {
      return;
    }

    footerTitle.value = (paperTitle.textContent || "").replace(/\s+/g, " ").trim();
    syncFooterTitleCopy(page);
  }

  function cleanPage(page) {
    page.querySelectorAll("[data-field]").forEach(cleanFormatting);
  }

  function collectPageData(page) {
    cleanPage(page);

    const data = {
      kind: page.dataset.pageKind || "caption",
      fields: {},
      layout: {},
      values: {}
    };

    page.querySelectorAll("[data-field]").forEach((field) => {
      data.fields[field.dataset.field] = field.innerHTML;
    });

    page.querySelectorAll("[data-layout-field]").forEach((field) => {
      data.layout[field.dataset.layoutField] = field.style.height || "";
    });

    page.querySelectorAll("[data-value-field]").forEach((field) => {
      data.values[field.dataset.valueField] = field.value;
    });

    const footer = page.querySelector(".footer-area");
    data.footerTextHidden = footer?.classList.contains("footer-text-hidden") || false;
    data.pageNumberHidden = footer?.classList.contains("page-number-hidden") || false;
    data.differentFooter = footer?.classList.contains("different-footer") || false;

    return data;
  }

  function collectData() {
    return {
      documentTitle: documentTitle.textContent.trim() || "Untitled Document",
      tags: currentTags,
      pages: getPages().map(collectPageData)
    };
  }

  function applyDocumentData(data) {
    setDocumentTitle(data?.documentTitle);
    setDocumentTags(data?.tags);
    renderPages(Array.isArray(data?.pages) ? data.pages : legacyToPages(data || {}));
  }

  function getDefaultDocumentTitle() {
    return "New Document";
  }

  function getDefaultDocumentData() {
    const page = createFirstPage(0);
    return {
      documentTitle: getDefaultDocumentTitle(),
      tags: [],
      pages: [collectPageData(page)]
    };
  }

  function cloneData(data) {
    return JSON.parse(JSON.stringify(data));
  }

  function createDocumentId() {
    return `document-${Date.now()}`;
  }

  function legacyToPages(data) {
    return [{
      kind: "caption",
      fields: {
        attorneyBlock: data.attorneyBlock || "",
        courtTitle: data.courtTitle || "",
        caseTitle: data.caseTitle || "",
        caseNumber: data.caseNumber || "",
        paperTitle: data.paperTitle || "",
        assignment: data.assignment || "",
        bodyText: data.bodyText || ""
      },
      layout: {
        captionTopHeight: data.captionTopHeight || ""
      },
      values: {
        footerCase: data.footerCase || "",
        footerTitle: data.footerTitle || "",
        customFooterText: data.customFooterText || "",
        pageNumber: data.pageNumber || "1"
      },
      footerTextHidden: Boolean(data.footerTextHidden),
      pageNumberHidden: Boolean(data.pageNumberHidden),
      differentFooter: Boolean(data.differentFooter)
    }];
  }

  function applyPageData(page, data, index) {
    page.dataset.pageKind = data.kind || (index === 0 ? "caption" : "body");
    page.setAttribute("aria-label", `Editable pleading paper page ${index + 1}`);

    page.querySelectorAll("[data-field]").forEach((field) => {
      field.innerHTML = data.fields?.[field.dataset.field] || "";
      cleanFormatting(field);
    });

    page.querySelectorAll("[data-layout-field]").forEach((field) => {
      field.style.height = sanitizeCaptionHeight(data.layout?.[field.dataset.layoutField]);
    });

    page.querySelectorAll("[data-value-field]").forEach((field) => {
      field.value = data.values?.[field.dataset.valueField] || "";
    });

    const footer = page.querySelector(".footer-area");
    if (footer) {
      footer.classList.toggle("footer-text-hidden", Boolean(data.footerTextHidden));
      footer.classList.toggle("page-number-hidden", Boolean(data.pageNumberHidden));
      footer.classList.toggle("different-footer", Boolean(data.differentFooter));
    }

    syncFooterTitleCopy(page);
  }

  function renderPages(pageData) {
    pageWrap.querySelectorAll(".pleading-page, #printPages").forEach((page) => page.remove());

    pageData.forEach((data, index) => {
      const page = data.kind === "body" ? createBodyPage(index) : createFirstPage(index);
      pageWrap.appendChild(page);
      applyPageData(page, data, index);
    });

    if (getPages().length === 0) {
      const page = createFirstPage(0);
      pageWrap.appendChild(page);
    }

    renumberPages();
    renderPageNavigator();
    createSourceButtons();
  }

  function renumberPages() {
    getPages().forEach((page, index) => {
      setUniqueIds(page, index);
      page.setAttribute("aria-label", `Editable pleading paper page ${index + 1}`);
      const pageNumber = page.querySelector('[data-value-field="pageNumber"]');
      if (pageNumber && pageNumber.value === "") {
        pageNumber.value = String(index + 1);
      }
    });
  }

  async function loadDocument() {
    setStatus("Loading");
    const response = await fetch(`${apiUrl}?id=${encodeURIComponent(documentId)}`);
    if (!response.ok) {
      throw new Error("Unable to load document");
    }

    const payload = await response.json();
    if (payload.data?.pages) {
      applyDocumentData(payload.data);
    } else if (payload.data) {
      applyDocumentData(payload.data);
    } else {
      setDocumentTitle("[Case One] 25STCV26711");
      setDocumentTags([]);
      renderPages([collectPageData(createFirstPage(0))]);
    }

    lastPayload = JSON.stringify(collectData());
    viewingHistory = false;
    await loadHistory();
    setStatus("Saved");
    await loadDocumentList();
  }

  function showAutosaveOverlay() {
    if (!autosaveOverlay) {
      return;
    }
    autosaveOverlay.hidden = false;
  }

  function hideAutosaveOverlaySoon() {
    if (!autosaveOverlay) {
      return;
    }

    window.clearTimeout(autosaveOverlayTimer);
    autosaveOverlayTimer = window.setTimeout(() => {
      autosaveOverlay.hidden = true;
    }, 350);
  }

  async function saveDocument(options = {}) {
    if (saveInFlight) {
      return saveInFlight;
    }

    saveInFlight = (async () => {
      const showProgress = Boolean(options.showProgress);
      if (showProgress) {
        showAutosaveOverlay();
      }

      const data = collectData();
      const nextPayload = JSON.stringify(data);
      if (nextPayload === lastPayload) {
        setStatus("Saved");
        if (showProgress) {
          hideAutosaveOverlaySoon();
        }
        return;
      }

      setStatus("Autosave in progress");
      showAutosaveOverlay();
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: documentId, data })
      });

      if (!response.ok) {
        setStatus("Save error");
        hideAutosaveOverlaySoon();
        return;
      }

      lastPayload = nextPayload;
      setStatus("Saved");
      viewingHistory = false;
      hideAutosaveOverlaySoon();
      loadHistory();
      loadDocumentList();
    })().finally(() => {
      saveInFlight = null;
    });

    return saveInFlight;
  }

  async function loadHistory() {
    const response = await fetch(`${apiUrl}?history=1&id=${encodeURIComponent(documentId)}`);
    if (!response.ok) {
      historyVersions = [];
      historyIndex = -1;
      updateHistoryControls();
      return;
    }

    const payload = await response.json();
    historyVersions = Array.isArray(payload.versions) ? payload.versions : [];
    historyIndex = historyVersions.length - 1;
    updateHistoryControls();
  }

  function updateHistoryControls() {
    const total = historyVersions.length;
    historyBack.disabled = total === 0 || historyIndex <= 0;
    historyForward.disabled = total === 0 || historyIndex >= total - 1;
    historyStatus.textContent = viewingHistory && total > 0
      ? `${historyIndex + 1} / ${total}`
      : "Current";
  }

  function showHistoryVersion(nextIndex) {
    if (!historyVersions[nextIndex]) {
      return;
    }

    historyIndex = nextIndex;
    viewingHistory = historyIndex !== historyVersions.length - 1;
    applyDocumentData(historyVersions[historyIndex].data);
    lastPayload = JSON.stringify(collectData());
    setStatus(viewingHistory ? "History" : "Saved");
    updateHistoryControls();
    updateSourceButtonPositions();
  }

  function stepHistory(direction) {
    if (historyVersions.length === 0) {
      return;
    }

    showHistoryVersion(Math.max(0, Math.min(historyVersions.length - 1, historyIndex + direction)));
  }

  function scheduleSave() {
    setStatus("Editing");
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => saveDocument({ showProgress: true }), 350);
  }

  function autosaveNow() {
    window.clearTimeout(saveTimer);
    return saveDocument({ showProgress: true });
  }

  async function loadDocumentList() {
    const [activeResponse, deletedResponse] = await Promise.all([
      fetch(`${apiUrl}?list=1`),
      fetch(`${apiUrl}?list=1&deleted=1`)
    ]);
    if (!activeResponse.ok) {
      return;
    }

    const payload = await activeResponse.json();
    documents = Array.isArray(payload.documents) ? payload.documents : [];
    if (deletedResponse.ok) {
      const deletedPayload = await deletedResponse.json();
      deletedDocuments = Array.isArray(deletedPayload.documents) ? deletedPayload.documents : [];
    }

    if (hasSelectedDocument && !documents.some((document) => document.id === documentId)) {
      documents.unshift({
        id: documentId,
        title: documentTitle.textContent.trim() || documentId,
        updated_at: null
      });
    }

    renderDocumentNavigator();
  }

  function renderDocumentNavigator() {
    homeDocumentList.innerHTML = "";

    documents.forEach((documentRecord) => {
      homeDocumentList.appendChild(createDocumentCard(documentRecord, false));
    });

    if (deletedDocuments.length > 0) {
      const heading = document.createElement("h3");
      heading.className = "deleted-heading";
      heading.textContent = "Deleted";
      homeDocumentList.appendChild(heading);
      deletedDocuments.forEach((documentRecord) => {
        homeDocumentList.appendChild(createDocumentCard(documentRecord, true));
      });
    }
  }

  function createDocumentCard(documentRecord, isDeleted) {
    const card = document.createElement("article");
    card.className = `home-document-card${isDeleted ? " deleted" : ""}`;
    card.setAttribute("aria-current", String(hasSelectedDocument && documentRecord.id === documentId));
    const tags = (documentRecord.tags || []).length > 0 ? documentRecord.tags.join(", ") : "Unassigned";
    card.innerHTML = `<strong>${documentRecord.title || documentRecord.id}</strong><small>${tags}</small>`;

    const actions = document.createElement("div");
    actions.className = "home-card-actions";

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.textContent = isDeleted ? "Restore" : "Open";
    openButton.addEventListener("click", async () => {
      if (isDeleted) {
        await restoreDocument(documentRecord.id);
      }
      await openDocument(documentRecord.id);
    });
    actions.appendChild(openButton);

    if (!isDeleted) {
      const deleteButton = document.createElement("button");
      deleteButton.className = "delete-document";
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", async () => {
        await softDeleteDocument(documentRecord.id);
      });
      actions.appendChild(deleteButton);
    }

    card.appendChild(actions);
    return card;
  }

  async function openDocument(nextDocumentId) {
    if (nextDocumentId === documentId) {
      hasSelectedDocument = true;
      showEditor();
      return;
    }

    if (hasSelectedDocument) {
      await saveDocument();
    }
    documentId = nextDocumentId;
    hasSelectedDocument = true;
    const url = new URL(window.location.href);
    url.searchParams.set("id", documentId);
    window.history.replaceState({}, "", url);
    activePageIndex = 0;
    await loadDocument();
    showEditor();
  }

  async function softDeleteDocument(targetDocumentId) {
    await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "delete", id: targetDocumentId })
    });
    if (targetDocumentId === documentId) {
      hasSelectedDocument = false;
      showHome({ save: false });
    }
    await loadDocumentList();
  }

  async function restoreDocument(targetDocumentId) {
    await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "restore", id: targetDocumentId })
    });
    await loadDocumentList();
  }

  async function loadTemplates() {
    const response = await fetch(`${apiUrl}?templates=1`);
    if (!response.ok) {
      return;
    }

    const payload = await response.json();
    templates = Array.isArray(payload.templates) ? payload.templates : [];
    renderTemplateList();
  }

  function renderTemplateList() {
    templateList.innerHTML = "";

    if (templates.length === 0) {
      const empty = document.createElement("p");
      empty.className = "save-status";
      empty.textContent = "No saved templates yet.";
      templateList.appendChild(empty);
      return;
    }

    templates.forEach((template) => {
      const card = document.createElement("button");
      card.className = "template-card";
      card.type = "button";
      card.innerHTML = `<strong>${template.title}</strong><small>${template.id}</small>`;
      card.addEventListener("click", () => openTemplateChooser(template.id));
      templateList.appendChild(card);
    });
  }

  async function showHome(options = {}) {
    if (options.save !== false && hasSelectedDocument) {
      await saveDocument();
    }
    await loadDocumentList();
    await loadTemplates();
    editorWorkspace.hidden = true;
    homeView.hidden = false;
    document.body.classList.add("home-mode");
  }

  function showEditor() {
    homeView.hidden = true;
    editorWorkspace.hidden = false;
    document.body.classList.remove("home-mode");
    updateSourceButtonPositions();
  }

  async function createNewDocumentFromTemplate(templateData) {
    if (hasSelectedDocument) {
      await saveDocument();
    }
    documentId = createDocumentId();
    hasSelectedDocument = true;
    const url = new URL(window.location.href);
    url.searchParams.set("id", documentId);
    window.history.replaceState({}, "", url);

    const data = cloneData(templateData || getDefaultDocumentData());
    data.documentTitle = data.documentTitle || getDefaultDocumentTitle();
    data.tags = Array.isArray(data.tags) ? data.tags : [];
    setDocumentTitle(data.documentTitle);
    setDocumentTags(data.tags);
    renderPages(data.pages);
    activePageIndex = 0;
    lastPayload = "";
    await saveDocument();
    await loadDocumentList();
    showEditor();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function openTemplateChooser(preferredTemplateId = null) {
    await loadTemplates();
    templateChoices.innerHTML = "";

    const builtIn = document.createElement("button");
    builtIn.className = "template-choice";
    builtIn.type = "button";
    builtIn.innerHTML = "<strong>Built-in Default</strong><small>Blank first page with current default pleading fields</small>";
    builtIn.addEventListener("click", () => {
      templateModal.hidden = true;
      createNewDocumentFromTemplate(getDefaultDocumentData());
    });
    templateChoices.appendChild(builtIn);

    templates.forEach((template) => {
      const choice = document.createElement("button");
      choice.className = "template-choice";
      choice.type = "button";
      choice.innerHTML = `<strong>${template.title}</strong><small>${template.id}</small>`;
      choice.addEventListener("click", () => {
        templateModal.hidden = true;
        createNewDocumentFromTemplate(template.data);
      });
      templateChoices.appendChild(choice);
      if (preferredTemplateId && preferredTemplateId === template.id) {
        choice.focus();
      }
    });

    templateModal.hidden = false;
  }

  async function saveCurrentAsTemplate() {
    if (!hasSelectedDocument) {
      setStatus("Select a document first");
      return;
    }

    const title = templateName.value.trim() || documentTitle.textContent.trim() || "Template";
    const id = `template-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || Date.now()}`;
    const data = collectData();
    data.documentTitle = title;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "template", id, title, data })
    });

    if (response.ok) {
      templateName.value = "";
      await loadTemplates();
      setStatus("Template saved");
    } else {
      setStatus("Template error");
    }
  }

  function renderTagChoices() {
    tagChoices.innerHTML = "";
    const tags = getExistingTags();

    if (tags.length === 0) {
      const empty = document.createElement("p");
      empty.className = "save-status";
      empty.textContent = "No tags yet.";
      tagChoices.appendChild(empty);
      return;
    }

    tags.forEach((tag) => {
      const button = document.createElement("button");
      button.className = "tag-choice";
      button.type = "button";
      button.textContent = tag;
      button.setAttribute("aria-pressed", String(currentTags.includes(tag)));
      button.addEventListener("click", () => {
        if (currentTags.includes(tag)) {
          setDocumentTags(currentTags.filter((currentTag) => currentTag !== tag));
        } else {
          setDocumentTags([...currentTags, tag]);
        }
        renderTagChoices();
        scheduleSave();
      });
      tagChoices.appendChild(button);
    });
  }

  function openTagModal() {
    renderTagChoices();
    tagModal.hidden = false;
    newTagName.focus();
  }

  function closeTagModal() {
    tagModal.hidden = true;
    newTagName.value = "";
  }

  function addInlineTag() {
    const tag = normalizeTag(newTagName.value);
    if (!tag) {
      return;
    }

    setDocumentTags([...currentTags, tag]);
    newTagName.value = "";
    renderTagChoices();
    scheduleSave();
  }

  function handlePaste(event) {
    if (!event.target.closest("[contenteditable]")) {
      return;
    }

    event.preventDefault();
    const text = event.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
  }

  function getActiveEditable(target) {
    return target?.closest?.("[contenteditable]");
  }

  function insertBreakAtSelection(editable) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return false;
    }

    const range = selection.getRangeAt(0);
    if (!editable.contains(range.commonAncestorContainer)) {
      return false;
    }

    range.deleteContents();
    const br = document.createElement("br");
    range.insertNode(br);
    if (!br.nextSibling) {
      const trailingBreak = document.createElement("br");
      br.after(trailingBreak);
      range.setStartBefore(trailingBreak);
      range.setEndBefore(trailingBreak);
    } else {
      range.setStartAfter(br);
      range.setEndAfter(br);
    }
    selection.removeAllRanges();
    selection.addRange(range);
    editable.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

  function handleEditorBeforeInput(event) {
    if (event.inputType !== "insertParagraph" && event.inputType !== "insertLineBreak") {
      return;
    }

    const editable = getActiveEditable(event.target);
    if (!editable) {
      return;
    }

    event.preventDefault();
    insertBreakAtSelection(editable);
  }

  function handleEditorKeydown(event) {
    if (event.key !== "Enter" || event.isComposing) {
      return;
    }

    const editable = getActiveEditable(event.target);
    if (!editable) {
      return;
    }

    event.preventDefault();
    insertBreakAtSelection(editable);
  }

  function getSourceLabel(target) {
    return target.getAttribute("aria-label") || target.dataset.field || target.dataset.valueField || "Field";
  }

  function getSourceValue(target) {
    return target.dataset.field ? target.innerHTML : target.value;
  }

  function setSourceValue(target, value) {
    const page = target.closest(".pleading-page");
    if (target.dataset.field) {
      target.innerHTML = value;
      cleanFormatting(target);
      if (target.dataset.field === "paperTitle") {
        syncPaperTitleToFooter(page);
      }
    } else {
      target.value = value;
      if (target.dataset.valueField === "footerTitle") {
        syncFooterTitleCopy(page);
      }
    }

    target.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function updateSourceButtonPositions() {
    sourceButtons.forEach((button, target) => {
      const page = target.closest(".pleading-page");
      if (!page) {
        button.hidden = true;
        return;
      }

      const pageRect = page.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const isVisible = rect.width > 0 && rect.height > 0 && window.getComputedStyle(target).display !== "none";
      button.hidden = !isVisible;
      if (!isVisible) {
        return;
      }

      button.style.left = `${rect.right - pageRect.left - button.offsetWidth - 2}px`;
      button.style.top = `${rect.top - pageRect.top + 2}px`;
    });
  }

  function openSourceEditor(target) {
    activeSourceTarget = target;
    sourceTitle.textContent = `${getSourceLabel(target)} Source`;
    sourceEditor.value = getSourceValue(target);
    sourceModal.hidden = false;
    sourceEditor.focus();
  }

  function closeSourceEditor() {
    sourceModal.hidden = true;
    activeSourceTarget = null;
  }

  function createSourceButtons() {
    sourceButtons.forEach((button) => button.remove());
    sourceButtons.clear();

    getPages().forEach((page) => {
      const targets = Array.from(page.querySelectorAll("[data-field], [data-value-field]"))
        .filter((target) => !target.readOnly);

      targets.forEach((target) => {
        const button = document.createElement("button");
        button.className = "source-button";
        button.type = "button";
        button.textContent = "Source";
        button.setAttribute("aria-label", `Edit ${getSourceLabel(target)} source`);
        button.addEventListener("mousedown", (event) => event.preventDefault());
        button.addEventListener("click", () => openSourceEditor(target));
        page.appendChild(button);
        sourceButtons.set(target, button);
      });
    });

    updateSourceButtonPositions();
  }

  function sanitizeCaptionHeight(value) {
    const match = String(value || "").match(/^(\d+(?:\.\d+)?)px$/);
    if (!match) {
      return "";
    }

    const height = Number(match[1]);
    return height >= getLineHeightPixels() * 4 && height <= getLineHeightPixels() * 14
      ? `${height}px`
      : "";
  }

  function resizeCaptionTop(captionTop, startY, startHeight, currentY) {
    const lineHeight = getLineHeightPixels();
    const minHeight = lineHeight * 4;
    const maxHeight = lineHeight * 14;
    const rawHeight = startHeight + currentY - startY;
    const snappedHeight = Math.round(rawHeight / lineHeight) * lineHeight;
    const nextHeight = Math.min(maxHeight, Math.max(minHeight, snappedHeight));
    captionTop.style.height = `${nextHeight}px`;
  }

  function startCaptionResize(event) {
    const handle = event.target.closest(".caption-resize-handle");
    const captionTop = handle?.closest(".caption-top");
    if (!captionTop) {
      return;
    }

    event.preventDefault();
    const startY = event.clientY;
    const startHeight = captionTop.getBoundingClientRect().height;

    function handlePointerMove(moveEvent) {
      resizeCaptionTop(captionTop, startY, startHeight, moveEvent.clientY);
      updateSourceButtonPositions();
    }

    function handlePointerUp() {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      scheduleSave();
    }

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  }

  function getElementNode(node) {
    return node && node.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  }

  function getEditableForRange(range) {
    const commonElement = getElementNode(range.commonAncestorContainer);
    const editable = commonElement?.closest("[data-field]");
    if (!editable) {
      return null;
    }

    return editable.contains(range.startContainer) && editable.contains(range.endContainer)
      ? editable
      : null;
  }

  function getActiveRange() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const range = selection.getRangeAt(0);
    const editable = getEditableForRange(range);
    return editable ? { selection, range, editable } : null;
  }

  function rememberActiveEditorRange() {
    const activeRange = getActiveRange();
    if (!activeRange || activeRange.range.collapsed) {
      return;
    }

    lastEditorRange = {
      editable: activeRange.editable,
      range: activeRange.range.cloneRange()
    };
  }

  function getStoredActiveRange() {
    const activeRange = getActiveRange();
    if (activeRange && !activeRange.range.collapsed) {
      rememberActiveEditorRange();
      return activeRange;
    }

    if (!lastEditorRange || !document.contains(lastEditorRange.editable)) {
      return null;
    }

    const range = lastEditorRange.range.cloneRange();
    if (!lastEditorRange.editable.contains(range.commonAncestorContainer)) {
      return null;
    }

    const selection = window.getSelection();
    if (!selection) {
      return null;
    }

    selection.removeAllRanges();
    selection.addRange(range);
    return { selection, range, editable: lastEditorRange.editable };
  }

  function getTextOffset(editable, container, offset) {
    const range = document.createRange();
    range.selectNodeContents(editable);
    range.setEnd(container, offset);
    return range.toString().length;
  }

  function getNodeTextOffsets(editable, node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    return {
      start: getTextOffset(editable, range.startContainer, range.startOffset),
      end: getTextOffset(editable, range.endContainer, range.endOffset)
    };
  }

  function expandOffsetsByOneWord(text, start, end) {
    const before = text.slice(0, start).match(/\S+\s*$/);
    const after = text.slice(end).match(/^\s*\S+/);
    return {
      start: before ? start - before[0].length : start,
      end: after ? end + after[0].length : end
    };
  }

  function getNearbyBoldTags(editable, range) {
    const text = editable.textContent || "";
    const start = getTextOffset(editable, range.startContainer, range.startOffset);
    const end = getTextOffset(editable, range.endContainer, range.endOffset);
    const expanded = expandOffsetsByOneWord(text, start, end);

    return Array.from(editable.querySelectorAll("b, strong")).filter((tag) => {
      const tagOffsets = getNodeTextOffsets(editable, tag);
      return tagOffsets.start < expanded.end && tagOffsets.end > expanded.start;
    });
  }

  function getNearbySingleSpacedTags(editable, range) {
    const text = editable.textContent || "";
    const start = getTextOffset(editable, range.startContainer, range.startOffset);
    const end = getTextOffset(editable, range.endContainer, range.endOffset);
    const expanded = expandOffsetsByOneWord(text, start, end);

    return Array.from(editable.querySelectorAll(".single-spaced-lines")).filter((tag) => {
      const tagOffsets = getNodeTextOffsets(editable, tag);
      return tagOffsets.start < expanded.end && tagOffsets.end > expanded.start;
    });
  }

  function getNearbyAlignmentTags(editable, range) {
    const text = editable.textContent || "";
    const start = getTextOffset(editable, range.startContainer, range.startOffset);
    const end = getTextOffset(editable, range.endContainer, range.endOffset);
    const expanded = expandOffsetsByOneWord(text, start, end);

    return Array.from(editable.querySelectorAll(alignmentClasses.map((className) => `.${className}`).join(", ")))
      .filter((tag) => {
        const tagOffsets = getNodeTextOffsets(editable, tag);
        return tagOffsets.start < expanded.end && tagOffsets.end > expanded.start;
      });
  }

  function getAlignmentFromElement(element) {
    return alignmentClasses.reduce((alignment, className) => {
      return element.classList.contains(className) ? className.replace("align-", "") : alignment;
    }, null);
  }

  function unwrapElement(element) {
    const parent = element.parentNode;
    if (!parent) {
      return;
    }
    while (element.firstChild) {
      parent.insertBefore(element.firstChild, element);
    }
    parent.removeChild(element);
    parent.normalize();
  }

  function isMeaningfullyEmpty(element) {
    return !element.textContent.trim() && !element.querySelector("br, img, input, textarea");
  }

  function isFormattingDiv(element) {
    return element.matches(".single-spaced-lines, .align-left, .align-center, .align-right, .align-full");
  }

  function unwrapPlainSpan(element) {
    if (element.attributes.length === 0 || element.getAttribute("style") === "") {
      unwrapElement(element);
    }
  }

  function unwrapPlainDivAsLineBreak(element) {
    if (!element.parentNode || isFormattingDiv(element) || element.attributes.length > 0) {
      return;
    }

    const parent = element.parentNode;
    while (element.firstChild) {
      parent.insertBefore(element.firstChild, element);
    }
    parent.insertBefore(document.createTextNode("\n"), element);
    parent.removeChild(element);
    parent.normalize();
  }

  function cleanFormatting(root) {
    Array.from(root.querySelectorAll(".single-spaced-lines .single-spaced-lines")).forEach(unwrapElement);
    Array.from(root.querySelectorAll("span")).forEach(unwrapPlainSpan);
    Array.from(root.querySelectorAll("b:empty, strong:empty, span:empty")).forEach((element) => element.remove());
    Array.from(root.querySelectorAll(".single-spaced-lines, .align-left, .align-center, .align-right, .align-full")).forEach((element) => {
      if (isMeaningfullyEmpty(element)) {
        element.remove();
        return;
      }

      if (element.tagName !== "DIV") {
        const replacement = document.createElement("div");
        replacement.className = element.className;
        while (element.firstChild) {
          replacement.appendChild(element.firstChild);
        }
        element.replaceWith(replacement);
      }
    });
    Array.from(root.querySelectorAll("div")).forEach(unwrapPlainDivAsLineBreak);
    root.normalize();
  }

  function cleanFragmentFormatting(fragment) {
    Array.from(fragment.querySelectorAll(".single-spaced-lines")).forEach(unwrapElement);
    Array.from(fragment.querySelectorAll("span")).forEach(unwrapPlainSpan);
    return fragment;
  }

  function cleanAllEditorHtml() {
    getPages().forEach(cleanPage);
    renderPageNavigator();
    updateSourceButtonPositions();
    scheduleSave();
    setStatus("Cleaned HTML");
  }

  function setSelectionAround(node, selection) {
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function applyBold() {
    const activeRange = getStoredActiveRange();
    if (!activeRange) {
      return;
    }

    const { selection, range, editable } = activeRange;
    if (range.collapsed) {
      return;
    }

    const bold = document.createElement("b");
    bold.appendChild(range.extractContents());
    range.insertNode(bold);
    editable.normalize();
    setSelectionAround(bold, selection);
    boldButton.setAttribute("aria-pressed", "true");
    editable.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function applySpacingToggle() {
    const activeRange = getStoredActiveRange();
    if (!activeRange) {
      return;
    }

    const { selection, range, editable } = activeRange;
    if (range.collapsed) {
      return;
    }

    const spacing = document.createElement("div");
    spacing.className = "single-spaced-lines";
    spacing.appendChild(cleanFragmentFormatting(range.extractContents()));
    range.insertNode(spacing);
    cleanFormatting(editable);
    editable.normalize();
    setSelectionAround(spacing, selection);
    spacingButton.setAttribute("aria-pressed", "true");
    spacingButton.textContent = "Double";
    editable.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function applyAlignment(alignment) {
    const activeRange = getStoredActiveRange();
    if (!activeRange) {
      return;
    }

    const { selection, range, editable } = activeRange;
    if (range.collapsed) {
      return;
    }

    const className = `align-${alignment}`;
    const wrapper = document.createElement("div");
    wrapper.className = className;
    wrapper.appendChild(range.extractContents());
    range.insertNode(wrapper);
    cleanFormatting(editable);
    editable.normalize();
    setSelectionAround(wrapper, selection);
    editable.dispatchEvent(new Event("input", { bubbles: true }));
    updateAlignmentButtonState(alignment);
  }

  function updateBoldButtonState() {
    const activeRange = getActiveRange();
    const isPressed = activeRange
      ? getNearbyBoldTags(activeRange.editable, activeRange.range).length > 0
      : false;
    boldButton.setAttribute("aria-pressed", String(isPressed));
  }

  function updateSpacingButtonState() {
    const activeRange = getActiveRange();
    const isPressed = activeRange
      ? getNearbySingleSpacedTags(activeRange.editable, activeRange.range).length > 0
      : false;
    spacingButton.setAttribute("aria-pressed", String(isPressed));
    spacingButton.textContent = isPressed ? "Double" : "Single";
  }

  function updateAlignmentButtonState(forcedAlignment = null) {
    const activeRange = getActiveRange();
    const alignment = forcedAlignment || (
      activeRange
        ? getAlignmentFromElement(getNearbyAlignmentTags(activeRange.editable, activeRange.range)[0] || activeRange.editable)
        : null
    );

    alignmentButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.align === alignment));
    });
  }

  function updateFormatButtonStates() {
    updateBoldButtonState();
    updateSpacingButtonState();
    updateAlignmentButtonState();
  }

  function getPageSummary(page, index) {
    const title = page.dataset.pageKind === "body"
      ? page.querySelector('[data-field="bodyText"]')?.textContent
      : page.querySelector('[data-field="paperTitle"]')?.textContent;
    const fallback = page.dataset.pageKind === "body" ? "Body" : "Caption";
    return (title || fallback).replace(/\s+/g, " ").trim().slice(0, 34) || fallback;
  }

  function renderPageNavigator() {
    pageNavigator.innerHTML = "";

    getPages().forEach((page, index) => {
      const button = document.createElement("button");
      button.className = "page-thumb";
      button.type = "button";
      button.draggable = true;
      button.dataset.pageIndex = String(index);
      button.setAttribute("aria-current", String(index === activePageIndex));
      button.innerHTML = `<span>${index + 1}</span><small>${getPageSummary(page, index)}</small>`;

      button.addEventListener("click", () => {
        activePageIndex = index;
        page.scrollIntoView({ behavior: "smooth", block: "start" });
        renderPageNavigator();
      });

      button.addEventListener("dragstart", (event) => {
        draggedPageIndex = index;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(index));
      });

      button.addEventListener("dragover", (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      });

      button.addEventListener("drop", (event) => {
        event.preventDefault();
        const fromIndex = draggedPageIndex ?? Number(event.dataTransfer.getData("text/plain"));
        movePage(fromIndex, index);
      });

      pageNavigator.appendChild(button);
    });
  }

  function movePage(fromIndex, toIndex) {
    const pages = getPages();
    if (fromIndex === toIndex || !pages[fromIndex] || !pages[toIndex]) {
      return;
    }

    const movedPage = pages[fromIndex];
    if (fromIndex < toIndex) {
      pages[toIndex].after(movedPage);
    } else {
      pages[toIndex].before(movedPage);
    }

    activePageIndex = toIndex;
    draggedPageIndex = null;
    renumberPages();
    renderPageNavigator();
    createSourceButtons();
    scheduleSave();
  }

  function addBodyPage() {
    const page = createBodyPage(getPages().length);
    const pageNumber = page.querySelector('[data-value-field="pageNumber"]');
    if (pageNumber) {
      pageNumber.value = String(getPages().length + 1);
    }

    pageWrap.appendChild(page);
    activePageIndex = getPages().length - 1;
    renumberPages();
    renderPageNavigator();
    createSourceButtons();
    page.scrollIntoView({ behavior: "smooth", block: "start" });
    scheduleSave();
  }

  function handleFooterAction(button) {
    const page = button.closest(".pleading-page");
    const footer = page?.querySelector(".footer-area");
    if (!page || !footer) {
      return;
    }

    if (button.dataset.footerAction === "hide-text") {
      footer.classList.toggle("footer-text-hidden");
    } else if (button.dataset.footerAction === "different-footer") {
      footer.classList.toggle("different-footer");
    } else if (button.dataset.footerAction === "reset-page-number") {
      const pageNumber = footer.querySelector('[data-value-field="pageNumber"]');
      if (pageNumber) {
        pageNumber.value = "1";
      }
      footer.classList.remove("page-number-hidden");
    } else if (button.dataset.footerAction === "hide-page-number") {
      footer.classList.toggle("page-number-hidden");
    }

    scheduleSave();
    updateSourceButtonPositions();
  }

  function clonePageForPrint(page) {
    const clone = page.cloneNode(true);
    clone.classList.remove("pleading-page");
    clone.classList.add("print-page");
    clone.querySelectorAll(".source-button, .footer-controls").forEach((element) => element.remove());
    clone.querySelectorAll("[id]").forEach((element) => {
      element.id = "";
    });
    clone.querySelectorAll("[contenteditable]").forEach((element) => {
      element.removeAttribute("contenteditable");
    });
    clone.querySelectorAll("input").forEach((input) => {
      input.setAttribute("value", input.value);
      input.readOnly = true;
    });
    return clone;
  }

  function buildPrintPages() {
    if (printPages) {
      printPages.remove();
    }

    printPages = document.createElement("section");
    printPages.id = "printPages";
    printPages.setAttribute("aria-hidden", "true");
    getPages().forEach((page) => {
      printPages.appendChild(clonePageForPrint(page));
    });
    pageWrap.appendChild(printPages);
  }

  pageWrap.addEventListener("input", (event) => {
    const target = event.target.closest("[data-field], [data-value-field]");
    const page = target?.closest(".pleading-page");
    if (!target || !page) {
      return;
    }

    if (target.dataset.field === "paperTitle") {
      syncPaperTitleToFooter(page);
    }

    if (target.dataset.valueField === "footerTitle") {
      syncFooterTitleCopy(page);
    }

    activePageIndex = getPageIndex(page);
    viewingHistory = false;
    renderPageNavigator();
    updateSourceButtonPositions();
    scheduleSave();
  });

  documentTitle.addEventListener("input", () => {
    const cleanTitle = documentTitle.textContent.replace(/\s+/g, " ").trim();
    document.title = cleanTitle || "Pleading Paper";
    viewingHistory = false;
    scheduleSave();
  });

  homeButton.addEventListener("click", showHome);
  tagAddButton.addEventListener("click", openTagModal);
  tagCancel.addEventListener("click", closeTagModal);
  addTagInline.addEventListener("click", addInlineTag);
  newTagName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addInlineTag();
    }
  });
  tagModal.addEventListener("click", (event) => {
    if (event.target === tagModal) {
      closeTagModal();
    }
  });

  documentTitle.addEventListener("beforeinput", handleEditorBeforeInput);
  documentTitle.addEventListener("keydown", handleEditorKeydown);
  documentTitle.addEventListener("paste", (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain").replace(/\s+/g, " ").trim();
    document.execCommand("insertText", false, text);
  });

  pageWrap.addEventListener("beforeinput", handleEditorBeforeInput);
  pageWrap.addEventListener("keydown", handleEditorKeydown);
  pageWrap.addEventListener("paste", handlePaste);
  pageWrap.addEventListener("pointerdown", startCaptionResize);
  pageWrap.addEventListener("click", (event) => {
    const footerButton = event.target.closest(".footer-link");
      if (footerButton) {
      handleFooterAction(footerButton);
    }
  });

  boldButton.addEventListener("mousedown", (event) => event.preventDefault());
  spacingButton.addEventListener("mousedown", (event) => event.preventDefault());
  cleanHtmlButton?.addEventListener("mousedown", (event) => event.preventDefault());
  alignmentButtons.forEach((button) => {
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => applyAlignment(button.dataset.align));
  });

  boldButton.addEventListener("click", applyBold);
  spacingButton.addEventListener("click", applySpacingToggle);
  cleanHtmlButton?.addEventListener("click", cleanAllEditorHtml);
  document.addEventListener("selectionchange", () => {
    rememberActiveEditorRange();
    updateFormatButtonStates();
  });
  window.addEventListener("resize", updateSourceButtonPositions);
  window.addEventListener("scroll", updateSourceButtonPositions, true);

  sourceCancel.addEventListener("click", closeSourceEditor);
  sourceApply.addEventListener("click", () => {
    if (activeSourceTarget) {
      setSourceValue(activeSourceTarget, sourceEditor.value);
      scheduleSave();
      updateSourceButtonPositions();
      renderPageNavigator();
    }
    closeSourceEditor();
  });

  sourceModal.addEventListener("click", (event) => {
    if (event.target === sourceModal) {
      closeSourceEditor();
    }
  });

  printButton.addEventListener("click", async () => {
    await saveDocument();
    buildPrintPages();
    if (window.chrome?.webview) {
      window.chrome.webview.postMessage({
        type: "printPdf",
        title: documentTitle.textContent.trim() || "pleading-paper"
      });
      return;
    }
    window.print();
  });

  window.addEventListener("beforeprint", buildPrintPages);
  pageWrap.addEventListener("focusout", (event) => {
    if (event.target.closest("[data-field], [data-value-field]")) {
      autosaveNow();
    }
  });
  documentTitle.addEventListener("blur", autosaveNow);
  window.setInterval(autosaveNow, 180000);
  historyBack.addEventListener("click", () => stepHistory(-1));
  historyForward.addEventListener("click", () => stepHistory(1));
  newDocumentButton.addEventListener("click", () => openTemplateChooser());
  homeNewDocument.addEventListener("click", () => openTemplateChooser());
  saveTemplateButton.addEventListener("click", saveCurrentAsTemplate);
  templateCancel.addEventListener("click", () => {
    templateModal.hidden = true;
  });
  templateModal.addEventListener("click", (event) => {
    if (event.target === templateModal) {
      templateModal.hidden = true;
    }
  });
  addPageButton.addEventListener("click", addBodyPage);

  loadDocument()
    .then(() => {
      updateSourceButtonPositions();
      if (!hasInitialDocumentId) {
        showHome();
      }
    })
    .catch(() => setStatus("Load error"));
})();
