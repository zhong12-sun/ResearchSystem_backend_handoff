import { api } from '../core/api.js?v=5';
import { navigate } from '../core/router.js?v=5';
import { el, badge } from '../core/ui.js?v=5';

const statusLabels = {
  draft: '草稿', submitted: '已提交', returned: '已退回', approved: '已批准',
  active: '进行中', closing: '结题中', closed: '已结束', archived: '已归档'
};
const statusTones = {
  draft: '', submitted: 'primary', returned: 'danger', approved: 'success',
  active: 'success', closing: 'warning', closed: '', archived: ''
};
const decisionLabels = { pending: '待处理', approved: '已通过', returned: '已退回', rejected: '已驳回' };

function listRow(title, sub, right, initial, path) {
  return el('div', {
    class: `list-row${path ? ' is-clickable' : ''}`,
    onclick: path ? () => navigate(path) : undefined
  }, [
    el('div', { class: 'mini-avatar', text: initial || title.slice(0, 1) }),
    el('div', { class: 'row-main' }, [
      el('div', { class: 'row-title', text: title }),
      el('div', { class: 'row-sub', text: sub })
    ]),
    el('div', { class: 'text-right' }, right)
  ]);
}

function navPill(label, path, active = false) {
  return el('button', {
    class: `board-pill${active ? ' active' : ''}`,
    type: 'button',
    onclick: () => navigate(path)
  }, label);
}

function statCard(label, valueNode, percent) {
  return el('div', { class: 'board-card' }, [
    el('div', { class: 'board-stat' }, [
      el('span', { class: 'label', text: label }),
      valueNode
    ]),
    el('div', { class: 'track' }, el('div', { class: 'fill', style: { width: `${percent}%` } }))
  ]);
}

function statusRow(label, value, max) {
  return el('div', { class: 'status-row' }, [
    el('span', { text: label }),
    el('div', { class: 'bar' }, el('i', { style: { width: `${Math.round((value / max) * 100)}%` } })),
    el('strong', { text: String(value) })
  ]);
}

function flowCard(item) {
  return el('div', {
    class: 'flow-card is-clickable',
    role: 'button', tabindex: '0',
    onclick: () => navigate(item.path),
    onkeydown: event => { if (event.key === 'Enter') navigate(item.path); }
  }, [
    el('div', { class: 'flow-avatar', text: item.title.slice(0, 1) }),
    el('div', { class: 'flow-main' }, [
      el('div', { class: 'flow-title', text: item.title }),
      el('div', { class: 'flow-sub', text: item.sub })
    ]),
    badge(item.label, item.tone)
  ]);
}

function taskTile(icon, label, path, active = false) {
  return el('button', {
    class: `task-tile${active ? ' active' : ''}`,
    type: 'button',
    onclick: () => navigate(path)
  }, [
    el('span', { class: 'tile-icon', text: icon }),
    el('span', { text: label })
  ]);
}

function miniRow(subject, status, date, user, path) {
  return el('div', {
    class: `mini-row${path ? ' is-clickable' : ''}`,
    onclick: path ? () => navigate(path) : undefined
  }, [
    el('span', { text: subject }),
    el('span', { class: 'tag', text: status }),
    el('span', { text: date }),
    el('span', { text: user })
  ]);
}

function countBy(rows, keyFn) {
  return rows.reduce((map, row) => {
    const key = keyFn(row) || '未分类';
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});
}

