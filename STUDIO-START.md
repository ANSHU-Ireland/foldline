# Foldline Studio | January 2027

## Preview on Windows

Extract the complete ZIP into a new folder. Install Node 24 with npm. Double-click START-FOLDLINE.cmd in the same folder as package.json. The script runs a clean dependency install on first use, builds, and binds only to this computer. Once it says Foldline is listening, open http://127.0.0.1:3000 and keep the window open. The first run can take several minutes and needs access to npm. Stop with Ctrl+C.

Admin is at /admin. A fresh local install writes its password to data/admin-password.txt unless configured otherwise. Keep this file private. Use test records for preview. The initial local database is empty of previous client work.

## What to read first

- Foldline-Conversion-Guide.pdf contains the decision study. CONVERSION.md is the editable copy.
- Foldline-Fieldwork.xlsx contains the page review, recruitment plan, weekly figures and pricing assumptions. Example costs are editable.
- evidence/decisions contains desktop and mobile examples. evidence/public.json is this release’s browser test report. Legacy release reports and guides in the archive have earlier dates and describe earlier builds.
- The other Blender scenes and their generators are under visuals. Generate the new tray on Linux with Blender 4.3 and DejaVu Sans installed using the project root and the following command.

```sh
blender -b -t 5 -P visuals/workshop.py -- 1100 15 dispatch
```

Open visuals/dispatch.blend for direct edits. The document lettering has been converted to mesh geometry. Use the script for text changes. A rerender replaces the scene and public/art/dispatch.webp, so keep a copy of manual work. Rebuild the website afterwards.

## Upgrade carefully

The ZIP is a fresh source release. It includes no live customer database, credentials, login links or installed dependencies. Keep it private. Do not copy it over a working customer installation. Back up existing data using OPERATIONS.md and test a restore privately. Saved admin values can override new copy or employer defaults. Review all four workplace fields, business identity, project lead, prices and contact details before publishing. Use the reviewed deployment procedure, not the Windows local launcher, on production infrastructure.

## Recheck

Run npm ci, then npm test from the project directory on Node 24. With Python Playwright and Chromium available run python tests/public.py and python tests/decisions.py. Both use temporary local databases. See SECURITY.md for earlier evidence and SEARCH.md for indexing controls. No ads or analytics services have been installed. Live calls, validation with Irish buyers, payment terms and ongoing operations still need an owner.
