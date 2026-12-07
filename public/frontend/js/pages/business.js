import { api } from '../core/api.js?v=5';
import { navigate } from '../core/router.js?v=5';
import { el, stateBlock, badge, pageHead, dataTable, toast } from '../core/ui.js?v=5';
import { money, dateOnly } from '../core/format.js?v=5';
import { createListPage, createFormPage, createDetailPage, destructiveButton } from './factory.js?v=37';

const projectStatus = {
  draft: ['草稿', ''], submitted: ['已提交', 'primary'], returned: ['已退回', 'danger'],
  approved: ['已批准', 'success'], active: ['进行中', 'success'], closing: ['结题中', 'warning'],
  closed: ['已结束', ''], archived: ['已归档', '']
};
const achievementStatus = {
  draft: ['草稿', ''], submitted: ['已提交', 'primary'], approved: ['已批准', 'success'], returned: ['已退回', 'danger']
};
const expenseStatus = {
  draft: ['草稿', ''], submitted: ['已提交', 'primary'], approved: ['已批准', 'success'], returned: ['已退回', 'danger']
};
const typeLabels = { paper: '论文', patent: '专利', software: '软件著作权', award: '奖励' };
const roleLabels = { admin: '系统管理员', secretary: '科研秘书', researcher: '科研人员' };

const statusCell = (map, key) => row => badge(map[row[key]]?.[0] || row[key] || '未知', map[row[key]]?.[1] || '');
const detailButton = pathFn => row => el('button', { class: 'btn btn-sm', onclick: () => navigate(pathFn(row)) }, '查看');

function actionButtons({ viewPath, editPath, deletePath, label = '记录' }) {
  return (row, reload) => el('div', { class: 'row-actions' }, [
    el('button', { class: 'btn btn-sm', type: 'button', onclick: () => navigate(viewPath(row)) }, '查看'),
    editPath ? el('button', {
      class: 'btn btn-sm', type: 'button', onclick: () => navigate(editPath(row))
    }, '编辑') : null,
    deletePath ? destructiveButton('删除', async () => {
      await api(deletePath(row), { method: 'DELETE', mock: false });
      toast(`${label}已删除`, 'success');
      if (reload) reload();
    }) : null
  ]);
}

export const projectsView = createListPage({
  title: '科研项目', subtitle: '项目申报、进度跟踪与成员维护',
  path: '/projects', listPath: '/projects',
  createPath: '/projects/new', createLabel: '新建项目',
  rowActions: actionButtons({
    viewPath: row => `/projects/${row.id}`,
    editPath: row => `/projects/${row.id}/edit`,
    deletePath: row => `/projects/${row.id}`,
    label: '项目'
  }),
  filters: [
    { key: 'keyword', label: '项目名称/编号', placeholder: '输入关键词' },
    { key: 'status', label: '状态', type: 'select', options: Object.entries(projectStatus).map(([code, [label]]) => [code, label]) },
    { key: 'departmentId', label: '院系', type: 'select', options: [['1', '计算机学院'], ['2', '材料科学与工程学院'], ['3', '经济管理学院']] }
  ],
  columns: [
    { title: '项目编号', key: 'code' },
    { title: '项目名称', key: 'name' },
    { title: '负责人', key: 'ownerName' },
    { title: '所属院系', key: 'departmentName' },
    { title: '状态', render: statusCell(projectStatus, 'status') },
    { title: '项目周期', render: row => `${dateOnly(row.startDate)} ~ ${dateOnly(row.endDate)}` }
  ]
});

function relatedSection(title, path) {
  const slot = el('div', { class: 'mt-4' }, stateBlock({ loading: true, title: '加载中…' }));
  api(path, { mock: false }).then(json => {
    const rows = json.data || [];
    slot.replaceChildren(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, el('h3', { text: title })),
      el('div', { class: 'card-body' }, dataTable(
        rows.length
          ? Object.keys(rows[0]).filter(k => !['id', 'projectId'].includes(k)).map(key => ({ title: key, key }))
          : [{ title: '内容', key: '_empty' }],
        rows.length ? rows : [{ _empty: '暂无关联数据' }]
      ))
    ]));
  }).catch(() => slot.replaceChildren(stateBlock({ title: '加载失败' })));
  return slot;
}

export const projectDetailView = createDetailPage({
  title: '项目详情', subtitle: '项目基础信息与关联内容', listPath: '/projects',
  path: params => `/projects/${params.id}`,
  fields: [
    { label: '项目编号', key: 'code' }, { label: '项目名称', key: 'name' },
    { label: '负责人', key: 'ownerName' }, { label: '所属院系', key: 'departmentName' },
    { label: '状态', render: row => badge(projectStatus[row.status]?.[0] || row.status, projectStatus[row.status]?.[1] || '') },
    { label: '开始日期', render: row => dateOnly(row.startDate) },
    { label: '结束日期', render: row => dateOnly(row.endDate) },
    { label: '创建时间', key: 'createdAt' },
    { label: '简介', key: 'description' }
  ],
  extra: row => el('div', {}, [
    relatedSection('项目成员', `/projects/${row.id}/members`),
    relatedSection('进度记录', `/projects/${row.id}/progress`),
    relatedSection('里程碑', `/projects/${row.id}/milestones`),
    relatedSection('项目附件', `/projects/${row.id}/attachments`)
  ])
});

