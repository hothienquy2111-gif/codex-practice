// Account enrollment is separate from batch authorization. Never persist a seed or OTP.
const instances = new WeakMap();

export function setup(root, client, authorized) {
  instances.get(root)?.();
  const find = selector => root.querySelector(selector);
  const start = find('[data-start]');
  const confirm = find('[data-confirm]');
  const cancel = find('[data-cancel]');
  const panel = find('[data-verification]');
  const qr = find('img');
  const code = find('input');
  const status = find('[role=status]');
  const mfa = client.auth.mfa;
  let timer;
  let factor;
  let closed = false;
  let attempt = 0;
  const active = id => !closed && id === attempt && root.isConnected;

  function clear() {
    ++attempt;
    clearTimeout(timer);
    factor = null;
    code.value = '';
    qr.removeAttribute('src');
    qr.hidden = panel.hidden = true;
    start.hidden = false;
    confirm.disabled = false;
  }

  function dispose() {
    closed = true;
    clear();
    start.onclick = confirm.onclick = cancel.onclick = code.onkeydown = null;
    window.removeEventListener('pagehide', dispose);
    root.hidden = true;
    status.textContent = '';
    delete root.dataset.state;
    instances.delete(root);
  }

  async function current(id) {
    const user = await authorized();
    if (!user || !active(id)) throw Error('SESSION');
    const { data, error } = await mfa.listFactors();
    if (error || !active(id) || !Array.isArray(data?.totp)) throw Error('FACTORS');
    return { user, verified: data.totp.filter(f => f.status === 'verified') };
  }

  function unavailable(id) {
    if (!active(id)) return;
    clear();
    root.dataset.state = 'locked';
    start.disabled = true;
    start.hidden = true;
    status.textContent = 'Không thể xác minh phiên Admin hoặc Authenticator. Hãy mở lại mục này.';
  }

  async function refresh() {
    clear();
    const id = attempt;
    root.dataset.state = 'checking';
    start.disabled = true;
    status.textContent = 'Đang kiểm tra Authenticator…';
    try {
      const { verified } = await current(id);
      if (!active(id)) return;
      const registered = verified.length > 0;
      root.dataset.state = registered ? 'registered' : 'available';
      start.textContent = registered ? 'Xác thực Authenticator' : 'Đăng ký Authenticator';
      status.textContent = registered ? 'Tài khoản đã đăng ký Authenticator.'
        : 'Chưa đăng ký Authenticator. Chỉ quét QR trên thiết bị của bạn. Sau khi xác thực, các phiên khác có thể bị đăng xuất.';
      start.disabled = false;
    } catch { unavailable(id); }
  }

  start.onclick = async () => {
    if (start.disabled || closed) return;
    start.disabled = true;
    const id = ++attempt;
    try {
      const { verified, user } = await current(id);
      if (!active(id)) return;
      factor = verified[0]?.id;
      if (!factor) {
        const { data, error } = await mfa.enroll({ factorType: 'totp', issuer: 'Anh Minh Store' });
        if (!active(id)) return;
        if (error || !data?.id || !data.totp?.qr_code?.startsWith('data:image/svg+xml') ||
            await authorized() !== user || !active(id)) throw Error('ENROLL');
        factor = data.id;
        qr.src = data.totp.qr_code;
        qr.hidden = false;
      }
      start.hidden = true;
      panel.hidden = false;
      root.dataset.state = 'challenge';
      status.textContent = qr.hidden ? 'Nhập mã 6 chữ số từ ứng dụng.'
        : 'Quét QR bằng Authenticator rồi nhập mã 6 chữ số. Không chia sẻ mã QR.';
      timer = setTimeout(refresh, 180000);
      code.focus();
    } catch { unavailable(id); }
  };

  confirm.onclick = async () => {
    const otp = code.value.trim();
    code.value = '';
    if (closed || confirm.disabled || !factor) return;
    if (!/^\d{6}$/.test(otp)) {
      status.textContent = 'Mã cần đủ 6 chữ số.';
      return;
    }
    const id = attempt;
    confirm.disabled = true;
    try {
      const user = await authorized();
      if (!active(id) || !user) throw Error('SESSION');
      const { error, data } = await mfa.challengeAndVerify({ factorId: factor, code: otp });
      if (!active(id)) return;
      if (error) {
        status.textContent = 'Không xác thực được. Kiểm tra mã hoặc thử lại sau.';
        confirm.disabled = false;
        code.focus();
        return;
      }
      if (data?.user?.id !== user) throw Error('SESSION');
      const result = await current(id);
      if (!active(id) || result.user !== user || !result.verified.some(f => f.id === factor)) throw Error('FACTOR');
      clear();
      root.dataset.state = 'verified';
      status.textContent = 'Đã xác thực Authenticator. Chưa có lô nào được duyệt qua thao tác này.';
      start.textContent = 'Xác thực Authenticator';
      start.disabled = false;
    } catch { unavailable(id); }
  };
  code.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); confirm.click(); }
  };
  cancel.onclick = refresh;
  window.addEventListener('pagehide', dispose);
  instances.set(root, dispose);
  root.hidden = false;
  refresh();
  return dispose;
}
