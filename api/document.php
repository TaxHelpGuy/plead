<?php
declare(strict_types=1);

header('Content-Type: application/json');

$dataDir = dirname(__DIR__) . '/data';
if (!is_dir($dataDir)) {
    mkdir($dataDir, 0775, true);
}

$pdo = new PDO('sqlite:' . $dataDir . '/pleadings.sqlite');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec(
    'CREATE TABLE IF NOT EXISTS pleadings (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )'
);
try {
    $pdo->exec('ALTER TABLE pleadings ADD COLUMN deleted_at TEXT');
} catch (Throwable $ignored) {
}
$pdo->exec(
    'CREATE TABLE IF NOT EXISTS pleading_versions (
        version_id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL
    )'
);
$pdo->exec(
    'CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )'
);

function clean_id(string $id): string
{
    $id = trim($id);
    if ($id === '') {
        return 'default';
    }

    return preg_replace('/[^A-Za-z0-9_.-]/', '-', $id) ?: 'default';
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        if (isset($_GET['history'])) {
            $id = clean_id((string)($_GET['id'] ?? 'default'));
            $stmt = $pdo->prepare(
                'SELECT version_id, data, created_at
                 FROM pleading_versions
                 WHERE document_id = :id
                 ORDER BY version_id ASC'
            );
            $stmt->execute([':id' => $id]);
            $versions = array_map(static function (array $row): array {
                return [
                    'version_id' => (int)$row['version_id'],
                    'data' => json_decode((string)$row['data'], true),
                    'created_at' => $row['created_at'],
                ];
            }, $stmt->fetchAll(PDO::FETCH_ASSOC));

            echo json_encode(['id' => $id, 'versions' => $versions]);
            exit;
        }

        if (isset($_GET['templates'])) {
            $rows = $pdo->query('SELECT id, title, data, updated_at FROM templates ORDER BY updated_at DESC')->fetchAll(PDO::FETCH_ASSOC);
            $templates = array_map(static function (array $row): array {
                return [
                    'id' => $row['id'],
                    'title' => $row['title'],
                    'data' => json_decode((string)$row['data'], true),
                    'updated_at' => $row['updated_at'],
                ];
            }, $rows);

            echo json_encode(['templates' => $templates]);
            exit;
        }

        if (isset($_GET['list'])) {
            $deleted = isset($_GET['deleted']);
            $where = $deleted ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL';
            $rows = $pdo->query("SELECT id, data, updated_at, deleted_at FROM pleadings WHERE {$where} ORDER BY updated_at DESC")->fetchAll(PDO::FETCH_ASSOC);
            $documents = array_map(static function (array $row): array {
                $data = json_decode((string)$row['data'], true);
                return [
                    'id' => $row['id'],
                    'title' => is_array($data) ? (string)($data['documentTitle'] ?? $row['id']) : $row['id'],
                    'tags' => is_array($data) && isset($data['tags']) && is_array($data['tags']) ? $data['tags'] : [],
                    'updated_at' => $row['updated_at'],
                    'deleted_at' => $row['deleted_at'] ?? null,
                ];
            }, $rows);

            echo json_encode(['documents' => $documents]);
            exit;
        }

        $id = clean_id((string)($_GET['id'] ?? 'default'));
        $stmt = $pdo->prepare('SELECT id, data, updated_at, deleted_at FROM pleadings WHERE id = :id');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        echo json_encode([
            'id' => $id,
            'data' => $row ? json_decode((string)$row['data'], true) : null,
            'updated_at' => $row['updated_at'] ?? null,
            'deleted_at' => $row['deleted_at'] ?? null,
        ]);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode((string)file_get_contents('php://input'), true);
        if (is_array($input) && in_array(($input['type'] ?? ''), ['delete', 'restore'], true)) {
            $id = clean_id((string)($input['id'] ?? 'default'));
            $now = gmdate('c');

            if (($input['type'] ?? '') === 'delete') {
                $stmt = $pdo->prepare('UPDATE pleadings SET deleted_at = :now, updated_at = :now WHERE id = :id');
                $stmt->execute([':id' => $id, ':now' => $now]);

                echo json_encode(['ok' => true, 'id' => $id, 'deleted_at' => $now]);
                exit;
            }

            $stmt = $pdo->prepare('UPDATE pleadings SET deleted_at = NULL, updated_at = :now WHERE id = :id');
            $stmt->execute([':id' => $id, ':now' => $now]);

            echo json_encode(['ok' => true, 'id' => $id, 'updated_at' => $now]);
            exit;
        }

        if (!is_array($input) || !isset($input['data']) || !is_array($input['data'])) {
            http_response_code(422);
            echo json_encode(['error' => 'Invalid document payload']);
            exit;
        }

        if (($input['type'] ?? '') === 'template') {
            $id = clean_id((string)($input['id'] ?? ('template-' . time())));
            $title = trim((string)($input['title'] ?? 'Template'));
            $now = gmdate('c');
            $data = json_encode($input['data'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            $stmt = $pdo->prepare(
                'INSERT INTO templates (id, title, data, created_at, updated_at)
                 VALUES (:id, :title, :data, :now, :now)
                 ON CONFLICT(id) DO UPDATE SET title = excluded.title, data = excluded.data, updated_at = excluded.updated_at'
            );
            $stmt->execute([':id' => $id, ':title' => $title !== '' ? $title : 'Template', ':data' => $data, ':now' => $now]);

            echo json_encode(['ok' => true, 'id' => $id, 'updated_at' => $now]);
            exit;
        }

        $id = clean_id((string)($input['id'] ?? 'default'));
        $now = gmdate('c');
        $data = json_encode($input['data'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        $existing = $pdo->prepare('SELECT data FROM pleadings WHERE id = :id');
        $existing->execute([':id' => $id]);
        $existingData = $existing->fetchColumn();

        $stmt = $pdo->prepare(
            'INSERT INTO pleadings (id, data, created_at, updated_at, deleted_at)
             VALUES (:id, :data, :now, :now, NULL)
             ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, deleted_at = NULL'
        );
        $stmt->execute([':id' => $id, ':data' => $data, ':now' => $now]);

        if ($existingData !== $data) {
            $version = $pdo->prepare(
                'INSERT INTO pleading_versions (document_id, data, created_at)
                 VALUES (:id, :data, :now)'
            );
            $version->execute([':id' => $id, ':data' => $data, ':now' => $now]);
        }

        echo json_encode(['ok' => true, 'id' => $id, 'updated_at' => $now]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
} catch (Throwable $error) {
    http_response_code(500);
    echo json_encode(['error' => 'Server error']);
}
