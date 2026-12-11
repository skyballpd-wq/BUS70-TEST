/* Installation is offered only after the server confirms a driver session.
   Keep the downloaded APK in memory for this dialog and never cache credentials. */
(function (root) {
  'use strict';

  function platform() {
    const nav = root.navigator;
    if (/Android/i.test(nav.userAgent)) return 'android';
    if (/iPhone|iPad|iPod/i.test(nav.userAgent) ||
        (/Macintosh/i.test(nav.userAgent) && nav.maxTouchPoints > 1)) {
      if (nav.standalone || root.matchMedia?.('(display-mode: standalone)').matches) return '';
      return 'ios';
    }
    return '';
  }

  function init({native, download}) {
    const byId = id => document.getElementById('driverInstall' + id);
    const dialog = byId('Dialog'), open = byId('Open'), get = byId('Get');
    const retry = byId('Retry'), status = byId('Status');
    let generation = 0, url = '', owner = '', os = '';

    function release() {
      ++generation;
      if (url) URL.revokeObjectURL(url);
      url = '';
      retry.removeAttribute('href');
      retry.hidden = true;
      status.textContent = '';
      get.disabled = false;
    }

    function reset() {
      owner = os = '';
      if (dialog.open) dialog.close();
      release();
      open.hidden = true;
    }

    function show(manual = false) {
      if (!owner) return;
      if (dialog.open) {
        if (!manual || !dialog.classList.contains('inline-guide')) return;
        dialog.close();
        release();
      }
      const android = os === 'android';
      byId('Title').textContent = android ? '안드로이드 운행 앱 설치' : 'iPhone·iPad 홈 화면에 추가';
      byId('Help').textContent = android
        ? '화면을 잠그거나 다른 앱을 사용할 때도 GPS를 기록하려면 운행 앱을 설치하세요. 받은 APK를 열고 설치 또는 업데이트를 눌러 주세요. 설치 권한을 묻는 경우 이 파일을 받은 브라우저에 허용하세요.'
        : 'Safari에서 이 페이지를 열고 공유 → 홈 화면에 추가 → 추가를 눌러 주세요. 홈 화면 웹앱은 화면을 보는 동안 GPS를 기록합니다.';
      get.hidden = !android;
      dialog.classList.toggle('inline-guide', !manual);
      if (manual) dialog.showModal();
      else dialog.show();
      try { localStorage.setItem('bus70.install.shown.' + owner, '1'); } catch (ignore) {}
    }

    open.onclick = () => show(true);
    byId('Close').onclick = () => dialog.close();
    dialog.addEventListener('close', () => { if (!dialog.open) release(); });

    get.onclick = async () => {
      if (!owner || os !== 'android' || !dialog.open || get.disabled) return;
      release();
      const request = generation;
      const current = () => request === generation && !!owner && dialog.open;
      get.disabled = true;
      status.textContent = '서명된 설치 파일을 준비하고 있습니다…';
      try {
        const result = await download();
        if (!current()) return;
        if (!result.ok || typeof result.apkBase64 !== 'string' ||
            !/^BUS70-v[1-9]\d*\.apk$/.test(result.filename) ||
            !Number.isSafeInteger(result.size) || result.size <= 0 ||
            result.apkBase64.length !== 4 * Math.ceil(result.size / 3)) {
          throw new Error(result.error === 'AUTH_REQUIRED' ? 'expired' : 'unavailable');
        }
        const raw = Uint8Array.from(atob(result.apkBase64), c => c.charCodeAt(0));
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', raw));
        const digest = Array.from(hash, n => n.toString(16).padStart(2, '0')).join('');
        if (!current()) return;
        if (raw.length !== result.size || digest !== result.sha256) throw new Error('integrity');
        url = URL.createObjectURL(new Blob([raw], {type:'application/vnd.android.package-archive'}));
        retry.href = url;
        retry.download = result.filename;
        retry.hidden = false;
        retry.click();
        status.textContent = '다운로드 목록에서 ' + result.filename + '를 열어 설치하세요. 다운로드가 시작되지 않으면 아래 링크를 눌러 주세요.';
        get.hidden = true;
      } catch (error) {
        if (current()) status.textContent = error.message === 'expired'
          ? '로그인이 만료되었습니다. 다시 로그인한 후 설치해 주세요.'
          : '설치 파일을 받을 수 없습니다. 다시 시도하거나 웹으로 계속하세요.';
      } finally {
        if (current()) get.disabled = false;
      }
    };

    function start(driverId) {
      reset();
      if (!driverId || native() || typeof dialog.showModal !== 'function') return;
      os = platform();
      if (!os) return;
      owner = driverId;
      open.hidden = false;
      try {
        if (localStorage.getItem('bus70.install.shown.' + owner) === '1') return;
      } catch (ignore) {}
      show();
    }
    return {start,reset};
  }
  root.Bus70DriverInstall = {init};
})(window);