export const projectFormView = createFormPage({
  title: '新建项目', subtitle: '仅提交 schema 已定义的字段', listPath: '/projects',
  submitPath: '/projects', successMessage: '项目已提交',
  editLoadPath: id => `/projects/${id}`,
  editSubmitPath: id => `/projects/${id}`,
  fields: [
    { name: 'code', label: '项目编号', required: true, placeholder: '如 KY-2026-001' },
    { name: 'name', label: '项目名称', required: true },
    { name: 'ownerId', label: '负责人 ID', required: true, inputType: 'number', hint: '当前接口尚未开放负责人选择器' },
    { name: 'departmentId', label: '所属院系 ID', required: true, inputType: 'number' },
    { name: 'status', label: '状态', type: 'select', options: Object.entries(projectStatus).map(([code, [label]]) => [code, label]) },
    { name: 'startDate', label: '开始日期', inputType: 'date' },
    { name: 'endDate', label: '结束日期', inputType: 'date' },
    { name: 'description', label: '简介', type: 'textarea' }
  ]
});

export const researchersView = createListPage({
  title: '科研人员', subtitle: '人员档案与资料维护', path: '/researchers', listPath: '/researchers',
  rowActions: actionButtons({
    viewPath: row => `/researchers/${row.id}`,
    deletePath: row => `/researchers/${row.id}`,
    label: '人员'
  }),
  filters: [
    { key: 'keyword', label: '账号/姓名', placeholder: '输入关键词' },
    { key: 'departmentId', label: '院系', type: 'select', options: [['1', '计算机学院'], ['2', '材料科学与工程学院'], ['3', '经济管理学院']] }
  ],
  columns: [
    { title: '账号', key: 'username' }, { title: '姓名', key: 'realName' },
    { title: '角色', render: row => roleLabels[row.role] || row.role },
    { title: '院系', key: 'departmentName' }, { title: '职称', key: 'title' },
    { title: '研究方向', key: 'researchField' },
    { title: '启用状态', render: row => badge(row.active ? '启用' : '停用', row.active ? 'success' : 'danger') }
  ]
});

export const researcherDetailView = createDetailPage({
  title: '人员档案', subtitle: '基于 users 与 researcher_profiles 现有字段', listPath: '/researchers',
  path: params => `/researchers/${params.id}`,
  fields: [
    { label: '账号', key: 'username' }, { label: '姓名', key: 'realName' },
    { label: '角色', render: row => roleLabels[row.role] || row.role },
    { label: '院系', key: 'departmentName' }, { label: '职称', key: 'title' },
    { label: '研究方向', key: 'researchField' },
    { label: '启用状态', render: row => badge(row.active ? '启用' : '停用', row.active ? 'success' : 'danger') }
  ]
});

export const achievementsView = createListPage({
  title: '科研成果', subtitle: '成果登记、作者排序与关联项目',
  path: '/achievements', listPath: '/achievements',   createPath: '/achievements/new', createLabel: '登记成果',
  rowActions: actionButtons({
    viewPath: row => `/achievements/${row.id}`,
    editPath: row => `/achievements/${row.id}/edit`,
    deletePath: row => `/achievements/${row.id}`,
    label: '成果'
  }),
  filters: [
    { key: 'keyword', label: '成果名称', placeholder: '输入关键词' },
    { key: 'type', label: '类型', type: 'select', options: Object.entries(typeLabels) },
    { key: 'status', label: '状态', type: 'select', options: Object.entries(achievementStatus).map(([code, [label]]) => [code, label]) }
  ],
  columns: [
    { title: '成果名称', key: 'title' },
    { title: '类型', render: row => typeLabels[row.type] || row.type },
    { title: '负责人', key: 'ownerName' }, { title: '院系', key: 'departmentName' },
    { title: '状态', render: statusCell(achievementStatus, 'status') },
    { title: '发表/登记日期', render: row => dateOnly(row.publicationDate) }
  ]
});

export const achievementDetailView = createDetailPage({
  title: '成果详情', subtitle: '成果信息与作者排序', listPath: '/achievements',
  path: params => `/achievements/${params.id}`,
  fields: [
    { label: '成果名称', key: 'title' }, { label: '类型', render: row => typeLabels[row.type] || row.type },
    { label: '负责人', key: 'ownerName' }, { label: '院系', key: 'departmentName' },
    { label: '状态', render: row => badge(achievementStatus[row.status]?.[0] || row.status, achievementStatus[row.status]?.[1] || '') },
    { label: '发表/登记日期', render: row => dateOnly(row.publicationDate) },
    { label: '简介', key: 'description' }
  ],
  extra: row => el('div', {}, [
    relatedSection('作者排序', `/achievements/${row.id}/authors`),
    relatedSection('成果附件', `/achievements/${row.id}/attachments`)
  ])
});

