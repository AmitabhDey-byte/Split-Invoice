export class RequestError extends Error {
  constructor(response, body) {
    super(body.error || 'The request could not finish. Try again shortly.');
    this.status = response.status;
    this.code = body.code;
    this.requestId = body.requestId || response.headers.get('x-request-id');
  }
}

export async function request(path, { method = 'GET', body, token, signal } = {}) {
  const headers = { 'X-Split-Request': '1' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`/api${path}`, {
    method,
    headers,
    signal,
    body: JSON.stringify(body),
    credentials: 'same-origin',
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new RequestError(response, data);
  return data;
}
