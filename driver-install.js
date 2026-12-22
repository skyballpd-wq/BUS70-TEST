/* Installation choices only after server verification. Account/role preferences are local.
   The existing session API alone can release the signed Android driver package. */
(function (root) {
  'use strict';

  // Leave blank until a reviewed, distributable App Store listing exists.
  // No invitation codes, signed files, URL parameters or account fields here.
  const reviewedStoreLink = '';
  function storeLink(value) {
    return typeof value === 'string' && /^https:\/\/apps\.apple\.com\/(?:kr\/)?app\/(?:[A-Za-z0-9%_-]+\/)?id[1-9][0-9]{5,14}$/.test(value)
      && !/[\r\n]/.test(value) ? value : '';
  }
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
  function installApplePanel(native) {
    if (platform()!=='iOS' || native() || !document.createElement) return;
    const hint = document.getElementById('iosInstallHint');
    if (!hint || !hint.parentNode || document.getElementById('iosHomeReady')) return;
    const panel=document.createElement('details');
    const make=(tag,content)=>{const el=document.createElement(tag);el.textContent=content;return el;};
    const ready=make('p','BUS70 홈 화면 웹 앱을 열었습니다. 기존 계정으로 로그인하세요. 잠금 중 GPS와 예약 알림은 지원하지 않습니다.');
    ready.id='iosHomeReady'; ready.hidden=!standalone(); ready.className='hint';
    panel.className='hint'; panel.id=hint.id; panel.hidden=!!standalone();
    for(const el of [ready,panel])el.style.cssText='line-height:1.55;color:#194b59;padding:9px 12px;border-radius:10px;background:#eef8f8;overflow-wrap:anywhere';
    const summary=make('summary','iPhone · iPad에서 BUS70 홈 화면에 추가');
    summary.style.cssText='cursor:pointer;font-weight:700;padding:5px 0';
    const steps=document.createElement('ol'); steps.style.cssText='padding-left:1.4em;margin:8px 0';
    for(const line of [
      'Safari에서 이 로그인 화면을 엽니다. 카카오톡 안이라면 Safari로 다시 여세요.',
      '공유(위쪽 화살표) → 홈 화면에 추가를 누르세요. 안 보이면 목록 아래 동작 편집을 확인하세요.',
      '웹 앱으로 열기가 보이면 켠 뒤 추가하세요. 홈 화면에서 아이콘을 열고 기존 계정으로 로그인하세요.'
    ])steps.append(make('li',line));
    const guide=make('a','아이폰 설치 안내서 PDF');
    guide.href='https://sosin.win/BUS70-iPhone.pdf';guide.target='_blank';guide.rel='noopener noreferrer';
    guide.style.cssText='display:block;padding:10px 0';
    panel.append(summary,steps,make('span','화면 잠금 중 GPS 기록과 예약 알림은 지원하지 않습니다. 정차 중 설정하세요.'),guide);
    hint.replaceWith(panel,ready);
    const retry=document.getElementById('driverInstallRetry');
    if(retry){
      const ios=make('a','iPhone 기사 앱 받기');
      ios.id='driverInstallIos';ios.hidden=true;ios.target='_blank';ios.rel='noopener noreferrer';
      retry.before(ios);
    }
  }
  function validRelease(data) {
    return data?.ok === true && Number.isSafeInteger(data.versionCode) && data.versionCode >= 102 &&
      data.versionCode <= 2100000000 && data.filename === 'BUS70-v'+data.versionCode+'.apk' &&
      Number.isSafeInteger(data.size) && data.size > 0 && data.size <= 16777216 &&
      typeof data.sha256 === 'string' && /^[0-9a-f]{64}$/.test(data.sha256);
  }
  function init({native, android=()=>false, info, download}) {
    installApplePanel(native);
    const byId = id => document.getElementById('driverInstall' + id);
    const dialog = byId('Dialog'), open = byId('Open'), get = byId('Get');
    const retry = byId('Retry'), status = byId('Status');
    const menu = byId('Menu'), pwa = byId('Pwa'), tour = byId('Tour');
    const external = byId('External'), close = byId('Close');
    let role = '', canGet = false, inApp = false, appVersion = 0, latest = null;
    let viewed = 0, lookup = 0, pending = false, offered = false, dismissed = false;
    const latestKey = () => key()+'.release';
    const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    function forgetLink(){
      if (external) { external.hidden = true; external.removeAttribute('href'); }
    }
    const iosLink = byId('Ios');
    if (status && status.style) status.style.whiteSpace='pre-line';
    function releaseStoreLink() {
      if (!iosLink) return;
      iosLink.hidden=true; iosLink.removeAttribute('href');
    }
    const key = () => 'bus70.onboard.8925.' + JSON.stringify([owner,role,os]);
    function remember(choice) {
      if (!owner || inApp) return;
      try {
        localStorage.setItem(key(),choice);
        if (canGet && viewed) localStorage.setItem(latestKey(),String(viewed));
      } catch (_) {}
    }
    let generation = 0, url = '', owner = '', os = '';

    function release() {
      ++generation;
      forgetLink();
      releaseStoreLink();
      if (url) URL.revokeObjectURL(url);
      url = '';
      retry.removeAttribute('href');
      retry.hidden = true;
      status.textContent = '';
      get.disabled = false;
    }

    function reset() {
      ++lookup;
      owner = os = '';
      latest = null; viewed = appVersion = 0; inApp = pending = dismissed = offered = false;
      menu.textContent = '설치 안내'; close.textContent = '웹으로 계속';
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
      dialog.classList.toggle('release-ready',false);
      const ios = os === 'iOS';
      const home = ios && !!standalone();
      const href = ios && !role && storeLink(reviewedStoreLink);
      releaseStoreLink();
      if (iosLink && href) { iosLink.href=href; iosLink.hidden=false; }
      const label = {MANAGER:'소장',MASTER:'마스터',CENTER:'정비소'}[role] || (role?'관리자':'기사');
      const device = os === 'iOS' ? 'iPhone · iPad' : os;
      byId('Title').textContent = device + ' · ' + label + ' 이용 방식';
      byId('Help').textContent = canGet
        ? '웹에서 바로 이용하거나 승인 기사 전용 앱을 받을 수 있습니다. 다운로드 후 기기에서 설치를 확인하세요.'
        : ios ? (home ? '홈 화면 웹 앱으로 실행 중입니다.' : 'Safari에서 이 운행 화면을 홈 화면에 추가할 수 있습니다.') +
          ' 화면 잠금 중 GPS 자동기록과 예약 알림은 지원하지 않습니다.' +
          (!role && !href ? ' iPhone 전용 앱은 배포 준비 중입니다.' : '')
        : '설치 없이 웹을 이용하거나 지원 브라우저에서 웹 앱을 설치하세요. 공용 PC에서는 자동 진입을 해제하고 업무 후 로그아웃하세요.';
      tour.href = 'https://sosin.win/#' + (role?'manager':'dispatch');
      get.textContent = canGet?'안드로이드 앱 설치':home?'설치 후 점검':ios?'홈 화면 추가 안내':'웹 앱 설치 안내';
      get.hidden = false;
      if (canGet) describeRelease();
      dialog.classList.toggle('inline-guide', !manual);
      if (manual) dialog.showModal();
      else dialog.show();
      refresh();
    }

    function describeRelease() {
      forgetLink();
      dialog.classList.toggle('release-ready', !!latest);
      const title=byId('Title'), help=byId('Help');
      close.textContent=inApp?'나중에':'웹으로 계속';
      get.hidden=false; get.disabled=pending;
      if (!latest) {
        title.textContent='기사 앱 설치 · 업데이트';
        help.textContent=pending?'최신 버전을 확인하고 있습니다.':'최신 버전을 확인하지 못했습니다. 운행 화면은 계속 사용할 수 있습니다.';
        get.textContent=pending?'확인 중…':'다시 확인';
        return;
      }
      viewed=latest.versionCode;
      const target='v'+latest.versionCode;
      if (inApp) {
        get.hidden=true;
        title.textContent=appVersion?'현재 v'+appVersion+' · 배포 버전 '+target:'배포 버전 '+target;
        if (!appVersion) {
          help.textContent='설치된 앱 버전을 확인할 수 없습니다. 정차 후 다시 확인하세요.';
          get.hidden=false; get.textContent='다시 확인';
        } else if (appVersion >= latest.versionCode) {
          help.textContent='지금은 업데이트할 필요가 없습니다.';
          close.textContent='닫기';
        } else {
          title.textContent='앱 업데이트 v'+appVersion+' → '+target;
          help.textContent='정차 후 브라우저에서 기사 로그인을 확인하고 설치 파일을 받으세요. 기존 앱을 지우지 말고 업데이트하세요.';
          external.href='https://pilot.sosin.win/#driver-install';
          external.hidden=false;
        }
      } else {
        title.textContent='기사 앱 '+target+' · 설치 및 업데이트';
        help.textContent='정차 중에 파일을 받아 열고 설치 또는 업데이트를 선택하세요. 웹에서도 계속 이용할 수 있습니다.';
        get.textContent=target+' 설치 파일 받기';
      }
    }

    function present() {
      if (!owner || !canGet) return;
      const newer=inApp && latest && appVersion && latest.versionCode>appVersion;
      menu.textContent=newer?'업데이트 v'+latest.versionCode:inApp?'앱 버전':'설치 안내';
      if (dialog.open) { if(!url) describeRelease(); return; }
      if (offered || dismissed || pending) return;
      const requested = !inApp && root.location?.hash === '#driver-install';
      if (inApp ? !newer : !requested && read(key()) && (!latest || Number(read(latestKey()))>=latest.versionCode)) return;
      offered=true;
      if (requested) try { root.history.replaceState(null,'',root.location.pathname+root.location.search); } catch (_) {}
      show();
    }
    function reportVersion(value) {
      if (!inApp || !owner || appVersion || !Number.isSafeInteger(value) || value<1) return;
      appVersion=value;
      present();
    }
    async function checkRelease() {
      const ticket=++lookup;
      pending=true; latest=null; status.textContent="";
      if (inApp) try { root.Bus70Android.locationStatus(); } catch (_) {}
      if (dialog.open) describeRelease();
      try {
        const data=await info();
        if (ticket!==lookup) return;
        if (validRelease(data) && data.apkBase64===undefined) latest=data;
      } catch (_) { /* The dispatch screen must keep working offline. */ }
      if (ticket!==lookup) return;
      pending=false;
      present();
    }

    refresh = () => {
      if (inApp) { pwa.hidden=true; return; }
      const supported = !!owner && os!=='iOS' && !standalone() && !!promptEvent;
      pwa.hidden = !supported;
      if (!canGet && os !== 'iOS') get.hidden = supported;
      if (installed && owner && dialog.open) {
        remember('installed'); status.textContent = '웹 앱 설치가 완료되었습니다. 앱을 열고 기존 계정을 이용하세요.';
        get.hidden = !canGet;
      }
    };
    open.onclick = menu.onclick = () => {
      show(true);
      if(canGet && !pending && !get.disabled) checkRelease();
    };
    close.onclick = () => {dismissed=true;remember('web');dialog.close()};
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
          ? (standalone()
              ? '정차 중 오늘 날짜와 배차를 확인하세요. 위치 권한을 확인하고, 음성 안내를 켠 뒤 음성을 시험하세요. 운행 화면을 유지하세요.'
              : '① 이 운행 화면을 Safari에서 여세요.\n② Safari에서 공유 → 홈 화면에 추가를 누르세요. 항목이 없으면 목록 아래 동작 편집을 확인하세요.\n③ 웹 앱으로 열기가 보이면 켠 뒤 추가하세요.\n④ 홈 화면 아이콘을 열어 기존 계정으로 로그인하세요.')
          : os==='Android' ? 'Chrome 메뉴에서 홈 화면에 추가 또는 앱 설치를 선택하세요. 항목이 없으면 웹으로 계속하세요.'
          : os==='macOS' ? 'Safari의 파일 메뉴에서 Dock에 추가를 선택하거나 Chrome의 설치 메뉴를 이용하세요. 항목이 없으면 웹으로 계속하세요.'
          : 'Chrome 또는 Edge의 주소창이나 메뉴에서 앱 설치를 선택하세요. 항목이 없으면 웹으로 계속하세요.';
        remember('instructions');
        return;
      }
      if (pending) return;
      if (!latest || inApp) { await checkRelease(); return; }
      const expected=latest;
      release();
      const request = generation;
      const current = () => request === generation && !!owner && dialog.open;
      get.disabled = true;
      status.textContent = '서명된 설치 파일을 준비하고 있습니다…';
      try {
        const result = await download();
        if (!current()) return;
        if (!validRelease(result) || result.versionCode!==expected.versionCode ||
            result.size!==expected.size || result.sha256!==expected.sha256 ||
            typeof result.apkBase64 !== 'string' ||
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
        if (current()) {
          latest=null; describeRelease();
          status.textContent = error.message === 'expired'
            ? '로그인이 만료되었습니다. 다시 로그인한 후 설치해 주세요.'
            : '설치 파일을 받을 수 없습니다. 버전을 다시 확인하거나 웹으로 계속하세요.';
        }
      } finally {
        if (current()) get.disabled = false;
      }
    };

    function start(driverId, verifiedRole='') {
      reset();
      if (!driverId || typeof dialog.showModal !== 'function') return;
      inApp = !!android();
      if (native() && (!inApp || verifiedRole)) return;
      os = inApp?'Android':platform();
      owner = driverId; role = verifiedRole;
      canGet = os==='Android' && !role;
      if (standalone() && !canGet) {
        if (os==='iOS') menu.hidden = false;
        return;
      }
      menu.hidden = false; open.hidden = !!role;
      if (canGet) return checkRelease();
      if (read(key())) return;
      show();
    }
    return {start,reset,reportVersion};
  }
  root.Bus70DriverInstall = {init};
})(window);
