<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiRequest;
use App\Core\ApiResponse;
use App\Core\ApiSupport as S;

final class ContentController
{
    private const ANNOUNCEMENT_SELECT = "SELECT a.id, a.author_id AS authorId, u.real_name AS authorName,
        a.title, a.body, a.created_at AS createdAt
        FROM announcements a JOIN users u ON u.id = a.author_id";

    public static function announcements(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(a.title LIKE ? OR a.body LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
        }
        S::paginate(S::all(self::ANNOUNCEMENT_SELECT . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY a.id DESC', $params));
    }

    public static function announcementShow(string $id): void
    {
        S::user();
        $row = S::one(self::ANNOUNCEMENT_SELECT . ' WHERE a.id = ?', [(int)$id]);
        if (!$row) S::notFound('公告不存在');
        ApiResponse::success($row);
    }

    public static function announcementStore(): void
    {
        $user = S::writeUser();
        $input = ApiRequest::json();
        if (empty($input['title']) || empty($input['body'])) {
            ApiResponse::error('VALIDATION_ERROR', '请填写标题和正文。', 422);
        }
        $id = S::insert('announcements', [
            'author_id' => (int)$user['id'],
            'title' => trim((string)$input['title']),
            'body' => (string)$input['body'],
            'created_at' => date('Y-m-d H:i:s')
        ]);
        S::log('发布公告', (string)$input['title']);
        self::announcementShow((string)$id);
    }

    public static function announcementUpdate(string $id): void
    {
        S::writeUser();
        $input = ApiRequest::json();
        $data = [];
        if (array_key_exists('title', $input)) $data['title'] = $input['title'];
        if (array_key_exists('body', $input)) $data['body'] = $input['body'];
        if (!$data) ApiResponse::error('VALIDATION_ERROR', '没有可更新的字段。', 422);
        S::update('announcements', $data, (int)$id);
        S::log('更新公告', (string)($input['title'] ?? $id));
        self::announcementShow($id);
    }

    public static function announcementDestroy(string $id): void
    {
        S::writeUser();
        S::delete('announcements', (int)$id);
        S::log('删除公告', (string)$id);
        ApiResponse::success(['deleted' => true]);
    }

    public static function notifications(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        if (S::query('unread', '') !== '') {
            $where[] = 'read_at IS NULL';
        }
        $rows = S::all(
            'SELECT id, user_id AS userId, body, read_at AS readAt, created_at AS createdAt
             FROM notifications WHERE ' . implode(' AND ', $where) . ' ORDER BY id DESC',
            $params
        );
        S::paginate($rows);
    }

    public static function notificationUpdate(string $id): void
    {
        S::writeUser();
        $input = ApiRequest::json();
        $readAt = $input['readAt'] ?? date('Y-m-d H:i:s');
        S::update('notifications', ['read_at' => $readAt], (int)$id);
        ApiResponse::success([
            'id' => (int)$id,
            'userId' => 0,
            'body' => '',
            'readAt' => $readAt,
            'createdAt' => date('Y-m-d H:i:s')
        ]);
    }
}