export async function render() {
  const board = el('div', { class: 'workspace-canvas' });
  board.append(el('div', { class: 'board-nav' }, [
    navPill('数据概览', '/dashboard', true),
    navPill('项目进度', '/projects'),
    navPill('审批待办', '/approvals'),
    navPill('成果登记', '/achievements')
  ]));

  board.append(el('div', { class: 'board-head' }, [
    el('div', {}, [
      el('h2', { text: '工作台概览' }),
      el('p', { text: '项目、成果与审批信息的统一入口' })
    ]),
    el('div', { class: 'head-actions' }, [
      el('button', { class: 'icon-btn', type: 'button', title: '新建项目', 'data-tip': '新建项目', onclick: () => navigate('/projects/new') }, '+'),
      el('button', { class: 'icon-btn', type: 'button', title: '审批中心', 'data-tip': '审批中心', onclick: () => navigate('/approvals') }, '↗'),
      el('button', { class: 'icon-btn', type: 'button', title: '刷新数据', 'data-tip': '刷新数据', onclick: () => location.reload() }, '↻')
    ])
  ]));

  const projectValue = el('strong', { class: 'value', text: '—' });
  const achievementValue = el('strong', { class: 'value', text: '—' });
  const statusSlot = el('div', { class: 'board-card status-card' }, el('div', { class: 'muted', text: '加载中…' }));
  const recentSlot = el('div', {}, el('div', { class: 'muted', text: '加载中…' }));
  const approvalLabel = el('span', { class: 'progress-label', text: '—' });
  const processedLegend = el('strong', { text: '—' });
  const pendingLegend = el('strong', { text: '—' });

  const boardGrid = el('div', { class: 'board-grid' });
  boardGrid.append(el('div', { class: 'connector-layer' }, [
    el('div', { class: 'connector g1a' }, el('i')),
    el('div', { class: 'connector g1b' }, el('i')),
    el('div', { class: 'connector g2a' }, el('i')),
    el('div', { class: 'connector g2b' }, el('i')),
    el('div', { class: 'connector g3a' }, el('i')),
    el('div', { class: 'connector g3b' }, el('i'))
  ]));
  boardGrid.append(el('div', { class: 'board-column' }, [
    el('div', { class: 'column-head' }, ['项目概览', el('span', { text: '真实数据' })]),
    statCard('项目总数', projectValue, 72),
    statCard('成果总数', achievementValue, 58),
    el('div', { class: 'board-card board-link-card' }, [
      el('span', { class: 'board-link-label', text: '常用操作' }),
      el('button', { class: 'board-link', type: 'button', onclick: () => navigate('/projects') }, '查看项目 →'),
      el('button', { class: 'board-link', type: 'button', onclick: () => navigate('/achievements') }, '成果登记 →')
    ])
  ]));
  boardGrid.append(el('div', { class: 'board-column' }, [
    el('div', { class: 'column-head' }, ['状态分布', el('span', { text: '真实数据' })]),
    statusSlot
  ]));
  boardGrid.append(el('div', { class: 'board-column' }, [
    el('div', { class: 'column-head' }, ['近期动态', el('span', { text: '真实数据' })]),
    recentSlot
  ]));
  boardGrid.append(el('div', { class: 'board-column' }, [
    el('div', { class: 'column-head' }, ['快捷任务', el('span', { text: '4 项' })]),
    el('div', { class: 'task-grid' }, [
      taskTile('◈', '新建项目', '/projects/new', true),
      taskTile('◆', '成果登记', '/achievements/new'),
      taskTile('✓', '审批中心', '/approvals'),
      taskTile('◧', '通知公告', '/announcements')
    ])
  ]));
  board.append(boardGrid);

  board.append(el('div', { class: 'insight-grid' }, [
    el('div', { class: 'insight-panel' }, [
      el('div', { class: 'insight-head' }, [
        el('h3', { text: '制度资料' }),
        el('button', { class: 'icon-btn', type: 'button', title: '查看项目', 'data-tip': '查看项目', onclick: () => navigate('/projects') }, '+')
      ]),
      el('div', { class: 'mini-table' }, [
        el('div', { class: 'mini-row mini-thead' }, [el('span', { text: '主题' }), el('span', { text: '状态' }), el('span', { text: '开始日期' }), el('span', { text: '负责人' })]),
        miniRow('科研项目申报指南', '执行中', '2026-03-01', '李秘书', '/projects'),
        miniRow('成果登记规范', '待完善', '2026-02-18', '科研秘书', '/achievements'),
        miniRow('经费支出流程', '已发布', '2026-01-12', '系统管理员', '/funds')
      ])
    ]),
    el('div', { class: 'insight-panel' }, [
      el('div', { class: 'insight-head' }, [
        el('h3', { text: '审批进度' }),
        el('button', { class: 'icon-btn', type: 'button', title: '进入审批中心', 'data-tip': '进入审批中心', onclick: () => navigate('/approvals') }, '↗')
      ]),
      el('div', { class: 'progress-wrap' }, [
        el('div', { class: 'progress-ring' }, approvalLabel),
        el('div', { class: 'progress-legend' }, [
          el('div', {}, [el('i', { style: { background: '#4A5F7C' } }), '已处理']), processedLegend,
          el('div', {}, [el('i', { style: { background: '#8DA5C6' } }), '待处理']), pendingLegend,
          el('button', { class: 'board-link', type: 'button', onclick: () => navigate('/approvals') }, '进入审批中心 →')
        ])
      ])
    ])
  ]));

  try {
    const [projects, achievements, approvals] = await Promise.all([
      api('/projects?pageSize=100', { mock: false }),
      api('/achievements?pageSize=1', { mock: false }),
      api('/approvals?pageSize=100', { mock: false })
    ]);
    const projectRows = projects.data || [];
    const approvalRows = approvals.data || [];
    projectValue.textContent = String(projects.meta?.total ?? projectRows.length);
    achievementValue.textContent = String(achievements.meta?.total ?? 0);

    const counts = countBy(projectRows, row => statusLabels[row.status] || row.status || '未分类');
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const max = Math.max(...entries.map(([, value]) => value), 1);
    statusSlot.replaceChildren(...(entries.length
      ? entries.map(([label, value]) => statusRow(label, value, max))
      : [el('div', { class: 'muted', text: '暂无项目数据' })]));

    const recent = projectRows.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 3);
    recentSlot.replaceChildren(...(recent.length
      ? recent.map(row => flowCard({
          title: row.name,
          sub: `${row.ownerName || '—'} · ${row.code || ''}`,
          label: statusLabels[row.status] || row.status || '—',
          tone: statusTones[row.status] || '',
          path: `/projects/${row.id}`
        }))
      : [el('div', { class: 'muted', text: '暂无动态' })]));

    const processed = approvalRows.filter(row => row.decision !== 'pending').length;
    const pending = approvalRows.length - processed;
    approvalLabel.textContent = `${processed} / ${approvalRows.length}`;
    processedLegend.textContent = `已处理 ${processed}`;
    pendingLegend.textContent = `待处理 ${pending}`;
  } catch (error) {
    projectValue.textContent = '—';
    achievementValue.textContent = '—';
    approvalLabel.textContent = '—';
    boardGrid.querySelector('.board-column')?.append(el('div', { class: 'board-error', text: error?.message || '数据加载失败' }));
  }

  return board;
}

