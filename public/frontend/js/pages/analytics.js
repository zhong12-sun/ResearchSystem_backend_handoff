import { api } from '../core/api.js?v=5';
import { navigate } from '../core/router.js?v=5';
import { el, pageHead, stateBlock } from '../core/ui.js?v=5';
import { money } from '../core/format.js?v=5';

const SVG_NS = 'http://www.w3.org/2000/svg';
const statusLabels = {
  draft: '草稿', submitted: '已提交', returned: '已退回', approved: '已批准',
  active: '进行中', closing: '结题中', closed: '已结束', archived: '已归档'
};
const statusIcons = {
  draft: '▤', submitted: '↗', returned: '↩', approved: '✓',
  active: '▶', closing: '◷', closed: '■', archived: '▣'
};
const chartColors = ['#4A5F7C', '#6B7B92', '#8DA5C6', '#33445A', '#ADB6C5', '#C7D0DE'];

function svg(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
  (Array.isArray(children) ? children : [children]).forEach(child => node.append(child));
  return node;
}

function countBy(rows, keyFn) {
  return rows.reduce((map, row) => {
    const key = keyFn(row) || '未分类';
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});
}

function toPairs(map) {
  return Object.entries(map).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

function panel(title, subtitle, body, action = null, extraClass = '') {
  return el('section', { class: `analytics-panel ${extraClass}`.trim() }, [
    el('div', { class: 'analytics-panel-head' }, [
      el('div', {}, [el('h3', { text: title }), el('p', { class: 'muted', text: subtitle })]),
      action
    ]),
    body
  ]);
}

function viewButton(path) {
  return el('button', {
    class: 'btn btn-sm analytics-view-btn', type: 'button', onclick: () => navigate(path)
  }, '查看');
}

function miniTile({ label, value, icon = '▦', path, tone = 'blue', hint = '' }) {
  return el('button', {
    class: `analytics-mini-tile tone-${tone}${path ? ' is-clickable' : ''}`,
    type: 'button',
    title: path ? `查看${label}` : label,
    onclick: path ? () => navigate(path) : null
  }, [
    el('span', { class: 'mini-icon', text: icon }),
    el('span', { class: 'mini-value', text: String(value) }),
    el('span', { class: 'mini-label', text: label }),
    hint ? el('span', { class: 'mini-hint', text: hint }) : null
  ]);
}

function summaryStat(label, value, hint, path, tone = 'blue') {
  return el('button', {
    class: `analytics-summary-stat tone-${tone} is-clickable`,
    type: 'button', title: `查看${label}`, onclick: () => navigate(path)
  }, [
    el('span', { class: 'summary-stat-label', text: label }),
    el('strong', { class: 'summary-stat-value', text: String(value) }),
    el('span', { class: 'summary-stat-hint', text: hint })
  ]);
}

function barList(rows, color = '#4A5F7C', pathFn = null) {
  const max = Math.max(...rows.map(row => row.value), 1);
  return el('div', { class: 'analytics-bars' }, rows.map(row => el('div', {
    class: `analytics-bar-row${pathFn ? ' is-clickable' : ''}`,
    onclick: pathFn ? () => navigate(pathFn(row)) : null
  }, [
    el('span', { class: 'bar-label', text: row.label }),
    el('div', { class: 'bar-track' }, el('i', {
      style: { width: `${Math.round((row.value / max) * 100)}%`, background: color }
    })),
    el('strong', { text: String(row.value) })
  ])));
}

function donutBlock(parts, centerLabel, pathFn = null) {
  const total = parts.reduce((sum, item) => sum + item.value, 0) || 1;
  let acc = 0;
  const stops = parts.length ? parts.map((item, index) => {
    const start = (acc / total) * 100;
    acc += item.value;
    const end = (acc / total) * 100;
    return `${chartColors[index % chartColors.length]} ${start}% ${end}%`;
  }).join(', ') : '#E7EDF6 0% 100%';

  return el('div', { class: 'analytics-donut-wrap' }, [
    el('div', {
      class: 'analytics-donut',
      style: { background: `conic-gradient(${stops})` }
    }, el('div', { class: 'analytics-donut-center', text: String(total) })),
    el('div', { class: 'analytics-legend' }, (parts.length ? parts : [{ label: '暂无数据', value: 0 }]).map((item, index) => el('div', {
      class: `analytics-legend-row${pathFn ? ' is-clickable' : ''}`,
      onclick: pathFn ? () => navigate(pathFn(item)) : null
    }, [
      el('i', { style: { background: chartColors[index % chartColors.length] } }),
      el('span', { text: item.label }),
      el('strong', { text: String(item.value) })
    ]))),
    el('span', { class: 'sr-only', text: centerLabel })
  ]);
}

function lineChart(values, labels, options = {}) {
  const { color = '#4A5F7C', fill = 'rgba(74,95,124,.16)', compact = false } = options;
  const width = compact ? 320 : 520;
  const height = compact ? 132 : 180;
  const padX = compact ? 24 : 34;
  const padY = compact ? 18 : 24;
  const max = Math.max(...values, 1);
  const coords = values.map((value, index) => [
    padX + (index * (width - padX * 2)) / Math.max(values.length - 1, 1),
    height - padY - (value / max) * (height - padY * 2)
  ]);
  const points = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const areaPoints = `${padX},${height - padY} ${points} ${width - padX},${height - padY}`;

  const grid = [0, 0.33, 0.66, 1].map(ratio => svg('line', {
    x1: padX, x2: width - padX,
    y1: padY + ratio * (height - padY * 2),
    y2: padY + ratio * (height - padY * 2),
    stroke: '#E2E3DC', 'stroke-width': 1
  }));

  return el('div', { class: `analytics-line${compact ? ' is-compact' : ''}` }, svg('svg', {
    viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'none'
  }, [
    ...grid,
    svg('polygon', { points: areaPoints, fill }),
    svg('polyline', {
      points, fill: 'none', stroke: color, 'stroke-width': compact ? 2.5 : 3,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    }),
    ...coords.map(([x, y], index) => svg('circle', {
      cx: x, cy: y, r: compact ? 3 : 4, fill: '#fff', stroke: color, 'stroke-width': 2
    }, svg('title', {}, `${labels[index]}：${values[index]}`))),
    ...labels.map((label, index) => svg('text', {
      x: coords[index][0], y: height - 5, 'text-anchor': 'middle',
      fill: '#7A8796', 'font-size': 11
    }, label))
  ]));
}

function monthlyTrend(rows) {
  const counts = countBy(rows, row => String(row.createdAt || '').slice(0, 7));
  const keys = Object.keys(counts).sort().slice(-6);
  return {
    values: keys.map(key => counts[key]),
    labels: keys.map(key => `${Number(key.slice(5))}月`)
  };
}

export async function render() {
  const wrap = el('div', {});
  const slot = el('div', {}, stateBlock({ loading: true, title: '正在汇总多维数据…' }));
  wrap.append(pageHead('数据看板', '项目、成果、经费与审批的多维分析', [
    el('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, '刷新数据')
  ]), slot);

  try {
    const [projects, achievements, expenses, approvals] = await Promise.all([
      api('/projects?pageSize=100', { mock: false }),
      api('/achievements?pageSize=100', { mock: false }),
      api('/funds/expenses?pageSize=100', { mock: false }),
      api('/approvals?pageSize=100', { mock: false })
    ]);

    const projectRows = projects.data || [];
    const achievementRows = achievements.data || [];
    const expenseRows = expenses.data || [];
    const approvalRows = approvals.data || [];

    const statusCodeByLabel = Object.fromEntries(Object.entries(statusLabels).map(([code, label]) => [label, code]));
    const departmentIdByName = projectRows.reduce((map, row) => {
      if (row.departmentName) map[row.departmentName] = row.departmentId;
      return map;
    }, {});
    const decisionCodeByLabel = { '待处理': 'pending', '已通过': 'approved', '已退回': 'returned' };

    const statusRows = toPairs(countBy(projectRows, row => statusLabels[row.status] || row.status || '未分类'));
    const deptRows = toPairs(countBy(projectRows, row => row.departmentName)).slice(0, 6);
    const typeRows = toPairs(countBy(achievementRows, row => row.type)).slice(0, 8);
    const trend = monthlyTrend(approvalRows);
    const approvalRowsData = toPairs(countBy(approvalRows, row =>
      row.decision === 'pending' ? '待处理' : (row.decision === 'approved' ? '已通过' : '已退回')
    ));
    const expenseTotal = expenseRows.reduce((sum, row) => sum + Number(row.amountCents || 0), 0);
    const pendingApprovals = approvalRows.filter(row => row.decision === 'pending').length;
    const activeProjects = projectRows.filter(row => ['active', 'submitted', 'approved'].includes(row.status)).length;
    const closedProjects = projectRows.filter(row => row.status === 'closed').length;
    const departmentCount = new Set(projectRows.map(row => row.departmentId || row.departmentName).filter(Boolean)).size;

    const themes = {
      overall: {
        label: '总体看板', short: '项目情况',
        title: '项目与成果总览',
        lead: `在研项目 ${activeProjects} 个 · 成果登记 ${achievementRows.length} 项 · 累计经费 ${money(expenseTotal)}`,
        tiles: statusRows.slice(0, 8).map(row => ({
          label: row.label, value: row.value,
          icon: statusIcons[statusCodeByLabel[row.label]] || '▦',
          path: `/projects?status=${statusCodeByLabel[row.label] || ''}`,
          tone: 'blue'
        }))
      },
      projects: {
        label: '项目主题', short: '项目情况',
        title: '项目主题看板',
        lead: `项目总数 ${projectRows.length} 个 · 覆盖 ${departmentCount} 个院系 · 已结题 ${closedProjects} 个`,
        tiles: [
          { label: '在研项目', value: activeProjects, icon: '▶', path: '/projects?status=active', tone: 'blue' },
          { label: '已结题', value: closedProjects, icon: '✓', path: '/projects?status=closed', tone: 'teal' },
          ...deptRows.map(row => ({
            label: row.label, value: row.value, icon: '▤',
            path: `/projects?departmentId=${departmentIdByName[row.label] || ''}`, tone: 'gold'
          }))
        ].slice(0, 8)
      },
      achievements: {
        label: '成果主题', short: '成果情况',
        title: '成果主题看板',
        lead: `成果登记 ${achievementRows.length} 项 · 覆盖 ${typeRows.length} 种类型`,
        tiles: typeRows.map(row => ({
          label: row.label, value: row.value, icon: '◆',
          path: `/achievements?type=${encodeURIComponent(row.label)}`, tone: 'teal'
        }))
      },
      funds: {
        label: '经费主题', short: '经费情况',
        title: '经费主题看板',
        lead: `经费申请 ${expenseRows.length} 笔 · 累计金额 ${money(expenseTotal)}`,
        tiles: expenseRows.slice(0, 8).map(row => ({
          label: row.description || '支出申请', value: money(row.amountCents), icon: '¥',
          path: `/funds?keyword=${encodeURIComponent(row.description || '')}`, tone: 'gold'
        }))
      }
    };

    let currentTheme = 'overall';
    const themeTitle = el('div', { class: 'feature-title', text: themes.overall.title });
    const themeLead = el('div', { class: 'feature-lead-text', text: themes.overall.lead });
    const featureShort = el('span', { text: themes.overall.short });
    const tilesHost = el('div', { class: 'analytics-tile-grid' });
    const tabs = el('div', { class: 'analytics-tabs', role: 'tablist' }, Object.entries(themes).map(([key, theme]) => el('button', {
      class: `analytics-tab${key === currentTheme ? ' active' : ''}`,
      type: 'button', role: 'tab', 'aria-selected': key === currentTheme ? 'true' : 'false',
      onclick: () => applyTheme(key)
    }, theme.label)));

    function applyTheme(key) {
      currentTheme = key;
      const theme = themes[key];
      tabs.querySelectorAll('.analytics-tab').forEach(button => {
        const active = button.textContent === theme.label;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      themeTitle.textContent = theme.title;
      themeLead.textContent = theme.lead;
      featureShort.textContent = theme.short;
      tilesHost.replaceChildren(...(theme.tiles.length
        ? theme.tiles.map(tile => miniTile(tile))
        : [el('div', { class: 'analytics-tile-empty', text: '暂无可展示的数据' })]));
    }

    const summaryCard = el('section', { class: 'analytics-hero-card analytics-summary' }, [
      el('div', { class: 'hero-card-head' }, [
        el('span', { class: 'hero-card-title', text: '需求情况' }),
        el('span', { class: 'hero-card-tag', text: '实时汇总' })
      ]),
      el('button', {
        class: 'analytics-summary-lead is-clickable', type: 'button', title: '查看项目列表',
        onclick: () => navigate('/projects')
      }, [
        el('span', { class: 'summary-lead-label', text: '立项项目数 / 项目总数' }),
        el('strong', { class: 'summary-lead-value', text: `${activeProjects}/${projectRows.length}` }),
        el('span', { class: 'summary-lead-hint', text: `成果 ${achievementRows.length} 项 · 覆盖 ${departmentCount} 个院系` })
      ]),
      el('div', { class: 'analytics-summary-grid' }, [
        summaryStat('待审批', pendingApprovals, '需要及时处理', '/approvals?decision=pending', 'orange'),
        summaryStat('成果登记', achievementRows.length, '累计成果', '/achievements', 'teal'),
        summaryStat('经费申请', expenseRows.length, money(expenseTotal), '/funds', 'gold'),
        summaryStat('已结题', closedProjects, '项目收尾', '/projects?status=closed', 'blue')
      ])
    ]);

    const featureCard = el('section', { class: 'analytics-hero-card analytics-feature' }, [
      el('div', { class: 'feature-banner' }, [
        el('span', { class: 'feature-banner-dot' }),
        featureShort,
        el('span', { class: 'feature-banner-year', text: `${new Date().getFullYear()} 年度` })
      ]),
      el('div', { class: 'feature-lead' }, [themeTitle, themeLead]),
      tilesHost
    ]);

    const sideCard = el('aside', { class: 'analytics-side' }, [
      el('div', { class: 'analytics-side-chart' }, [
        el('div', { class: 'side-chart-head' }, [
          el('div', {}, [el('strong', { text: '审批月度趋势' }), el('span', { text: '最近 6 个有记录月份' })]),
          viewButton('/approvals')
        ]),
        lineChart(trend.values, trend.labels, { compact: true, color: '#4A5F7C', fill: 'rgba(74,95,124,.16)' })
      ]),
      el('div', { class: 'analytics-side-chart' }, [
        el('div', { class: 'side-chart-head' }, [
          el('div', {}, [el('strong', { text: '审批处理概览' }), el('span', { text: '点击图例筛选审批记录' })]),
          viewButton('/approvals')
        ]),
        donutBlock(approvalRowsData, '审批状态', item => `/approvals?decision=${decisionCodeByLabel[item.label] || ''}`)
      ])
    ]);

    const board = el('div', { class: 'analytics-board', dataset: { theme: currentTheme } }, [
      el('div', { class: 'analytics-hero-bar' }, [
        el('div', { class: 'analytics-board-mark', text: '总体看板' }),
        tabs,
        el('span', { class: 'analytics-year', text: `${new Date().getFullYear()} 年` })
      ]),
      el('div', { class: 'analytics-hero-grid' }, [summaryCard, featureCard, sideCard]),
      el('div', { class: 'analytics-lower-grid' }, [
        panel('项目状态分布', '点击状态可筛选项目列表',
          barList(statusRows, '#4A5F7C', row => `/projects?status=${statusCodeByLabel[row.label] || ''}`),
          viewButton('/projects')),
        panel('院系项目分布', '点击院系可筛选项目列表',
          barList(deptRows, '#6B7B92', row => `/projects?departmentId=${departmentIdByName[row.label] || ''}`),
          viewButton('/projects')),
        panel('成果类型占比', '点击图例可筛选成果',
          donutBlock(typeRows, '成果类型', item => `/achievements?type=${encodeURIComponent(item.label)}`),
          viewButton('/achievements')),
        panel('经费支出明细', '点击条目可筛选支出申请', el('div', { class: 'analytics-mini-list' },
          expenseRows
            .slice()
            .sort((a, b) => Number(b.amountCents || 0) - Number(a.amountCents || 0))
            .slice(0, 5)
            .map(row => el('div', {
              class: 'analytics-mini-row is-clickable',
              onclick: () => navigate(`/funds?keyword=${encodeURIComponent(row.description || '')}`)
            }, [
              el('span', { text: row.description || '支出申请' }),
              el('strong', { text: money(row.amountCents) })
            ]))
        ), viewButton('/funds'))
      ])
    ]);

    applyTheme('overall');
    slot.replaceChildren(board);
  } catch (error) {
    slot.replaceChildren(stateBlock({ title: '数据看板加载失败', message: error?.message || '请稍后重试。' }));
  }

  return wrap;
}
