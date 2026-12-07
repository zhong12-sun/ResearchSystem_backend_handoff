<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiResponse;
use App\Core\ApiSupport as S;

final class ResearchersController
{
    private const SELECT = "SELECT u.id, u.username, u.real_name AS realName, r.code AS role,
        u.department_id AS departmentId, d.name AS departmentName, u.active,
        COALESCE(rp.title, '—') AS title, COALESCE(rp.research_direction, '—') AS researchField
        FROM users u
        JOIN roles r ON r.id = u.role_id
        JOIN departments d ON d.id = u.department_id
        LEFT JOIN researcher_profiles rp ON rp.user_id = u.id";

    public static function index(): void
    {
        S::user();
        $where = ["r.code = 'researcher'"];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(u.username LIKE ? OR u.real_name LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
        }
        if (S::intQuery('departmentId') > 0) {
            $where[] = 'u.department_id = ?';
            $params[] = S::intQuery('departmentId');
        }
        S::paginate(S::all(self::SELECT . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY u.id', $params));
    }

    public static function show(string $id): void
    {
        S::user();
        $row = S::one(self::SELECT . ' WHERE u.id = ?', [(int)$id]);
        if (!$row) S::notFound('人员不存在');
        ApiResponse::success($row);
    }

    public static function destroy(string $id): void
    {
        S::writeUser();
        $stmt = \App\Core\Database::connect()->prepare('DELETE FROM researcher_profiles WHERE user_id = ?');
        $stmt->execute([(int)$id]);
        S::delete('users', (int)$id);
        S::log('删除人员', (string)$id);
        ApiResponse::success(['deleted' => true]);
    }
}
