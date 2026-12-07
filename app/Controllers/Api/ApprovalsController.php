<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiResponse;
use App\Core\ApiSupport as S;

final class ApprovalsController
{
    private const SELECT = "SELECT ar.id,
        CASE WHEN ar.project_id IS NOT NULL THEN 'project'
             WHEN ar.achievement_id IS NOT NULL THEN 'achievement'
             ELSE 'expense' END AS targetType,
        COALESCE(ar.project_id, ar.achievement_id, ar.expense_id) AS targetId,
        COALESCE(p.name, ach.title, fe.description) AS targetTitle,
        COALESCE(owner.real_name, applicant.real_name) AS subjectName,
        ar.stage, ar.decision, ar.comment,
        ar.reviewer_id AS reviewerId, reviewer.real_name AS reviewerName,
        ar.created_at AS createdAt
        FROM approval_records ar
        LEFT JOIN projects p ON p.id = ar.project_id
        LEFT JOIN achievements ach ON ach.id = ar.achievement_id
        LEFT JOIN fund_expenses fe ON fe.id = ar.expense_id
        LEFT JOIN users owner ON owner.id = COALESCE(p.owner_id, ach.owner_id)
        LEFT JOIN users applicant ON applicant.id = fe.applicant_id
        LEFT JOIN users reviewer ON reviewer.id = ar.reviewer_id";

    public static function index(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(COALESCE(p.name, ach.title, fe.description) LIKE ? OR COALESCE(owner.real_name, applicant.real_name) LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
        }
        if (S::query('decision', '') !== '') {
            $where[] = 'ar.decision = ?';
            $params[] = S::query('decision');
        }
        S::paginate(S::all(self::SELECT . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY ar.id DESC', $params));
    }

    public static function show(string $id): void
    {
        S::user();
        $row = S::one(self::SELECT . ' WHERE ar.id = ?', [(int)$id]);
        if (!$row) S::notFound('审批记录不存在');
        ApiResponse::success($row);
    }

    public static function decision(string $id): void
    {
        $user = S::writeUser();
        $input = \App\Core\ApiRequest::json();
        $decision = (string)($input['decision'] ?? '');
        if (!in_array($decision, ['approved', 'returned', 'rejected', 'pending'], true)) {
            ApiResponse::error('VALIDATION_ERROR', '审批结果无效。', 422);
        }
        $row = S::one('SELECT id FROM approval_records WHERE id = ?', [(int)$id]);
        if (!$row) S::notFound('审批记录不存在');
        S::update('approval_records', [
            'decision' => $decision,
            'comment' => (string)($input['comment'] ?? ''),
            'reviewer_id' => (int)$user['id']
        ], (int)$id);
        S::log($decision === 'approved' ? '审批通过' : '审批退回', (string)$id);
        self::show($id);
    }
}
