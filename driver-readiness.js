/* Local checks only. No reporting, schedule changes or permission prompts on refresh. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Bus70DriverReadiness = api;
})(typeof window === 'object' ? window : this, function () {
  'use strict';

  function review(s, now) {
    const rows = [];
    const add = (name, state, value, hint = '') => rows.push({name, state, value, hint});
    const ready = s.today === true && s.block === '' && s.coverage?.ready === true && s.coverage.assignmentReady === true;
    if (!s.today || s.block === '당일 운행만 기록') {
      add('배차', 'unknown', '다른 운행일', '오늘 날짜에서 다시 확인하세요.');
    } else if (s.block === '업무 종료' || s.block === '운행 종료') {
      add('배차', 'ok', s.block);
    } else if (s.block !== '' || !s.coverage?.assignmentReady) {
      const conflict = s.block === '배차·차량 확인 필요';
      add('오늘 배차', conflict ? 'check' : 'unknown', conflict ? '연결 확인 필요' : '확정 배차 미확인',
        '근무일이면 운행 화면에서 배차와 차량을 확인하세요.');
    } else if (!ready) {
      add('오늘 배차', 'check', '노선 기준점 부족', '소장에게 정류장 좌표와 운행 기준점 확인을 요청하세요.');
    } else {
      add('오늘 배차', 'ok', '배차·차량 연결됨');
    }

    const denied = s.permission === 'denied';
    const allowed = s.permission === 'granted';
    if (denied) {
      add('위치 권한', 'check', '허용 필요', s.native ? '앱 권한에서 정확한 위치를 확인하세요.' : '브라우저의 사이트 설정에서 위치를 허용하세요.');
    } else if (!allowed) {
      add('위치 권한', 'unknown', s.permission === 'prompt' ? '요청 전' : '미확인');
    } else add('위치 권한', 'ok', '허용');

    if (s.enabled === false) add('GPS', 'check', '휴대폰 위치 꺼짐', '위치 설정을 켜세요.');
    if (ready) {
      if (s.active !== true || denied || s.enabled === false) {
        add('자동기록', 'check', '연결 확인 필요');
      } else {
        // A server-supplied vehicle position cannot attest to this phone's GPS.
        const age = now - s.deviceFixAt;
        const known = Number.isFinite(s.deviceFixAt) && s.deviceFixAt > 0 && age >= 0;
        if (!known) add('자동기록', 'unknown', '작동 중 · 기기 위치 미확인');
        else if (age > 60000) add('자동기록', 'check', 'GPS 수신 지연', '기기에서 1분 넘게 새 위치를 받지 못했습니다.');
        else add('자동기록', 'ok', '작동 중 · 최근 1분 GPS 수신');
      }
    }
    if (s.syncError || s.pending > 0 || s.offline) {
      add('기록 전송', 'check', s.offline ? '오프라인' : s.syncError ? '전송 오류' : '전송 대기',
        (s.pending > 0 ? '미전송 ' + s.pending + '건. ' : '') + '인터넷 연결을 확인하세요.');
    }
    if (s.android) {
      const exact = s.exactAlarm;
      add('정확한 알람', exact === true ? 'ok' : exact === false ? 'check' : 'unknown',
        exact === true ? '허용' : exact === false ? '허용 필요' : '미확인',
        '휴대폰 설정에서 BUS70 알림과 배터리 제한도 확인하세요.');
    } else if (s.native) {
      add('잠금 화면', 'unknown', '예약 알람 미지원', '위치 권한에서 항상 허용과 정확한 위치를 확인하세요.');
    } else {
      const n = s.notification;
      add('웹 알림', n === 'granted' ? 'ok' : n === 'denied' ? 'check' : 'unknown',
        n === 'granted' ? '허용' : n === 'denied' ? '차단됨' : n === 'default' ? '요청 전' : '미확인',
        '화면 잠금이나 다른 앱 전환 시 위치와 알림이 중단될 수 있습니다.');
    }
    const off = s.alerts === false || s.voice === false;
    add('운행 알림·음성', off ? 'check' : 'unknown', off ? '꺼진 항목 있음' : '실제 음량 확인',
      off ? '아래에서 설정을 확인하고 저장하세요.' : '시험음을 직접 듣고 출력 장치와 음량을 확인하세요.');
    return {rows, ready, checks: rows.filter(row => row.state === 'check').length};
  }

  // Use an observed stop for a running tracker. Retained vehicle positions and
  // stale fixes are insufficient even when the last displayed speed was zero.
  function safeToInteract(s, now) {
    const speed = s.position?.coords?.speed;
    const age = now - s.position?.timestamp;
    const recent = age >= 0 && age < 10000;
    if (recent && Number.isFinite(speed) && speed > .3) return false;
    if (!s.active) return true;
    return recent && s.deviceFixAt === s.position.timestamp &&
      Number.isFinite(speed) && speed >= 0 && speed <= .3;
  }

  function init({session, read, canInteract, retry, testVoice, env = window}) {
    const doc = env.document, byId = id => doc.getElementById(id);
    const panel = byId('driverReadiness'), alerts = byId('alertSettings');
    if (!panel || !alerts) return;
    let owner, request = 0, testAt = 0, feedback;
    const node = (tag, value, cls) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (value) el.textContent = value;
      return el;
    };
    function valid() {
      const s = session();
      return !!owner?.id && !!owner.token && !s.role && s.id === owner.id &&
        s.token === owner.token && !alerts.hidden && !doc.hidden;
    }
    function reset() {
      request++; owner = feedback = null; testAt = 0;
      doc.removeEventListener('visibilitychange', onVisible);
      panel.hidden = true;
      panel.replaceChildren();
    }
    function onVisible() {
      if (doc.hidden) { request++; testAt = 0; }
      else if (valid()) refresh();
      else reset();
    }
    function voice(state) {
      if (!valid() || !testAt || Date.now() - testAt > 30000) return;
      const labels = {queued:'음성 시험 요청', started:'시험음 재생 중',
        completed:'시험음 재생 완료 · 실제로 들렸는지 확인하세요.', failed:'시험음 재생 실패 · 음량과 음성 엔진을 확인하세요.'};
      if (Object.prototype.hasOwnProperty.call(labels, state)) feedback.textContent = labels[state];
      if (state === 'completed' || state === 'failed') testAt = 0;
    }
    function localState() {
      const s = {...read(), offline:env.navigator?.onLine === false};
      if (s.android) {
        try {
          const caps = JSON.parse(env.Bus70Android.capabilities());
          if (typeof caps.location === 'boolean' && s.permission !== 'denied') s.permission = caps.location ? 'granted' : 'denied';
          if (typeof caps.exactAlarm === 'boolean') s.exactAlarm = caps.exactAlarm;
        } catch (_) { /* Older versions may not expose capabilities. */ }
      } else if (!s.native) {
        try { s.notification = env.Notification?.permission; } catch (_) { /* Unsupported. */ }
      }
      return s;
    }
    function render(s, seq) {
      const now = Date.now(), {rows, ready, checks} = review(s, now);
      const title = node('h4', '내 운행 준비 점검');
      const clock = new Date(now).toLocaleTimeString('ko-KR', {timeZone:'Asia/Seoul', hour12:false, hour:'2-digit', minute:'2-digit'});
      const summary = node('p', clock + ' 기준 · ' + (checks ? checks + '개 항목 점검 필요' : '미확인 항목을 살펴보세요.'), 'dr-summary');
      const items = rows.map(r => {
        const row = node('div', '', 'dr-row');
        row.dataset.state = r.state;
        row.append(node('strong', r.name), node('span', r.value));
        if (r.hint) row.append(node('small', r.hint));
        return row;
      });
      const actions = node('div', '', 'dr-actions');
      feedback = node('p', '안전한 곳에 정차한 뒤 조작하세요. 기기 점검은 서버 저장 여부와 별개입니다.', 'hint');
      feedback.setAttribute('role','status');
      function button(label, run) {
        const el = node('button', label, 'secondary');
        el.type = 'button';
        el.onclick = async () => {
          if (seq !== request || !valid()) return;
          try {
            const live = read();
            if (!canInteract() || !safeToInteract(live, Date.now())) {
              feedback.textContent = '이동 중이거나 정차 상태를 확인할 수 없습니다. 정차 후 다시 시도하세요.';
              return;
            }
            await run(live);
          } catch (_) {
            if (valid() && seq === request) feedback.textContent = '점검을 완료하지 못했습니다. 휴대폰 설정을 확인하세요.';
          }
        };
        actions.append(el);
      }
      button('다시 점검', async () => {
        await refresh();
        if (valid() && request === seq + 1) panel.querySelector('.dr-summary')?.focus();
      });
      summary.tabIndex = -1;
      const bridge = env.Bus70IOS || env.Bus70Android;
      if (s.native && typeof bridge?.openLocationSettings === 'function' && (s.permission !== 'granted' || s.enabled === false)) {
        button('위치 설정 열기', () => bridge.openLocationSettings());
      } else if (ready && !s.active && s.enabled !== false && s.permission !== 'denied') {
        button('자동기록 연결 재시도', live => {
          if (!review(live, Date.now()).ready || live.active || live.enabled === false) return refresh();
          feedback.textContent = '연결을 요청했습니다. 위치 권한 응답 후 다시 점검하세요.';
          return retry();
        });
      }
      const settings = byId('requestNotification');
      const focus = settings && !settings.hidden ? settings : byId('alarmEnabled');
      if (focus) button('알림 설정 보기', () => { focus.focus(); focus.scrollIntoView({block:'center'}); });
      if (typeof testVoice === 'function' && (env.speechSynthesis || s.android && s.version >= 88 && typeof env.Bus70Android?.testSafetyVoice === 'function')) {
        button('음성 시험', () => {
          testAt = Date.now();
          feedback.textContent = '음성 시험 요청 · 소리가 들리는지 확인하세요.';
          return testVoice();
        });
      }
      panel.replaceChildren(title, summary, ...items, actions, feedback);
      panel.hidden = false;
    }
    async function refresh() {
      reset();
      owner = {...session()};
      if (!valid()) return reset();
      const seq = request;
      doc.addEventListener('visibilitychange', onVisible);
      let permission;
      try {
        if (!read().native) permission = (await env.navigator?.permissions?.query({name:'geolocation'}))?.state;
      } catch (_) { /* Browser cannot inspect permission without asking. */ }
      if (seq !== request || !valid()) return;
      try {
        const snapshot = localState();
        if (permission && !snapshot.native) snapshot.permission = permission;
        render(snapshot, seq);
      } catch (_) {
        panel.replaceChildren(node('p','기기 상태를 확인할 수 없습니다. 알림·음성을 다시 열어 주세요.'));
        panel.hidden = false;
      }
    }
    return {refresh, reset, voice};
  }
  return {init, review, safeToInteract};
});
