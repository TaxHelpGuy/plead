# California Pleading Paper

Self-contained PHP and SQLite pleading-paper editor.

## Run

```bash
php -S 127.0.0.1:8080 -t public
```

Open `http://127.0.0.1:8080`.

The editor autosaves each document into `data/pleadings.sqlite`. Use the `id`
query parameter to open a named document, for example `/?id=smith-v-jones`.

## Print

Use the `Print / PDF` button. The print stylesheet uses a letter-size page,
zero browser margins, 28 numbered pleading lines, and a first-page caption based
on California Rule of Court 2.111.