export async function renderAside() {
  const approvalSlot = el('div', { class: 'donut-wrap' }, el('div', { class: 'muted', text: '加载中…' }));
  const announcementSlot = el('div', {}, el('div', { class: 'muted', text: '加载中…' }));

  try {
    const [approvals, announcements] = await Promise.all([
      api('/approvals?pageSize=100', { mock: false }),
      api('/announcements?pageSize=3', { mock: false })
    ]);
    const rows = approvals.data || [];
    const counts = countBy(rows, row => decisionLabels[row.decision] || row.decision || '其他');
    const order = ['待处理', '已通过', '已退回'];
    const colors = ['#4A5F7C', '#6B7B92', '#8DA5C6'];
    const total = rows.length;
    let acc = 0;
    const stops = order.map((label, index) => {
      const start = total ? (acc / total) * 100 : 0;
      acc += counts[label] || 0;
      const end = total ? (acc / total) * 100 : 0;
      return `${colors[index]} ${start}% ${end}%`;
    }).join(', ');
    approvalSlot.replaceChildren(
      el('div', {
        class: 'donut',
        style: { background: `conic-gradient(${stops})` }
      }, el('div', { class: 'donut-center' }, [el('strong', { text: String(total) }), '审批记录'])),
      el('div', { class: 'legend' }, order.map((label, index) =>
        el('div', { class: 'legend-row' }, [
          el('span', {}, [el('i', { class: 'legend-dot', style: { background: colors[index] } }), label]),
          el('strong', { text: String(counts[label] || 0) })
        ])
      ))
    );

    const announcementRows = announcements.data || [];
    announcementSlot.replaceChildren(...(announcementRows.length
      ? announcementRows.map(row => listRow(
          row.title,
          `${row.authorName || '—'} · ${String(row.createdAt || '').slice(0, 10)}`,
          '', '公', `/announcements/${row.id}`
        ))
      : [el('div', { class: 'muted', text: '暂无公告' })]));
  } catch (error) {
    approvalSlot.replaceChildren(el('div', { class: 'muted', text: error?.message || '加载失败' }));
    announcementSlot.replaceChildren(el('div', { class: 'muted', text: '加载失败' }));
  }

  return el('div', {}, [
    el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('div', {}, [el('h3', { text: '审批待办' }), el('p', { class: 'muted mt-1', text: '待处理事项概览' })])
      ]),
      el('div', { class: 'card-body' }, [
        approvalSlot,
        el('button', { class: 'btn btn-sm mt-4', onclick: () => navigate('/approvals') }, '进入审批中心')
      ])
    ]),
    el('div', { class: 'card mt-4' }, [
      el('div', { class: 'card-head' }, [
        el('div', {}, [el('h3', { text: '通知公告' }), el('p', { class: 'muted mt-1', text: '最新发布信息' })])
      ]),
      el('div', { class: 'card-body' }, [
        announcementSlot,
        el('button', { class: 'btn btn-sm mt-3', onclick: () => navigate('/announcements') }, '查看全部公告')
      ])
    ])
  ]);
}
