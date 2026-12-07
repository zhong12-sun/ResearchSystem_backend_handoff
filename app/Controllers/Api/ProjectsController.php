<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiResponse;
use App\Core\ApiSupport as S;

final class ProjectsController
{
    private const SELECT = "SELECT p.id, p.code, p.name, p.owner_id AS ownerId, u.real_name AS ownerName,
        p.department_id AS departmentId, d.name AS departmentName, p.status,
        p.start_date AS startDate, p.end_date AS endDate, p.description, p.created_at AS createdAt
        FROM projects p
        JOIN users u ON u.id = p.owner_id
        JOIN departments d ON d.id = p.department_id";

    public static function index(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(p.code LIKE ? OR p.name LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
        }
        if (S::query('status', '') !== '') {
            $where[] = 'p.status = ?';
            $params[] = S::query('status');
        }
        if (S::intQuery('departmentId') > 0) {
            $where[] = 'p.department_id = ?';
            $params[] = S::intQuery('departmentId');
        }
        if (S::intQuery('ownerId') > 0) {
            $where[] = 'p.owner_id = ?';
            $params[] = S::intQuery('ownerId');
        }
        $sql = self::SELECT . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY p.id DESC';
        S::paginate(S::all($sql, $params));
    }

    public static function show(string $id): void
    {
        S::user();
        $row = S::one(self::SELECT . ' WHERE p.id = ?', [(int)$id]);
        if (!$row) S::notFound('项目不存在');
        ApiResponse::success($row);
    }

    public static function store(): void
    {
        $user = S::writeUser();
        $input = \App\Core\ApiRequest::json();
        $fields = [];
        foreach (['code', 'name', 'ownerId', 'departmentId'] as $key) {
            if (empty($input[$key])) $fields[$key] = '请填写' . $key;
        }
        if ($fields) ApiResponse::error('VALIDATION_ERROR', '项目信息不完整。', 422, $fields);
        $id = S::insert('projects', [
            'code' => trim((string)$input['code']),
            'name' => trim((string)$input['name']),
            'owner_id' => (int)$input['ownerId'],
            'department_id' => (int)$input['departmentId'],
            'status' => (string)($input['status'] ?? 'draft'),
            'start_date' => $input['startDate'] ?: null,
            'end_date' => $input['endDate'] ?: null,
            'description' => $input['description'] ?? null,
            'created_at' => date('Y-m-d H:i:s')
        ]);
        S::log('新建项目', (string)$input['name']);
        self::show((string)$id);
    }

    public static function update(string $id): void
    {
        S::writeUser();
        $input = \App\Core\ApiRequest::json();
        $data = [];
        $map = [
            'code' => 'code', 'name' => 'name', 'ownerId' => 'owner_id',
            'departmentId' => 'department_id', 'status' => 'status',
            'startDate' => 'start_date', 'endDate' => 'end_date', 'description' => 'description'
        ];
        foreach ($map as $api => $column) {
            if (array_key_exists($api, $input)) $data[$column] = $input[$api];
        }
        if (!$data) ApiResponse::error('VALIDATION_ERROR', '没有可更新的字段。', 422);
        S::update('projects', $data, (int)$id);
        S::log('更新项目', (string)($input['name'] ?? $id));
        self::show($id);
    }

    public static function destroy(string $id): void
    {
        S::writeUser();
        S::delete('projects', (int)$id);
        S::log('删除项目', (string)$id);
        ApiResponse::success(['deleted' => true]);
    }

    public static function members(string $id): void
    {
        S::user();
        ApiResponse::success(S::all(
            "SELECT pm.user_id AS id, pm.user_id AS userId, u.real_name AS userName, pm.member_role AS memberRole
             FROM project_members pm JOIN users u ON u.id = pm.user_id WHERE pm.project_id = ? ORDER BY pm.user_id",
            [(int)$id]
        ));
    }

    public static function progress(string $id): void
    {
        S::user();
        ApiResponse::success(S::all(
            "SELECT pp.id, pp.project_id AS projectId, pp.author_id AS authorId, u.real_name AS authorName,
             pp.content, pp.percent, pp.created_at AS createdAt
             FROM project_progress pp JOIN users u ON u.id = pp.author_id
             WHERE pp.project_id = ? ORDER BY pp.id",
            [(int)$id]
        ));
    }

    public static function milestones(string $id): void
    {
        S::user();
        ApiResponse::success(S::all(
            "SELECT id, project_id AS projectId, name, due_date AS dueDate, status
             FROM project_milestones WHERE project_id = ? ORDER BY id",
            [(int)$id]
        ));
    }

    public static function attachments(string $id): void
    {
        S::user();
        ApiResponse::success(S::all(
            "SELECT a.id, a.original_name AS fileName, u.real_name AS uploaderName, a.created_at AS uploadedAt
             FROM attachments a JOIN users u ON u.id = a.uploader_id
             WHERE a.project_id = ? ORDER BY a.id",
            [(int)$id]
        ));
    }
}
