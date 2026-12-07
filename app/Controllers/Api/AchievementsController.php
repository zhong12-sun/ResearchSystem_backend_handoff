<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiResponse;
use App\Core\ApiSupport as S;

final class AchievementsController
{
    private const SELECT = "SELECT a.id, a.title, a.type, a.owner_id AS ownerId, u.real_name AS ownerName,
        a.department_id AS departmentId, d.name AS departmentName, a.status,
        a.publication_date AS publicationDate, a.description, a.publication_date AS createdAt
        FROM achievements a
        JOIN users u ON u.id = a.owner_id
        JOIN departments d ON d.id = a.department_id";

    public static function index(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = 'a.title LIKE ?';
            $params[] = $keyword;
        }
        if (S::query('type', '') !== '') {
            $where[] = 'a.type = ?';
            $params[] = S::query('type');
        }
        if (S::query('status', '') !== '') {
            $where[] = 'a.status = ?';
            $params[] = S::query('status');
        }
        S::paginate(S::all(self::SELECT . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY a.id DESC', $params));
    }

    public static function show(string $id): void
    {
        S::user();
        $row = S::one(self::SELECT . ' WHERE a.id = ?', [(int)$id]);
        if (!$row) S::notFound('成果不存在');
        ApiResponse::success($row);
    }

    public static function store(): void
    {
        S::writeUser();
        $input = \App\Core\ApiRequest::json();
        $fields = [];
        foreach (['title', 'type', 'ownerId', 'departmentId'] as $key) {
            if (empty($input[$key])) $fields[$key] = '请填写' . $key;
        }
        if ($fields) ApiResponse::error('VALIDATION_ERROR', '成果信息不完整。', 422, $fields);
        $id = S::insert('achievements', [
            'title' => trim((string)$input['title']),
            'type' => trim((string)$input['type']),
            'owner_id' => (int)$input['ownerId'],
            'department_id' => (int)$input['departmentId'],
            'status' => (string)($input['status'] ?? 'draft'),
            'publication_date' => $input['publicationDate'] ?: null,
            'description' => $input['description'] ?? null
        ]);
        S::log('登记成果', (string)$input['title']);
        self::show((string)$id);
    }

    public static function update(string $id): void
    {
        S::writeUser();
        $input = \App\Core\ApiRequest::json();
        $map = [
            'title' => 'title', 'type' => 'type', 'ownerId' => 'owner_id',
            'departmentId' => 'department_id', 'status' => 'status',
            'publicationDate' => 'publication_date', 'description' => 'description'
        ];
        $data = [];
        foreach ($map as $api => $column) {
            if (array_key_exists($api, $input)) $data[$column] = $input[$api];
        }
        if (!$data) ApiResponse::error('VALIDATION_ERROR', '没有可更新的字段。', 422);
        S::update('achievements', $data, (int)$id);
        S::log('更新成果', (string)($input['title'] ?? $id));
        self::show($id);
    }

    public static function destroy(string $id): void
    {
        S::writeUser();
        S::delete('achievements', (int)$id);
        S::log('删除成果', (string)$id);
        ApiResponse::success(['deleted' => true]);
    }

    public static function authors(string $id): void
    {
        S::user();
        ApiResponse::success(S::all(
            "SELECT aa.user_id AS id, aa.achievement_id AS achievementId, aa.user_id AS userId,
             u.real_name AS userName, aa.author_order AS authorOrder
             FROM achievement_authors aa JOIN users u ON u.id = aa.user_id
             WHERE aa.achievement_id = ? ORDER BY aa.author_order",
            [(int)$id]
        ));
    }

    public static function attachments(string $id): void
    {
        S::user();
        ApiResponse::success(S::all(
            "SELECT a.id, a.original_name AS fileName, u.real_name AS uploaderName, a.created_at AS uploadedAt
             FROM attachments a JOIN users u ON u.id = a.uploader_id
             WHERE a.achievement_id = ? ORDER BY a.id",
            [(int)$id]
        ));
    }
}
