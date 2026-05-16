# Pleading Paper Windows App

This folder contains the first-pass freemium Windows wrapper:

- **WinUI 3 / Windows App SDK** native shell
- **WebView2** to render the existing HTML/CSS/JS editor
- C# local JSON document storage replacing the PHP API for the desktop build
- Native **WebView2 `PrintToPdfAsync`** export so the generated PDF is the print source

## Rendering/PDF contract

The desktop app loads `PleadingPaper.Desktop/WebApp/index.html` through a WebView2 virtual host:

```text
https://pleadingpaper.local/index.html
```

The existing web API route is intercepted natively:

```text
/api/document.php
```

When the user clicks **Print / PDF**, the web editor builds its print pages and posts a `printPdf` message to the host. The WinUI host then uses WebView2 PDF settings:

- page size: 8.5 x 11 inches
- margins: 0
- headers/footers: off
- backgrounds: on
- scale: 1.0

That means the print CSS remains the source of truth.

## Syncing web assets

When `public/index.php`, `public/app.js`, or `public/styles.css` changes, run from the repo root:

```bash
python3 scripts/sync-desktop-webapp.py
```

This generates the static desktop `index.html` and copies JS/CSS into the desktop project.

## Build note

This Linux server cannot build WinUI because `dotnet`, Visual Studio, Windows App SDK, and WebView2 tooling are Windows-side prerequisites. Build this project on a Windows 10/11 development machine with Visual Studio and the WinUI/Windows App SDK workload installed.

Initial verification command on Windows:

```powershell
dotnet new list winui
dotnet build .\windows\PleadingPaper.Desktop\PleadingPaper.Desktop.csproj
```

For Store packaging, keep this as a packaged WinUI project and complete MSIX identity/assets in Visual Studio before submission.
