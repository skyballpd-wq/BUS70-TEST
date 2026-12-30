// The service owns office, role and session scope. Never persist a staff code in the app.
(function (global) {
  'use strict';
  const offices = { CH: '춘의', GG: '고강' };
  const roles = { manager: '소장', center: '정비' };
  const validCode = value => typeof value === 'string' && /^[0-9A-F]{32}$/.test(value);
  const style = `
    #busStaff {width:min(460px,94vw);max-width:94vw;max-height:89vh;max-height:89dvh;padding:0;border:0;border-radius:16px;margin:auto;
      background:white;color:#163348;overflow:auto;overscroll-behavior:contain;word-break:keep-all;overflow-wrap:anywhere;font:16px/1.5 system-ui,sans-serif}
    #busStaff::backdrop {background:#102a40a8}
    #busStaff:not([open]),#busStaff [hidden]{display:none!important}
    #busStaff>div,#busStaff form {display:grid;gap:12px;min-width:0}
    #busStaff>div {padding:16px}
    #busStaff .bs-row {display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap}
    #busStaff .bs-row label {flex:1;min-width:92px}
    #busStaff h2,#busStaff h3,#busStaff p,#busStaff label {margin:0;color:inherit}
    #busStaff h2 {font-size:20px}
    #busStaff h3 {font-size:16px}
    #busStaff p,#busStaff label {font-size:14px}
    #busStaff label {display:block;font-weight:650}
    #busStaff :is(button,select,input) {box-sizing:border-box;min-width:0;max-width:100%;height:auto;min-height:44px;margin:0;padding:9px 12px;
      border-radius:9px;border:1px solid #b6c9d3;background:white;color:#103750;font:inherit;font-size:16px;box-shadow:none}
    #busStaff :is(select,input) {width:100%;margin-top:4px}
    #busStaff input[type=checkbox] {width:21px;min-height:21px;vertical-align:middle;margin:0 5px 0 0;accent-color:#006d68}
    #busStaff button {width:auto;cursor:pointer;font-size:14px;font-weight:700}
    #busStaff button[type=submit] {background:#006d68;color:white;border:0;font-size:16px}
    #busStaff button[data-revoke] {color:#a13420}
    #busStaff :disabled {opacity:.62;cursor:default}
    #busStaff [role=status]:not(:empty),#busStaff [data-secret] {border-radius:9px;background:#edf6f7;padding:12px}
    #busStaff [role=status]:empty {display:none}
    #busStaff code {display:block;color:#00615c;font:bold 18px/1.5 monospace;user-select:all;margin:8px 0}
    #busStaff article {padding:12px 0;border-top:1px solid #dae5eb}
    #busStaff :focus-visible {outline:3px solid #24829c;outline-offset:2px}
    @media print {#busStaff,#busStaff::backdrop {display:none!important}}
  `;

  function create({ button, adminButton, request, open }) {
    let active = null, allowed = false;
    function dismiss() {
      if (!active) return;
      const { dialog, clear } = active;
      active = null;
      clear();
      dialog.querySelectorAll('input').forEach(input => { input.value = ''; input.checked = false; });
      if (dialog.open) dialog.close();
      dialog.replaceChildren();
      dialog.remove();
    }
    function show(master) {
      if (active || master && !allowed) return;
      const dialog = document.createElement('dialog');
      dialog.id = 'busStaff';
      dialog.setAttribute('aria-labelledby', 'busStaffTitle');
      // Only literal templates go through HTML. Every service-provided string is text or an input value.
      dialog.innerHTML = `<style>${style}</style><div>
        <div class="bs-row"><h2 id="busStaffTitle"></h2><button type="button" data-close>닫기</button></div>
        <p role="status" aria-live="polite"></p><div data-secret hidden></div>
        <form autocomplete="off"></form><div data-directory hidden></div></div>`;
      const get = selector => dialog.querySelector(selector);
      const form = get('form'), status = get('[role=status]'), secret = get('[data-secret]');
      const directory = get('[data-directory]');
      let timer, pending = false, selected = null, current = [];
      const live = () => active?.dialog === dialog && dialog.open && (!master || allowed);
      function clear() {
        clearTimeout(timer);
        secret.hidden = true;
        secret.replaceChildren();
      }
      active = { dialog, clear, master };
      get('#busStaffTitle').textContent = master ? '영업소 직원 관리' : '소장 · 정비 로그인';
      get('[data-close]').onclick = dismiss;
      dialog.oncancel = event => { event.preventDefault(); dismiss(); };
      dialog.onclose = () => { if (active?.dialog === dialog) dismiss(); };
      function action(label, run) {
        const el = document.createElement('button');
        el.type = 'button';
        el.textContent = label;
        el.onclick = () => { if (live() && !pending) run(); };
        return el;
      }
      function reveal(code, target, until) {
        const label = document.createElement('strong'), output = document.createElement('code');
        label.textContent = target + ' · 일회용 코드';
        output.textContent = code;
        const note = document.createElement('p');
        note.textContent = '발급 후 10분 안에 한 번만 사용합니다. 본인에게 직접 보여 주세요. 창을 닫으면 다시 볼 수 없습니다.';
        const copy = action('코드 복사', async () => {
          if (!secret.contains(output)) return;
          try {
            await navigator.clipboard.writeText(output.textContent);
            if (live() && secret.contains(output)) note.textContent = '복사했습니다. 본인만 사용하고 사용 후 클립보드에서 지워 주세요.';
          } catch (_) {
            if (live() && secret.contains(output)) note.textContent = '코드를 길게 눌러 직접 복사해 주세요.';
          }
        });
        secret.replaceChildren(label, output, note, copy, action('코드 지우기', clear));
        secret.hidden = false;
        timer = setTimeout(clear, Math.max(0, until - Date.now()));
      }
      function choose(row) {
        selected = row;
        const { officeCode, role, name, verified } = form.elements;
        officeCode.disabled = role.disabled = name.disabled = !!row;
        officeCode.value = row?.officeCode || '';
        role.value = row?.role || '';
        name.value = row?.name || '';
        verified.checked = false;
        get('[data-cancel]').hidden = !row;
        get('[type=submit]').textContent = row ? '선택한 직원 코드 재발급' : '신규 직원 코드 발급';
        clear();
      }
      const title = row => [offices[row.officeCode], roles[row.role], row.name, row.staffKey].join(' · ');
      const matches = (a,b) => a.officeCode === b.officeCode && a.role === b.role && a.name === b.name;
      function render(staff) {
        choose(null);
        current = staff.filter(row => row && Object.hasOwn(offices, row.officeCode) && Object.hasOwn(roles, row.role)
          && typeof row.name === 'string' && row.name.trim() && typeof row.staffKey === 'string' && row.staffKey.trim()
          && ['대기','인증','해제'].includes(row.status));
        const heading = document.createElement('h3');
        heading.textContent = '등록 직원 ' + current.length + '명';
        directory.replaceChildren(heading);
        for (const row of current) {
          const item = document.createElement('article'), info = document.createElement('strong');
          info.textContent = title(row) + ' · ' + row.status;
          item.className = 'bs-row';
          item.append(info, action('재발급', () => {
            choose(row);
            status.textContent = row.staffKey + ' 직원의 소속과 직무를 다시 확인해 주세요.';
            dialog.scrollTop = 0;
            form.elements.verified.focus();
          }));
          if (row.status !== '해제') {
            const revoke = action('해제', () => {
              if (global.confirm(title(row) + ' 직원의 접근 권한을 해제하시겠습니까?')) send('revoke', row);
            });
            revoke.dataset.revoke = '';
            item.append(revoke);
          }
          directory.append(item);
        }
        directory.hidden = form.hidden = false;
      }
      async function send(op, values = {}) {
        if (!live() || pending) return;
        const until = Date.now() + 600000;
        clear();
        pending = true;
        const controls = [...dialog.querySelectorAll('form :enabled,article button')];
        controls.forEach(el => { el.disabled = true; });
        status.textContent = '확인하고 있습니다.';
        const body = master ? { action:'session', operation:'staffAdmin37', op }
          : { action:'loginSecure', operation:'staff37', code:values.code };
        if (master && op !== 'list') {
          const { officeCode, role, name, staffKey } = values;
          Object.assign(body, { officeCode, role, name, staffKey, verified:true });
        }
        let result;
        try { result = await request(body); } catch (_) { /* Do not show request data or internal errors. */ }
        if (!live()) return;
        pending = false;
        controls.forEach(el => { el.disabled = false; });
        if (result?.ok !== true) {
          status.textContent = result?.message || '요청 결과를 확인할 수 없습니다. 창을 닫고 다시 확인해 주세요.';
          if (master && !result) form.hidden = directory.hidden = true;
          return;
        }
        if (!master) {
          if (!Object.hasOwn(roles, result.role) || !result.office || !result.name || !['A','B'].includes(result.shift)
              || typeof result.token !== 'string' || !result.token.trim()) {
            status.textContent = '직원 인증 정보를 확인할 수 없습니다.';
            return;
          }
          dismiss();
          open(result);
          return;
        }
        if (!Array.isArray(result.staff)) {
          form.hidden = directory.hidden = true;
          status.textContent = '직원 목록을 다시 확인해 주세요.';
          return;
        }
        render(result.staff);
        status.textContent = op === 'revoke' ? '접근 권한을 해제했습니다.' : '';
        if (op === 'issue') {
          const key = values.staffKey || result.staffKey;
          const rows = current.filter(row => matches(row,values) && (!key || key === row.staffKey));
          if (rows.length === 1 && validCode(result.code) && until > Date.now()) reveal(result.code, title(rows[0]), until);
          else status.textContent = '발급 대상과 코드를 확인할 수 없습니다. 등록 상태를 확인해 주세요.';
        }
        dialog.scrollTop = 0;
      }
      if (master) {
        form.hidden = true;
        form.innerHTML = `<div class="bs-row">
          <label>영업소<select name="officeCode" required><option value="">선택</option><option value="CH">춘의</option><option value="GG">고강</option></select></label>
          <label>직무<select name="role" required><option value="">선택</option><option value="manager">소장</option><option value="center">정비</option></select></label></div>
          <label>성명<input name="name" required maxlength="40"></label>
          <label><input name="verified" type="checkbox" required>본인과 소속·직무를 대면 확인했습니다</label>
          <button type="submit">신규 직원 코드 발급</button><button type="button" data-cancel hidden>재발급 취소</button>`;
        get('[data-cancel]').onclick = () => { choose(null); status.textContent = ''; };
        form.onsubmit = event => {
          event.preventDefault();
          const { officeCode, role, name, verified } = form.elements;
          const row = selected || { officeCode:officeCode.value, role:role.value, name:name.value.trim(), staffKey:'' };
          if (pending || !verified.checked || !row.name || !Object.hasOwn(offices,row.officeCode) || !Object.hasOwn(roles,row.role)) return;
          if (!selected && current.some(s => matches(s,row))) {
            status.textContent = '등록된 직원입니다. 아래 목록에서 재발급을 선택해 주세요.';
            return;
          }
          verified.checked = false;
          send('issue', row);
        };
      } else {
        form.innerHTML = `<p>춘의 · 고강 영업소의 소장과 정비 직원은 관리자가 본인에게 발급한 코드로 로그인합니다. 소속과 직무는 자동 확인합니다.</p>
          <label>일회용 코드<input type="password" name="code" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required placeholder="32자리 코드 붙여넣기" autofocus></label>
          <p>발급 후 10분 이내에 한 번만 사용할 수 있습니다.</p><button type="submit">로그인</button>`;
        form.onsubmit = event => {
          event.preventDefault();
          const input = form.elements.code, code = input.value.trim().toUpperCase();
          if (!validCode(code)) {
            status.textContent = '숫자와 영문 A~F로 된 32자리 코드를 확인해 주세요.';
            return;
          }
          input.value = '';
          send('login', { code });
        };
      }
      document.body.append(dialog);
      dialog.showModal();
      if (master) send('list');
    }
    function admin(enabled) {
      allowed = enabled === true;
      adminButton.hidden = !allowed;
      if (!allowed && active?.master) dismiss();
    }
    button.onclick = () => show(false);
    adminButton.onclick = () => show(true);
    admin(false);
    global.addEventListener('pagehide', dismiss);
    return { admin, reset() { dismiss(); admin(false); } };
  }
  global.BusStaff = { create };
})(window);
