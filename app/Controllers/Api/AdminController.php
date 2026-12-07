<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiRequest;
use App\Core\ApiResponse;
use App\Core\ApiSupport as S;
use PDOException;

final class AdminController
{
    private const USER_SELECT = "SELECT u.id, u.username, u.real_name AS realName, r.code AS role,
        u.department_id AS departmentId, d.name AS departmentName, u.active,
        COALESCE(rp.title, '—') AS title, COALESCE(rp.research_direction, '—') AS researchField
        FROM users u
        JOIN roles r ON r.id = u.role_id
        JOIN departments d ON d.id = u.department_id
        LEFT JOIN researcher_profiles rp ON rp.user_id = u.id";

    private static function departmentCode(int $id, string $name): string
    {
        $map = [1 => 'CS', 2 => 'MSE', 3 => 'EM'];
        return $map[$id] ?? strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $name), 0, 3)) ?: 'DEP';
    }

    public static function users(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(u.username LIKE ? OR u.real_name LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
        }
        if (S::query('role', '') !== '') {
            $where[] = 'r.code = ?';
            $params[] = S::query('role');
        }
        S::paginate(S::all(self::USER_SELECT . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY u.id', $params));
    }

    public static function userShow(string $id): void
    {
        S::user();
        $row = S::one(self::USER_SELECT . ' WHERE u.id = ?', [(int)$id]);
        if (!$row) S::notFound('用户不存在');
        ApiResponse::success($row);
    }

    public static function userStore(): void
    {
        S::writeUser();
        $input = ApiRequest::json();
        foreach (['username', 'realName', 'role'] as $key) {
            if (empty($input[$key])) ApiResponse::error('VALIDATION_ERROR', '请填写' . $key, 422);
        }
        $db = \App\Core\Database::connect();
        $stmt = $db->prepare('SELECT id FROM roles WHERE code = ?');
        $stmt->execute([(string)$input['role']]);
        $roleId = (int)$stmt->fetchColumn();
        $stmt = null;
        $db = null;
        if (!$roleId) ApiResponse::error('VALIDATION_ERROR', '角色不存在。', 422);
        $departmentId = (int)($input['departmentId'] ?? 1);
        $id = S::insert('users', [
            'username' => trim((string)$input['username']),
            'password' => password_hash('Research@2026Demo', PASSWORD_DEFAULT),
            'real_name' => trim((string)$input['realName']),
            'role_id' => $roleId,
            'department_id' => $departmentId,
            'active' => 1
        ]);
        S::insert('researcher_profiles', ['user_id' => $id, 'title' => '—', 'research_direction' => '—']);
        S::log('新增用户', (string)$input['username']);
        self::userShow((string)$id);
    }

    public static function userUpdate(string $id): void
    {
        S::writeUser();
        $input = ApiRequest::json();
        $data = [];
        if (array_key_exists('username', $input)) $data['username'] = $input['username'];
        if (array_key_exists('realName', $input)) $data['real_name'] = $input['realName'];
        if (array_key_exists('departmentId', $input)) $data['department_id'] = (int)$input['departmentId'];
        if (array_key_exists('active', $input)) $data['active'] = !empty($input['active']) ? 1 : 0;
        if (array_key_exists('role', $input)) {
            $stmt = \App\Core\Database::connect()->prepare('SELECT id FROM roles WHERE code = ?');
            $stmt->execute([(string)$input['role']]);
            $roleId = (int)$stmt->fetchColumn();
            $stmt = null;
            if ($roleId) $data['role_id'] = $roleId;
        }
        if (!$data) ApiResponse::error('VALIDATION_ERROR', '没有可更新的字段。', 422);
        S::update('users', $data, (int)$id);
        S::log('更新用户', (string)$id);
        self::userShow($id);
    }

    public static function userDestroy(string $id): void
    {
        S::writeUser();
        try {
            $stmt = \App\Core\Database::connect()->prepare('DELETE FROM researcher_profiles WHERE user_id = ?');
            $stmt->execute([(int)$id]);
            S::delete('users', (int)$id);
        } catch (PDOException $e) {
            ApiResponse::error('DELETE_BLOCKED', '该用户已被业务数据引用，无法删除。', 409);
        }
        S::log('删除用户', (string)$id);
        ApiResponse::success(['deleted' => true]);
    }

    public static function departments(): void
    {
        S::user();
        $rows = S::all('SELECT id, name FROM departments ORDER BY id');
        foreach ($rows as &$row) {
            $row['code'] = self::departmentCode((int)$row['id'], (string)$row['name']);
        }
        unset($row);
        S::paginate($rows);
    }

    public static function departmentShow(string $id): void
    {
        S::user();
        $row = S::one('SELECT id, name FROM departments WHERE id = ?', [(int)$id]);
        if (!$row) S::notFound('院系不存在');
        $row['code'] = self::departmentCode((int)$row['id'], (string)$row['name']);
        ApiResponse::success($row);
    }

    public static function roles(): void
    {
        S::user();
        S::paginate(S::all(
            "SELECT r.id, r.code, r.name, COALESCE(GROUP_CONCAT(p.code), '') AS permissions
             FROM roles r
             LEFT JOIN role_permissions rp ON rp.role_id = r.id
             LEFT JOIN permissions p ON p.id = rp.permission_id
             GROUP BY r.id, r.code, r.name ORDER BY r.id"
        ));
    }

    public static function logs(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(u.username LIKE ? OR l.action LIKE ? OR l.detail LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
            $params[] = $keyword;
        }
        S::paginate(S::all(
            "SELECT l.id, COALESCE(u.username, 'system') AS username, l.action, l.detail AS target,
             l.created_at AS createdAt
             FROM operation_logs l LEFT JOIN users u ON u.id = l.user_id
             WHERE " . implode(' AND ', $where) . ' ORDER BY l.id DESC',
            $params
        ));
    }
}
