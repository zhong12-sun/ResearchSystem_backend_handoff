<?php
declare(strict_types=1);
namespace App\Controllers\Api;
use App\Core\ApiRequest;
use App\Core\ApiResponse;
use App\Core\Auth;
use App\Core\Database;

final class AuthController
{
    public function csrf(): void
    {
        $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
        ApiResponse::success(['csrfToken' => $_SESSION['csrf']]);
    }

    public function login(): void
    {
        ApiRequest::requireCsrf();
        $input = ApiRequest::json();
        $username = trim((string)($input['username'] ?? ''));
        $password = (string)($input['password'] ?? '');
        if ($username === '' || $password === '') {
            $fields = [];
            if ($username === '') $fields['username'] = '账号不能为空';
            if ($password === '') $fields['password'] = '密码不能为空';
            ApiResponse::error('VALIDATION_ERROR', '请输入账号和密码。', 422, $fields);
        }
        $stmt = Database::connect()->prepare('SELECT id, password FROM users WHERE username = ? AND active = 1');
        $stmt->execute([$username]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($password, $row['password'])) {
            ApiResponse::error('AUTH_INVALID', '账号或密码错误。', 401);
        }
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$row['id'];
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $user = Auth::user();
        ApiResponse::success(['user' => self::publicUser($user), 'csrfToken' => $_SESSION['csrf']]);
    }

    public function register(): void
    {
        ApiRequest::requireCsrf();
        $input = ApiRequest::json();
        $username = trim((string)($input['username'] ?? ''));
        $password = (string)($input['password'] ?? '');
        $realName = trim((string)($input['realName'] ?? ''));
        $departmentId = (int)($input['departmentId'] ?? 0);

        $fields = [];
        if (!preg_match('/^[A-Za-z0-9_]{3,30}$/', $username)) $fields['username'] = '账号需为 3-30 位字母、数字或下划线';
        if (strlen($password) < 6) $fields['password'] = '密码至少 6 位';
        if ($realName === '') $fields['realName'] = '请输入姓名';
        if ($fields) ApiResponse::error('VALIDATION_ERROR', '注册信息不完整或格式不正确。', 422, $fields);

        $db = Database::connect();
        $check = $db->prepare('SELECT id FROM users WHERE username = ?');
        $check->execute([$username]);
        if ($check->fetch()) ApiResponse::error('USERNAME_EXISTS', '该账号已存在，请更换账号。', 409);

        $role = $db->query("SELECT id FROM roles WHERE code = 'researcher' LIMIT 1")->fetch();
        $roleId = $role ? (int)$role['id'] : 3;
        if ($departmentId <= 0) {
            $dept = $db->query('SELECT id FROM departments ORDER BY id LIMIT 1')->fetch();
            $departmentId = $dept ? (int)$dept['id'] : 1;
        }

        $stmt = $db->prepare('INSERT INTO users(username,password,real_name,role_id,department_id) VALUES(?,?,?,?,?)');
        $stmt->execute([$username, password_hash($password, PASSWORD_DEFAULT), $realName, $roleId, $departmentId]);

        ApiResponse::success([
            'user' => [
                'id' => (int)$db->lastInsertId(),
                'username' => $username,
                'realName' => $realName,
                'role' => 'researcher',
                'departmentId' => $departmentId
            ]
        ], 201);
    }

    public function forgotPassword(): void
    {
        ApiRequest::requireCsrf();
        $input = ApiRequest::json();
        $username = trim((string)($input['username'] ?? ''));
        if ($username === '') ApiResponse::error('VALIDATION_ERROR', '请输入账号。', 422, ['username' => '请输入账号']);

        $stmt = Database::connect()->prepare('SELECT id FROM users WHERE username = ? AND active = 1');
        $stmt->execute([$username]);
        if (!$stmt->fetch()) ApiResponse::error('USER_NOT_FOUND', '未找到该账号或未启用。', 404);

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $_SESSION['reset_code'] = $code;
        $_SESSION['reset_username'] = $username;
        $_SESSION['reset_expires'] = time() + 300;

        ApiResponse::success([
            'demoCode' => $code,
            'expiresIn' => 300,
            'message' => '演示环境未接入邮件或短信，请直接使用页面显示的重置码。'
        ]);
    }

    public function resetPassword(): void
    {
        ApiRequest::requireCsrf();
        $input = ApiRequest::json();
        $username = trim((string)($input['username'] ?? ''));
        $code = trim((string)($input['code'] ?? ''));
        $password = (string)($input['password'] ?? '');
        $fields = [];
        if ($username === '') $fields['username'] = '请输入账号';
        if ($code === '') $fields['code'] = '请输入重置码';
        if (strlen($password) < 6) $fields['password'] = '新密码至少 6 位';
        if ($fields) ApiResponse::error('VALIDATION_ERROR', '请完整填写重置信息。', 422, $fields);

        $valid = isset($_SESSION['reset_code'], $_SESSION['reset_username'], $_SESSION['reset_expires'])
            && $_SESSION['reset_username'] === $username
            && $_SESSION['reset_code'] === $code
            && $_SESSION['reset_expires'] >= time();
        if (!$valid) ApiResponse::error('RESET_INVALID', '重置码错误或已过期，请重新获取。', 400);

        $stmt = Database::connect()->prepare('UPDATE users SET password = ? WHERE username = ? AND active = 1');
        $stmt->execute([password_hash($password, PASSWORD_DEFAULT), $username]);
        unset($_SESSION['reset_code'], $_SESSION['reset_username'], $_SESSION['reset_expires']);

        ApiResponse::success(['reset' => true]);
    }

    public function me(): void
    {
        $user = Auth::user();
        if (!$user) {
            ApiResponse::error('UNAUTHENTICATED', '请先登录。', 401);
        }
        ApiResponse::success(['user' => self::publicUser($user), 'permissions' => Auth::permissions($user['role'])]);
    }

    public function logout(): void
    {
        ApiRequest::requireCsrf();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'] ?? '', (bool)$params['secure'], (bool)$params['httponly']);
        }
        session_destroy();
        ApiResponse::success(['loggedOut' => true]);
    }

    private static function publicUser(?array $user): array
    {
        if (!$user) {
            ApiResponse::error('UNAUTHENTICATED', '请先登录。', 401);
        }
        return [
            'id' => (int)$user['id'],
            'username' => $user['username'],
            'realName' => $user['real_name'],
            'departmentId' => (int)$user['department_id'],
            'role' => $user['role'],
        ];
    }
}
