# 科研管理系统（前后端完整交付包）

版本：Backend Handoff 1.0.0  
定位：可直接由后端人员接手运行的完整系统。前端已放入 `public/frontend/`，业务页面已全部切换为真实 PHP JSON API；Mock 适配器仅保留作离线兜底，默认不再使用。

## 1. 目录用途

- `app/`：PHP 后端核心、API 控制器、公共支撑类、数据填充器。
  - `app/Core/`：数据库、认证、请求/响应、API 公共支撑。
  - `app/Controllers/Api/`：认证、项目、成果、人员、经费、审批、公告、消息、待办、后台、个人资料控制器。
  - `app/Seeders/DemoSeeder.php`：可重复运行的演示数据填充器。
- `config/`：应用、数据库和角色权限配置。
- `database/`：MySQL 与 SQLite schema（含 `todos` 表）。
- `routes/api.php`：全部 API 路由，支持 `{id}` 占位参数。
- `public/index.php`：JSON API 单一入口，同时兼容 `?path=` 内嵌查询参数。
- `public/router.php`：PHP 内置开发服务器路由。
- `public/frontend/`：完整前端页面、CSS、JavaScript。
- `scripts/install.php`：初始化空数据库与管理员账号。
- `scripts/seed.php`：填充 7 个项目、4 项成果、经费、审批、公告、通知、待办等演示数据。
- `storage/database/`：SQLite 数据库文件。
- `docs/FRONTEND_HANDOFF.md`：接口与数据约束说明。

## 2. 已实现 API

认证与健康检查：

- `GET /api/v1/health`
- `GET /api/v1/csrf`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`
- `GET /api/v1/dashboard`

业务接口（均在 `routes/api.php` 注册并由前端实际调用）：

- 项目：`/projects`、`/projects/{id}`、`/projects/{id}/members|progress|milestones|attachments`
- 人员：`/researchers`、`/researchers/{id}`
- 成果：`/achievements`、`/achievements/{id}`、`/achievements/{id}/authors|attachments`
- 经费：`/funds/summary`、`/funds/budgets`、`/funds/allocations`、`/funds/expenses/{id}`
- 审批：`/approvals`、`/approvals/{id}`、`/approvals/{id}/decision`
- 公告：`/announcements`、`/announcements/{id}`
- 消息：`/notifications`、`/notifications/{id}`
- 待办：`/todos`、`/todos/{id}`、`/todos/{id}/toggle`
- 后台：`/admin/users`、`/admin/users/{id}`、`/admin/departments|roles|operation-logs`
- 个人资料：`/profile`

所有写操作均带 CSRF 校验；业务接口均要求已登录。

## 3. 环境要求

- PHP 7.4 或更高版本（已在 PHP 7.4.3 验证）。
- PDO 扩展；SQLite 模式需要 `pdo_sqlite` 与 `sqlite3`，MySQL 模式需要 `pdo_mysql`。
- MySQL 8.0.16+ 或 SQLite。
- Apache/Nginx 指向 `public/`，或使用 PHP 内置开发服务器。

## 4. 本地初始化（SQLite 演示）

1. 复制 `.env.example` 为 `.env`，保持 `DB_DRIVER=sqlite`。
2. 若 PHP 的 `php.ini` 注释了 SQLite 扩展，启动服务时加上：
   ```powershell
   php -d extension=sqlite3 -d extension=pdo_sqlite -S 127.0.0.1:8000 -t public public/router.php
   ```
3. 设置管理员密码并执行安装（仅允许空库）：
   ```powershell
   $env:RESEARCH_ADMIN_PASSWORD='Research@2026Demo'
   php -d extension=sqlite3 -d extension=pdo_sqlite scripts/install.php
   ```
4. 填充演示数据：
   ```powershell
   php -d extension=sqlite3 -d extension=pdo_sqlite scripts/seed.php
   ```
5. 访问 `http://127.0.0.1:8000/`。

演示账号：`admin / Research@2026Demo`。其他演示账号：`secretary`、`zhang`、`chen`、`wang`，密码相同。

## 5. 前端与 Mock

- 前端所有业务请求均使用 `api(path, { mock: false })`，直接请求上述 PHP 接口。
- `public/frontend/js/core/mock.js` 保留作为离线兜底，不会被页面调用。
- 静态资源通过 `?v=37` 破坏缓存，无需手工清浏览器缓存。

## 6. 后端接手说明

- 数据库结构以 `database/{sqlite,mysql}/schema.sql` 为准，现有 SQLite 库已通过 `scripts/seed.php` 填充。
- 写接口需要同源 Session Cookie 与 `X-CSRF-Token`；前端 `core/api.js` 已自动处理。
- `config/permissions.php` 已列出各角色权限码，可用于后续接入 `Auth::can()` 做细粒度鉴权。
- 当前为可直接运行的演示/联调版本；生产部署前请更换管理员密码、补齐权限中间件与审计策略。
