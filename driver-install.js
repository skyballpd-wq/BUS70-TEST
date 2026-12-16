/* Installation choices only after server verification. Account/role preferences are local.
   The existing session API alone can release the signed Android driver package. */
(function (root) {
  'use strict';

  let promptEvent = null, installed = false, refresh = () => {};
  root.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); promptEvent = e; refresh();
  });
  root.addEventListener('appinstalled', () => {
    promptEvent = null; installed = true; refresh();
  });
  function platform(){
    const {userAgent:ua,maxTouchPoints:touch} = root.navigator;
    if (/Android/i.test(ua)) return 'Android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1)) return 'iOS';
    if (/Windows/i.test(ua)) return 'Windows';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'macOS';
    return 'PC';
  }
  const standalone = () => installed || root.navigator.standalone || root.matchMedia?.('(display-mode: standalone)').matches;
  function init({native, download}) {
    const byId = id => document.getElementById('driverInstall' + id);
    const dialog = byId('Dialog'), open = byId('Open'), get = byId('Get');
    const retry = byId('Retry'), status = byId('Status');
    const menu = byId('Menu'), pwa = byId('Pwa'), tour = byId('Tour');
    let role = '', canGet = false;
    const key = () => 'bus70.onboard.8925.' + JSON.stringify([owner,role,os]);
    function remember(choice) {
      if (owner) try { localStorage.setItem(key(),choice); } catch (_) {}
    }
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
      open.hidden = menu.hidden = pwa.hidden = true;
      canGet = false; role = '';
    }

    function show(manual = false) {
      if (!owner) return;
      if (dialog.open) {
        if (!manual || !dialog.classList.contains('inline-guide')) return;
        dialog.close();
        release();
      }
      const ios = os === 'iOS';
      const label = {MANAGER:'소장',MASTER:'마스터',CENTER:'정비소'}[role] || (role?'관리자':'기사');
      const device = os === 'iOS' ? 'iPhone · iPad' : os;
      byId('Title').textContent = device + ' · ' + label + ' 이용 방식';
      byId('Help').textContent = canGet
        ? '웹에서 바로 이용하거나 승인 기사 전용 앱을 받을 수 있습니다. 다운로드 후 기기에서 설치를 확인하세요.'
        : ios ? '웹을 계속 사용하거나 Safari에서 홈 화면에 추가하세요. 잠금 상태에서 위치 기록이 지속되지 않을 수 있습니다.'
        : '설치 없이 웹을 이용하거나 지원 브라우저에서 웹 앱을 설치하세요. 공용 PC에서는 자동 진입을 해제하고 업무 후 로그아웃하세요.';
      tour.href = 'https://sosin-bus70.modest-calf-5388.chatgpt.site/#' + (role?'manager':'dispatch');
      get.textContent = canGet?'안드로이드 앱 설치':ios?'홈 화면 추가 안내':'웹 앱 설치 안내';
      get.hidden = false;
      dialog.classList.toggle('inline-guide', !manual);
      if (manual) dialog.showModal();
      else dialog.show();
      refresh();
    }

    refresh = () => {
      const supported = !!owner && os!=='iOS' && !standalone() && !!promptEvent;
      pwa.hidden = !supported;
      if (!canGet && os !== 'iOS') get.hidden = supported;
      if (installed && owner && dialog.open) {
        remember('installed'); status.textContent = '웹 앱 설치가 완료되었습니다. 앱을 열고 기존 계정을 이용하세요.';
        get.hidden = !canGet;
      }
    };
    open.onclick = menu.onclick = () => show(true);
    byId('Close').onclick = () => {remember('web');dialog.close()};
    pwa.onclick = async () => {
      if (!owner || !dialog.open || pwa.hidden || !promptEvent || standalone()) return;
      const ev = promptEvent, request = generation;
      promptEvent = null; refresh();
      try {
        const outcome = await ev.prompt() || await ev.userChoice;
        if (!owner || generation!==request || !dialog.open || installed) return;
        if (outcome?.outcome === 'accepted') {
          remember('pwa'); status.textContent = '설치를 요청했습니다. 기기의 완료 안내를 확인하세요.';
        } else status.textContent = '설치를 취소했습니다. 웹에서 계속 이용할 수 있습니다.';
      } catch (_) {
        if (owner && generation===request && dialog.open && !installed) status.textContent='브라우저의 설치 메뉴를 확인하거나 웹에서 계속하세요.';
      }
    };
    dialog.addEventListener('close', () => { if (!dialog.open) release(); });

    get.onclick = async () => {
      if (!owner || !dialog.open || get.disabled) return;
      if (!canGet) {
        status.textContent = os==='iOS'
          ? 'Safari에서 공유 메뉴를 열고 홈 화면에 추가를 선택하세요. 웹 앱으로 열기가 보이면 켠 뒤 추가를 누르세요.'
          : os==='Android' ? 'Chrome 메뉴에서 홈 화면에 추가 또는 앱 설치를 선택하세요. 항목이 없으면 웹으로 계속하세요.'
          : os==='macOS' ? 'Safari의 파일 메뉴에서 Dock에 추가를 선택하거나 Chrome의 설치 메뉴를 이용하세요. 항목이 없으면 웹으로 계속하세요.'
          : 'Chrome 또는 Edge의 주소창이나 메뉴에서 앱 설치를 선택하세요. 항목이 없으면 웹으로 계속하세요.';
        remember('instructions');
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
        remember('download');
        status.textContent = '다운로드 목록에서 ' + result.filename + '를 열고 ‘설치’ 또는 ‘업데이트’를 누르세요. 기기에서 차단되거나 출처가 의심되면 중단하고 웹으로 계속하세요.';
        get.hidden = true;
      } catch (error) {
        if (current()) status.textContent = error.message === 'expired'
          ? '로그인이 만료되었습니다. 다시 로그인한 후 설치해 주세요.'
          : '설치 파일을 받을 수 없습니다. 다시 시도하거나 웹으로 계속하세요.';
      } finally {
        if (current()) get.disabled = false;
      }
    };

    function start(driverId, verifiedRole='') {
      reset();
      if (!driverId || native() || typeof dialog.showModal !== 'function') return;
      os = platform();
      owner = driverId; role = verifiedRole;
      canGet = os==='Android' && !role;
      if (standalone() && !canGet) return;
      menu.hidden = false; open.hidden = !!role;
      try { if (localStorage.getItem(key())) return; } catch (_) {}
      show();
    }
    return {start,reset};
  }
  root.Bus70DriverInstall = {init};
})(window);
