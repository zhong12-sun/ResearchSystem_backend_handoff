export const API_BASE = '/index.php?path=/api/v1';

export class ApiError extends Error {
  constructor(code, message, status = 0, fields = {}) {
    super(message || '请求失败');
    this.name = 'ApiError';
    this.code = code || 'UNKNOWN_ERROR';
    this.status = status;
    this.fields = fields || {};
  }
}

let csrfToken = '';
let mockAdapter = null;

export function setMockAdapter(adapter) { mockAdapter = adapter; }
export function getCsrfToken() { return csrfToken; }
export function setCsrfToken(token) { csrfToken = token || ''; }

function signalUnauthorized() {
  window.dispatchEvent(new CustomEvent('auth:unauthorized'));
}

export async function fetchCsrf() {
  let res;
  try {
    res = await fetch(`${API_BASE}/csrf`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  } catch {
    throw new ApiError('NETWORK_ERROR', '无法连接后端服务，请先启动 PHP 开发服务器。', 0);
  }
  let json;
  try { json = await res.json(); } catch { throw new ApiError('INVALID_RESPONSE', 'CSRF 接口响应格式错误。', res.status); }
  if (!res.ok || !json.data?.csrfToken) {
    throw new ApiError(json.error?.code || 'CSRF_FAILED', json.error?.message || '无法获取 CSRF Token。', res.status);
  }
  csrfToken = json.data.csrfToken;
  return csrfToken;
}

export async function api(path, { method = 'GET', body, mock = false, signal } = {}) {
  const verb = method.toUpperCase();
  if (mock) {
    if (!mockAdapter) throw new ApiError('MOCK_UNAVAILABLE', '演示数据适配器未加载。', 0);
    return mockAdapter(path, verb, body);
  }

  const headers = { Accept: 'application/json' };
  const isWrite = !['GET', 'HEAD'].includes(verb);
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (isWrite) headers['X-CSRF-Token'] = csrfToken;

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: verb, headers, credentials: 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined, signal
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('NETWORK_ERROR', '无法连接后端服务，请检查服务是否已启动。', 0);
  }

  let json;
  try { json = await res.json(); } catch { throw new ApiError('INVALID_RESPONSE', '服务器响应不是有效 JSON。', res.status); }
  if (!res.ok) {
    const err = json.error || {};
    if (res.status === 401) signalUnauthorized();
    throw new ApiError(err.code || 'HTTP_ERROR', err.message || `请求失败（${res.status}）`, res.status, err.fields || {});
  }
  return json;
}
