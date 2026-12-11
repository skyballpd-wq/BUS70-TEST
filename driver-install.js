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
      byId('Title').textContent = '어떻게 이용하시겠어요?';
      byId('Help').textContent = android
        ? '웹은 배차·시간표를 보고 운행 화면이 열려 있는 동안 GPS를 기록합니다. 설치 앱은 화면을 꺼도 GPS 기록과 예약 알람을 사용할 수 있습니다.'
        : '웹으로 배차·시간표를 볼 수 있습니다. 홈 화면에 추가하면 아이콘으로 바로 열립니다. 두 방식 모두 운행 화면이 열려 있는 동안 GPS를 기록합니다.';
      get.textContent = android ? '안드로이드 앱 설치' : '홈 화면 추가 안내';
      get.hidden = false;
      dialog.classList.toggle('inline-guide', !manual);
      if (manual) dialog.showModal();
      else dialog.show();
      try { localStorage.setItem('bus70.install.shown.' + owner, '1'); } catch (ignore) {}
    }

    open.onclick = () => show(true);
    byId('Close').onclick = () => dialog.close();
    dialog.addEventListener('close', () => { if (!dialog.open) release(); });

    get.onclick = async () => {
      if (!owner || !dialog.open || get.disabled) return;
      if (os === 'ios') {
        status.textContent = 'Safari에서 공유 → 홈 화면에 추가 → 추가를 누르세요.';
        return;
      }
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
        status.textContent = '다운로드 목록에서 ' + result.filename + '를 열고 ‘설치’ 또는 ‘업데이트’를 누르세요. 설치 권한을 묻는 경우 이 파일을 받은 브라우저에 허용하세요.';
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
