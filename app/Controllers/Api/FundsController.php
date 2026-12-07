<?php
declare(strict_types=1);
namespace App\Controllers\Api;

use App\Core\ApiResponse;
use App\Core\ApiSupport as S;

final class FundsController
{
    public static function summary(): void
    {
        S::user();
        $budget = (int)S::one('SELECT COALESCE(SUM(amount_cents),0) AS total FROM fund_budgets')['total'];
        $received = (int)S::one('SELECT COALESCE(SUM(amount_cents),0) AS total FROM fund_allocations')['total'];
        $spent = (int)S::one("SELECT COALESCE(SUM(amount_cents),0) AS total FROM fund_expenses WHERE status = 'approved'")['total'];
        ApiResponse::success([
            'budgetCents' => $budget,
            'receivedCents' => $received,
            'spentCents' => $spent,
            'balanceCents' => $received - $spent
        ]);
    }

    public static function budgets(): void
    {
        S::user();
        S::paginate(S::all(
            "SELECT fb.id, fb.project_id AS projectId, p.name AS projectName,
             fb.category, fb.amount_cents AS amountCents
             FROM fund_budgets fb JOIN projects p ON p.id = fb.project_id ORDER BY fb.id"
        ));
    }

    public static function allocations(): void
    {
        S::user();
        S::paginate(S::all(
            "SELECT fa.id, fa.budget_id AS budgetId, fa.amount_cents AS amountCents,
             fa.received_date AS receivedDate, fa.note
             FROM fund_allocations fa ORDER BY fa.id"
        ));
    }

    public static function expenses(): void
    {
        S::user();
        $where = ['1=1'];
        $params = [];
        $keyword = S::keyword();
        if ($keyword !== '%%') {
            $where[] = '(fe.description LIKE ? OR p.name LIKE ?)';
            $params[] = $keyword;
            $params[] = $keyword;
        }
        if (S::query('status', '') !== '') {
            $where[] = 'fe.status = ?';
            $params[] = S::query('status');
        }
        S::paginate(S::all(
            "SELECT fe.id, fe.budget_id AS budgetId, fb.project_id AS projectId, p.name AS projectName,
             fb.category, fe.applicant_id AS applicantId, u.real_name AS applicantName,
             fe.amount_cents AS amountCents, fe.status, fe.description, fe.created_at AS createdAt
             FROM fund_expenses fe
             JOIN fund_budgets fb ON fb.id = fe.budget_id
             JOIN projects p ON p.id = fb.project_id
             JOIN users u ON u.id = fe.applicant_id
             WHERE " . implode(' AND ', $where) . ' ORDER BY fe.id DESC',
            $params
        ));
    }

    public static function expenseShow(string $id): void
    {
        S::user();
        $row = S::one(
            "SELECT fe.id, fe.budget_id AS budgetId, fb.project_id AS projectId, p.name AS projectName,
             fb.category, fe.applicant_id AS applicantId, u.real_name AS applicantName,
             fe.amount_cents AS amountCents, fe.status, fe.description, fe.created_at AS createdAt
             FROM fund_expenses fe
             JOIN fund_budgets fb ON fb.id = fe.budget_id
             JOIN projects p ON p.id = fb.project_id
             JOIN users u ON u.id = fe.applicant_id
             WHERE fe.id = ?",
            [(int)$id]
        );
        if (!$row) S::notFound('支出申请不存在');
        ApiResponse::success($row);
    }
}
