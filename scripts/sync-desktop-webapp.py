#!/usr/bin/env python3
"""Sync the existing web editor into the WinUI/WebView2 desktop WebApp folder."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
public = root / "public"
webapp = root / "windows" / "PleadingPaper.Desktop" / "WebApp"
webapp.mkdir(parents=True, exist_ok=True)

index = (public / "index.php").read_text()
index = index.replace("<?php\n$basePath = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');\n?>\n", "", 1)
loop = """<?php for ($line = 1; $line <= 28; $line++): ?>
                        <span><?= $line ?></span>
                        <?php endfor; ?>"""
nums = "\n".join(f"                        <span>{i}</span>" for i in range(1, 29))
index = index.replace(loop, nums)
index = index.replace(
    'apiBase: "<?= htmlspecialchars($basePath, ENT_QUOTES) ?>/api/document.php"',
    'apiBase: "/api/document.php"',
)
(webapp / "index.html").write_text(index)

for name in ("app.js", "styles.css"):
    (webapp / name).write_text((public / name).read_text())

print(f"Synced {webapp}")
