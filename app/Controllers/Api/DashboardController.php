<?php
declare(strict_types=1);
namespace App\Controllers\Api;
use App\Core\ApiResponse;
use App\Core\Auth;
use App\Core\Database;

final class DashboardController
{
    public function show(): void
    {
        $user = Auth::user();
        if (!$user) {
            ApiResponse::error('UNAUTHENTICATED', '请先登录。', 401);
        }
        if (!Auth::can($user, 'dashboard.view')) {
            ApiResponse::error('FORBIDDEN', '当前账号无权查看工作台数据。', 403);
        }
        $db = Database::connect();
        $scope = '';
        $params = [];
        if ($user['role'] === 'secretary') {
            $scope = ' WHERE department_id = ?';
            $params = [(int)$user['department_id']];
        } elseif ($user['role'] === 'researcher') {
            $scope = ' WHERE owner_id = ?';
            $params = [(int)$user['id']];
        }
        $counts = [];
        foreach (['projects' => 'projects', 'achievements' => 'achievements'] as $key => $table) {
            $stmt = $db->prepare('SELECT COUNT(*) FROM ' . $table . $scope);
            $stmt->execute($params);
            $counts[$key] = (int)$stmt->fetchColumn();
        }
        ApiResponse::success(['counts' => $counts, 'scope' => $user['role']]);
    }
}
