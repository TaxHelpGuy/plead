<?php
$basePath = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');
?>
<!doctype html>
<html lang="en">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Case 1 - 25STCV26711 </title>
    <link rel="stylesheet" href="styles.css">
</head>

<body>
    <div class="app-shell">
        <header class="toolbar" aria-label="Document controls">
            <div class="document-heading">
                <button id="homeButton" class="home-button" type="button">Home</button>
                <h1 id="documentTitle" contenteditable="true" spellcheck="true" aria-label="Case and document title">
                </h1>
                <div class="tag-row" aria-label="Document tags">
                    <span id="tagList" class="tag-list"></span>
                    <button id="tagAddButton" class="tag-add-button" type="button" aria-label="Add tag">+</button>
                </div>
            </div>
            <div class="toolbar-actions">
                <span id="saveStatus" class="save-status">Loading</span>
                <button id="boldText" class="format-button" type="button" aria-label="Bold selected text"
                    aria-pressed="false">B</button>
                <button id="spacingToggle" class="format-button spacing-button" type="button"
                    aria-label="Toggle selected text between single and double spacing"
                    aria-pressed="false">Single</button>
                <div class="alignment-buttons" role="group" aria-label="Text justification">
                    <button class="format-button align-button" type="button" data-align="left"
                        aria-label="Align selected text left" aria-pressed="false">Left</button>
                    <button class="format-button align-button" type="button" data-align="center"
                        aria-label="Center selected text" aria-pressed="false">Center</button>
                    <button class="format-button align-button" type="button" data-align="right"
                        aria-label="Align selected text right" aria-pressed="false">Right</button>
                    <button class="format-button align-button" type="button" data-align="full"
                        aria-label="Fully justify selected text" aria-pressed="false">Full</button>
                </div>
                <button id="cleanHtml" class="format-button cleanup-button" type="button"
                    aria-label="Clean empty and extra editor HTML tags">Clean HTML</button>
                <button id="newDocument" type="button">New Document</button>
                <button id="newDoc" type="button">Add Page</button>
                <button id="printDoc" type="button">Print / PDF</button>
            </div>
        </header>

        <section id="homeView" class="home-view" hidden>
            <div class="home-header">
                <h2>Documents</h2>
                <button id="homeNewDocument" type="button">New Document</button>
            </div>
            <div id="homeDocumentList" class="home-document-list"></div>
            <section class="template-manager">
                <h2>Templates</h2>
                <div class="template-form">
                    <input id="templateName" type="text" placeholder="Template name" aria-label="Template name">
                    <button id="saveTemplate" type="button">Save Current As Template</button>
                </div>
                <div id="templateList" class="template-list"></div>
            </section>
        </section>

        <main id="editorWorkspace" class="workspace">
            <aside class="navigator" aria-label="Pages">
                <section class="navigator-section">
                    <h2>Pages</h2>
                    <div id="pageNavigator" class="page-navigator" aria-label="Pages"></div>
                </section>
                <section class="navigator-section time-machine">
                    <h2>Time Machine</h2>
                    <div class="time-machine-controls">
                        <button id="historyBack" type="button" aria-label="Previous version">&larr;</button>
                        <button id="historyForward" type="button" aria-label="Next version">&rarr;</button>
                    </div>
                    <small id="historyStatus">Current</small>
                </section>
            </aside>
            <section class="page-wrap" aria-label="Pleading paper print preview">
                <article id="pleadingPage" class="pleading-page" aria-label="Editable pleading paper">
                    <div class="line-numbers" aria-hidden="true">
                        <?php for ($line = 1; $line <= 28; $line++): ?>
                        <span><?= $line ?></span>
                        <?php endfor; ?>
                    </div>

                    <section class="paper-content">
                        <div id="captionTop" class="caption-top" data-layout-field="captionTopHeight">
                            <div class="attorney-block editable" contenteditable="true" data-field="attorneyBlock"
                                aria-label="Attorney or party information" spellcheck="true">
                            </div>
                            <div class="clerk-block" aria-label="Blank clerk area"></div>
                            <button id="captionResizeHandle" class="caption-resize-handle" type="button"
                                aria-label="Drag to resize attorney block"></button>
                        </div>

                        <div class="court-title editable" contenteditable="true" data-field="courtTitle"
                            aria-label="Court title" spellcheck="true">
                            SUPERIOR COURT OF THE STATE OF CALIFORNIA<br>
                            COUNTY OF LOS ANGELES
                        </div>

                        <div class="caption-grid">
                            <div class="case-title editable" contenteditable="true" data-field="caseTitle"
                                aria-label="Case title" spellcheck="true">
                                JANE DOE,<br><br>
                                Plaintiff,<br><br>
                                v.<br><br>
                                ACME CORPORATION, and DOES 1 through 50, inclusive,<br><br>
                                Defendants.
                            </div>
                            <div class="case-meta">
                                <div class="editable case-number" contenteditable="true" data-field="caseNumber"
                                    aria-label="Case number" spellcheck="true">Case No.:</div>
                                <div class="editable paper-title" contenteditable="true" data-field="paperTitle"
                                    aria-label="Document title" spellcheck="true">
                                    COMPLAINT FOR DAMAGES
                                </div>
                                <div class="editable assignment" contenteditable="true" data-field="assignment"
                                    aria-label="Judge and department" spellcheck="true">
                                    Judge:<br>
                                    Dept.:
                                </div>
                            </div>
                        </div>

                        <div id="bodyText" class="body-text editable" contenteditable="true" data-field="bodyText"
                            aria-label="Pleading body" spellcheck="true">
                            1. Plaintiff alleges as follows:
                        </div>
                    </section>

                    <section id="footerArea" class="footer-area" aria-label="Page footer controls">
                        <div class="footer-title-slot">
                            <input id="footerTitleCopy" class="footer-title-copy" type="text"
                                data-value-field="footerTitle" aria-label="Footer text">
                            <input id="customFooterText" class="footer-title-copy custom-footer-text" type="text"
                                data-value-field="customFooterText" aria-label="Different footer text">
                        </div>
                        <input id="pageNumber" class="footer-page-number" type="number" min="1"
                            data-value-field="pageNumber" aria-label="Page number" value="1">
                        <div class="footer-controls" aria-label="Footer print controls">
                            <button id="hideFooterPrint" class="footer-link" type="button">HIDE ON PRINT</button>
                            <button id="differentFooter" class="footer-link" type="button">DIFFERENT FOOTER</button>
                            <button id="resetPageNumber" class="footer-link" type="button">RESET PAGE NUMBER</button>
                            <button id="hidePageNumber" class="footer-link" type="button">HIDE PAGE NUMBER</button>
                        </div>
                    </section>
                </article>
            </section>
        </main>
    </div>

    <div id="autosaveOverlay" class="autosave-overlay" hidden aria-live="polite" aria-busy="true">
        <div class="autosave-panel">
            <span class="autosave-spinner" aria-hidden="true"></span>
            <span>Autosave in progress</span>
        </div>
    </div>

    <div id="templateModal" class="source-modal" hidden>
        <div class="source-panel template-panel" role="dialog" aria-modal="true" aria-labelledby="templateChooserTitle">
            <h2 id="templateChooserTitle">Choose Template</h2>
            <div id="templateChoices" class="template-choices"></div>
            <div class="source-actions">
                <button id="templateCancel" type="button">Cancel</button>
            </div>
        </div>
    </div>

    <div id="tagModal" class="source-modal" hidden>
        <div class="source-panel tag-panel" role="dialog" aria-modal="true" aria-labelledby="tagChooserTitle">
            <h2 id="tagChooserTitle">Tags</h2>
            <div id="tagChoices" class="tag-choices"></div>
            <div class="tag-add-inline">
                <input id="newTagName" type="text" placeholder="New tag" aria-label="New tag name">
                <button id="addTagInline" type="button">Add</button>
            </div>
            <div class="source-actions">
                <button id="tagCancel" type="button">Close</button>
            </div>
        </div>
    </div>

    <div id="sourceModal" class="source-modal" hidden>
        <div class="source-panel" role="dialog" aria-modal="true" aria-labelledby="sourceTitle">
            <h2 id="sourceTitle">Source</h2>
            <textarea id="sourceEditor" spellcheck="false"></textarea>
            <div class="source-actions">
                <button id="sourceCancel" type="button">Cancel</button>
                <button id="sourceApply" type="button">Apply</button>
            </div>
        </div>
    </div>

    <script>
    window.PLEADING_CONFIG = {
        apiBase: "<?= htmlspecialchars($basePath, ENT_QUOTES) ?>/api/document.php"
    };
    </script>
    <script src="app.js"></script>
</body>

</html>
