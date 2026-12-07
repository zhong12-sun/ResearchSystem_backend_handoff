<?php
declare(strict_types=1);
use App\Controllers\Api\AdminController;
use App\Controllers\Api\AchievementsController;
use App\Controllers\Api\ApprovalsController;
use App\Controllers\Api\AuthController;
use App\Controllers\Api\ContentController;
use App\Controllers\Api\DashboardController;
use App\Controllers\Api\FundsController;
use App\Controllers\Api\HealthController;
use App\Controllers\Api\ProfileController;
use App\Controllers\Api\ProjectsController;
use App\Controllers\Api\ResearchersController;
use App\Controllers\Api\TodosController;

$auth = new AuthController();
$dashboard = new DashboardController();
$health = new HealthController();

return [
    'GET /api/v1/health' => [$health, 'show'],
    'GET /api/v1/csrf' => [$auth, 'csrf'],
    'POST /api/v1/auth/login' => [$auth, 'login'],
    'POST /api/v1/auth/register' => [$auth, 'register'],
    'POST /api/v1/auth/forgot-password' => [$auth, 'forgotPassword'],
    'POST /api/v1/auth/reset-password' => [$auth, 'resetPassword'],
    'POST /api/v1/auth/logout' => [$auth, 'logout'],
    'GET /api/v1/me' => [$auth, 'me'],
    'GET /api/v1/dashboard' => [$dashboard, 'show'],

    // 科研项目
    'GET /api/v1/projects' => [ProjectsController::class, 'index'],
    'POST /api/v1/projects' => [ProjectsController::class, 'store'],
    'GET /api/v1/projects/{id}' => [ProjectsController::class, 'show'],
    'PATCH /api/v1/projects/{id}' => [ProjectsController::class, 'update'],
    'DELETE /api/v1/projects/{id}' => [ProjectsController::class, 'destroy'],
    'GET /api/v1/projects/{id}/members' => [ProjectsController::class, 'members'],
    'GET /api/v1/projects/{id}/progress' => [ProjectsController::class, 'progress'],
    'GET /api/v1/projects/{id}/milestones' => [ProjectsController::class, 'milestones'],
    'GET /api/v1/projects/{id}/attachments' => [ProjectsController::class, 'attachments'],

    // 科研人员
    'GET /api/v1/researchers' => [ResearchersController::class, 'index'],
    'GET /api/v1/researchers/{id}' => [ResearchersController::class, 'show'],
    'DELETE /api/v1/researchers/{id}' => [ResearchersController::class, 'destroy'],

    // 科研成果
    'GET /api/v1/achievements' => [AchievementsController::class, 'index'],
    'POST /api/v1/achievements' => [AchievementsController::class, 'store'],
    'GET /api/v1/achievements/{id}' => [AchievementsController::class, 'show'],
    'PATCH /api/v1/achievements/{id}' => [AchievementsController::class, 'update'],
    'DELETE /api/v1/achievements/{id}' => [AchievementsController::class, 'destroy'],
    'GET /api/v1/achievements/{id}/authors' => [AchievementsController::class, 'authors'],
    'GET /api/v1/achievements/{id}/attachments' => [AchievementsController::class, 'attachments'],

    // 经费
    'GET /api/v1/funds/summary' => [FundsController::class, 'summary'],
    'GET /api/v1/funds/budgets' => [FundsController::class, 'budgets'],
    'GET /api/v1/funds/allocations' => [FundsController::class, 'allocations'],
    'GET /api/v1/funds/expenses' => [FundsController::class, 'expenses'],
    'GET /api/v1/funds/expenses/{id}' => [FundsController::class, 'expenseShow'],

    // 审批
    'GET /api/v1/approvals' => [ApprovalsController::class, 'index'],
    'GET /api/v1/approvals/{id}' => [ApprovalsController::class, 'show'],
    'POST /api/v1/approvals/{id}/decision' => [ApprovalsController::class, 'decision'],

    // 通知公告与消息
    'GET /api/v1/announcements' => [ContentController::class, 'announcements'],
    'POST /api/v1/announcements' => [ContentController::class, 'announcementStore'],
    'GET /api/v1/announcements/{id}' => [ContentController::class, 'announcementShow'],
    'PATCH /api/v1/announcements/{id}' => [ContentController::class, 'announcementUpdate'],
    'DELETE /api/v1/announcements/{id}' => [ContentController::class, 'announcementDestroy'],
    'GET /api/v1/notifications' => [ContentController::class, 'notifications'],
    'PATCH /api/v1/notifications/{id}' => [ContentController::class, 'notificationUpdate'],

    // 日历待办
    'GET /api/v1/todos' => [TodosController::class, 'index'],
    'POST /api/v1/todos' => [TodosController::class, 'store'],
    'GET /api/v1/todos/{id}' => [TodosController::class, 'show'],
    'PATCH /api/v1/todos/{id}' => [TodosController::class, 'update'],
    'DELETE /api/v1/todos/{id}' => [TodosController::class, 'destroy'],
    'PATCH /api/v1/todos/{id}/toggle' => [TodosController::class, 'toggle'],

    // 后台管理
    'GET /api/v1/admin/users' => [AdminController::class, 'users'],
    'POST /api/v1/admin/users' => [AdminController::class, 'userStore'],
    'GET /api/v1/admin/users/{id}' => [AdminController::class, 'userShow'],
    'PATCH /api/v1/admin/users/{id}' => [AdminController::class, 'userUpdate'],
    'DELETE /api/v1/admin/users/{id}' => [AdminController::class, 'userDestroy'],
    'GET /api/v1/admin/departments' => [AdminController::class, 'departments'],
    'GET /api/v1/admin/departments/{id}' => [AdminController::class, 'departmentShow'],
    'GET /api/v1/admin/roles' => [AdminController::class, 'roles'],
    'GET /api/v1/admin/operation-logs' => [AdminController::class, 'logs'],

    // 个人资料
    'GET /api/v1/profile' => [ProfileController::class, 'show'],
    'PATCH /api/v1/profile' => [ProfileController::class, 'update']
];