export const achievementFormView = createFormPage({
  title: '登记成果', subtitle: '分类型字段（DOI、专利号等）待业务确认', listPath: '/achievements',
  submitPath: '/achievements', successMessage: '成果已提交',
  editLoadPath: id => `/achievements/${id}`,
  editSubmitPath: id => `/achievements/${id}`,
  fields: [
    { name: 'title', label: '成果名称', required: true },
    { name: 'type', label: '类型', type: 'select', required: true, options: Object.entries(typeLabels) },
    { name: 'ownerId', label: '负责人 ID', required: true, inputType: 'number' },
    { name: 'departmentId', label: '院系 ID', required: true, inputType: 'number' },
    { name: 'status', label: '状态', type: 'select', options: Object.entries(achievementStatus).map(([code, [label]]) => [code, label]) },
    { name: 'publicationDate', label: '发表/登记日期', inputType: 'date' },
    { name: 'description', label: '简介', type: 'textarea' }
  ]
});

export const fundsView = {
  async render(ctx) {
    const wrap = el('div', {});
    const keyword = ctx?.query?.keyword || '';
    wrap.append(pageHead('经费管理', keyword ? `支出申请筛选：${keyword}` : '项目预算、到账记录与支出申请'));

    const slot = el('div', {}, stateBlock({ loading: true, title: '正在加载经费概览…' }));
    wrap.append(slot);

    try {
      const [summary, budgets, expenses] = await Promise.all([
        api('/funds/summary', { mock: false }),
        api('/funds/budgets', { mock: false }),
        api(`/funds/expenses?pageSize=100&keyword=${encodeURIComponent(keyword)}`, { mock: false })
      ]);
      const s = summary.data || {};
      const cards = el('div', { class: 'metric-grid' }, [
        el('div', { class: 'metric-card mist' }, [
          el('div', { class: 'metric-label' }, '预算总额'),
          el('div', { class: 'metric-value num', text: money(s.budgetCents) }),
          el('div', { class: 'metric-note', text: '来自数据库' })
        ]),
        el('div', { class: 'metric-card cream' }, [
          el('div', { class: 'metric-label' }, '已到账'),
          el('div', { class: 'metric-value num', text: money(s.receivedCents) }),
          el('div', { class: 'metric-note', text: '来自数据库' })
        ]),
        el('div', { class: 'metric-card deep' }, [
          el('div', { class: 'metric-label' }, '可用余额'),
          el('div', { class: 'metric-value num', text: money(s.balanceCents) }),
          el('div', { class: 'metric-note', text: '按整数分计算后展示' })
        ])
      ]);
      const budgetTable = el('div', { class: 'card mt-4' }, [
        el('div', { class: 'card-head' }, el('h3', { text: '项目预算' })),
        el('div', { class: 'card-body' }, dataTable([
          { title: '项目', key: 'projectName' }, { title: '科目', key: 'category' },
          { title: '金额', render: row => money(row.amountCents) }
        ], budgets.data || []))
      ]);
      const expenseTable = el('div', { class: 'card mt-4' }, [
        el('div', { class: 'card-head' }, el('h3', { text: '支出申请' })),
        el('div', { class: 'card-body' }, dataTable([
          { title: '项目', key: 'projectName' }, { title: '申请人', key: 'applicantName' },
          { title: '金额', render: row => money(row.amountCents) },
          { title: '状态', render: row => badge(expenseStatus[row.status]?.[0] || row.status, expenseStatus[row.status]?.[1] || '') },
          { title: '说明', key: 'description' },
          { title: '操作', render: row => el('button', {
            class: 'btn btn-sm', type: 'button', onclick: () => navigate(`/funds/expenses/${row.id}`)
          }, '查看') }
        ], expenses.data || []))
      ]);
      slot.replaceChildren(cards, budgetTable, expenseTable);
    } catch (error) {
      slot.replaceChildren(stateBlock({ title: '加载失败', message: error?.message || '请稍后重试。' }));
    }
    return wrap;
  }
};

export const expenseDetailView = createDetailPage({
  title: '支出申请详情', subtitle: '经费支出申请信息', listPath: '/funds', path: params => `/funds/expenses/${params.id}`,
  fields: [
    { label: '项目', key: 'projectName' }, { label: '申请人', key: 'applicantName' },
    { label: '科目', key: 'category' }, { label: '金额', render: row => money(row.amountCents) },
    { label: '状态', render: row => badge(expenseStatus[row.status]?.[0] || row.status, expenseStatus[row.status]?.[1] || '') },
    { label: '说明', key: 'description' }, { label: '创建时间', key: 'createdAt' }
  ]
});
