## 2027-01-01 · Android 106 · green bus home widget

- Keep the original green character and native widget provider. Existing widgets refresh on package replacement. New placements request one cell, with host-dependent sizing and animation.
- First direct foreground launch on a compatible launcher requests placement once if absent. The launcher handles consent. Declining or later removing the widget does not re-prompt. Long press Home and choose Widgets to add it manually.
- Skip automatic prompts during active recording and reduced motion. No new permission, timer, network call, driver or account data. Standard adaptive launcher icons use mint artwork behind the bus. Continuous animation belongs to the widget.
- Release checks include signing continuity, version, private delivery and an Android device test of launcher placement. Automated rendering checks alone do not establish physical phone behavior.

## 2027-01-01 · BUS70 login greeting · web 89.45, newyear-r1

- The sign-in view welcomes visitors for January 1–7 in Korea. The card is inside the logged-out section, stays out of the dashboard, and expires at 00:00 KST on January 8. It uses local artwork, no user information, tracking or external messages.
- The service worker includes the small illustration in the static bundle. Driver, dispatch, server, and Android versions are unchanged. Check the login page after production rollout. No field or account test is implied.

## 2026-12-30 · Linked closeout and driver photo entry · web 89.39

- The field clock combines duty end and checkout in one action. A matching completed last trip can close the duty journal and vice versa. Check the result if the shift, vehicle, arrival or prerequisites do not match. No planned time is copied into the log.
- Open the duty view online first. Pending entries are encrypted on supported devices. Reopen the same account, route, date and shift within seven days to retry. Corrections and decisions require a connection. The gap indicator is advisory.
- Driver photo entry reads printed timetable cells and board labels on the device. Check the red sequence strip, both counts, shift, identities and midnight times. Only a reviewed draft may be shared. Handwritten notes require human review.
- Retest representative camera angles, low signal, reinstated sessions and physical phones on site. No employment data, actual photos or server implementation belong in this repository.

## 2026-12-30 · Shift records · web 89.38

- The field panel separates the selected service date from KST attendance, duty, driving, rest and optional commute timestamps. Totals are provisional. Personal commuting details stay out of the office view.
- The last trip supports charging, no charge required, and maintenance handover. Record only completed work. The trip log and duty journal remain separately visible.
- Use synthetic accounts for tests. Verify real devices, exceptions and office policy separately. Keep server code, employment records and credentials private.

## 2026-12-30 · Office coordination · web 89.37

- Verified staff can use office-specific assignment, maintenance and vehicle handover requests, overnight parking confirmation, and employee feedback with comments. The field panel keeps approved driver submissions separate from dispatch records and shows confirmed loans by trip.
- Master confirms staff in person before issuing individual, single-use access codes. Keep all staff data, authorization rules and service deployment private. Existing sharing preferences, official trips and confirmations must remain intact.
- Browser scenarios use simulated records. Check office activation, vehicle handover and real device behaviour separately after service deployment.

## 2026-12-30 · Field operations · web 89.36

- Signed-in field panel for mobile daily inspections, repair updates, office print forms, staff conversations and route plans. Shared plans keep independent submissions and flag mismatches without altering dispatch or trip records.
- The panel requires a compatible authorized service. Synthetic tests cover the public UI. Check live role scopes, device refresh and paper alignment separately.

## 2026-12-18 · Office filters for live vehicle spacing · web 89.26

- Live monitoring has its own route selector. It uses the signed-in account's server response and never extends the shared dispatch selector. Managers see their office. Master can filter by office or review all routes, including unassigned ones.
- The new live bundle has a distinct URL. The worker also serves it to previously installed pages. Close and reopen old pages to load the new controls.
- Use synthetic data in browser tests. Verify the deployed selection on an existing manager session and a master session separately. Android packaging and dispatch records are outside this web change.

## 2026-12-16 · Device and role choices at verified sign-in · web 89.25

- The public BUS70 help page (https://sosin-bus70.modest-calf-5388.chatgpt.site/) hosts five one-minute illustrated walkthroughs and the PDF. It has no APK or personnel data. The main domain requires its own DNS and TLS verification.
- After login or verified session restoration, offer web access and supported installation options by device and role. Keep the choice per account, role, OS and browser. Reopen from the session bar. Standalone sessions and the Android bridge skip redundant prompts. Android standalone drivers can still request the native package.
- Use the browser install prompt only from a user gesture. Retain the private Android 101 endpoint for approved drivers only. No session token or account fields are passed to the public help page. No server, spreadsheet schema, APK or app signing changes.
- Local checks cover the permission and checksum gates plus 24 role/device combinations and 3 installed cases. Physical-device installation and a live approved user download require field validation.

## Photo timetable to planned trips · web 89.24

- A manager or master can select a single printed time sheet after loading a route and date. This does not require a board photo or a third-party OCR service. The Android WebView uses the same hosted page and existing image picker.
- The browser detects grid rules, isolates numeric glyphs, votes across five local contrast / crop settings and maps them by the source trip numbers. The compact classifier contains only quantised digit weights. It requires a legible complete grid with one printed band and one notes band per sequence. Photographs, assignments and timetables stay out of the static bundle and service-worker cache.
- Compare every candidate with the source before accepting it. A highlighted discrepancy or weak candidate needs individual review. No GPS events are generated. Private deployment 89 supplies the dated trip layout or a compatible prediction. If no compatible layout exists, or a control point differs, the editor stops short of writing. Confirm unchanged predictions by saving assignments.
- Reuse routeTimetableBulkSave after checking the previous values, then reload and compare the entire schedule. The private server update retains the control point, time and purpose on trip revisions. The hosted client does not require an APK upgrade. Real-device picker and authenticated driver refresh remain field checks. CI uses synthetic data.

## Manager dispatch verification and print · web 89.23

- Both manager roles can re-read saved assignments and the dated schedule before printing. The combined view uses full vehicle numbers, preserves actual trip numbering and indicates checkpoints, partial trips and arrivals after midnight. Mismatched, incomplete and draft data cannot be printed as confirmed. The photo comparison remains a presence check only.
- The web performs a fresh read following a save, checks the selected date, route, shift and every assignment, and keeps the input on mismatches. The print frame is cleared on edits and session resets.
- The separate private server patch for ManagerDispatch.gs requires review against the current bound project before deployment. It checks prior assignments, groups changed writes, attempts recovery on failed writes, and exposes previous confirmed service patterns only for manager review on routes missing a dated schedule. A repository merge alone cannot update the bound server. The checks do not constitute a cross-sheet transaction or physical device validation.

## 2026-12-11 — mobile installation at verified driver sign-in (web 89.22)

- An authenticated driver sees device-specific installation instructions once per account and browser. The guide can be reopened from driver alert settings. A cached identity alone does not show it. iPhone/iPad users can add the web app in Safari. Android users can request the signed version 101 APK and confirm installation on their device.
- The Apps Script session handler checks the current role, active driver and roster before opening the private APK in the deployment owner’s My Drive root. It validates the pinned SHA-256 before sending bytes. The web and service worker contain no APK or public download URL. The existing APK does not require rebuilding.
- Roll out the verified APK in the private root and update the existing bound server before validating the Android download with an approved account. Hardware installation and locked-screen operation require a handset.

## 2026-12-01 — speech emphasis and rotation recovery published; Android 100 available

- PR85 merged with expected head `a9995867b796adce7b9a7d2fe25cba00caad3dcc` at `ad21c39c54f5afcc6dc32b5fda7976d4ea97fc19`. The merged tree `342aac74890a66afd9d762ab98eed6d7dedeaa3e` equals the reviewed final tree.
- All 85 Node regression files passed. Final browser workflow 46587857018 passed Chromium/WebKit layout and rotation checks; synthetic portrait and landscape evidence was inspected. The first run failed because the new assertion ran before the two-frame orientation recovery completed; the final test waits for the expected recovery without resetting position itself. The new regression fails against the previously released viewport code.
- Android unit/signed build 46587538227 and emulator workflow 46587538224 succeeded on `6c077bb28b39c12058a69b90684b651efc07f227`; the final PR differs only in that browser-test wait, with identical Android and application source. The device report has 12 tests, zero failures and zero skipped, including speech effect lifecycle, fallback and unchanged system volume. These are not physical loudness measurements.
- Pages workflow 46588545911 succeeded. Public index.html, sw.js and driver-viewport.js returned HTTP 200 and matched reviewed local bytes. Web v89.15 is live at the existing address.
- Fixed-signed APK versionCode 100 / versionName `0.100-speech-boost`, package `kr.bus70.driver`, passed APK v2 signature/content verification. Its signer matches versions 99/98. APK SHA-256: `ece027f03d49c28f3832957496af55b1a2840bb93ad17deb81907f9e8943bfad`. The installation file is available privately for an in-place update.
- Speech emphasis is enabled by default with a reversible switch and a maximum +6 dB target. The same helper serves actual guidance, the voice test and alarm speech; unsupported effects retain normal speech. A ready effect status confirms configuration, not perceived volume. Actual handset audibility and rotation behavior remain pending user verification; the output route and device-specific volume state are still unconfirmed. Operational records, road-evidence gates and the current Apps Script server were not changed.

## 2026-12-01 — handset low speech remains unresolved; bounded gain and rotation recovery prepared

- The user confirmed Android 99 was installed and speech remained too quiet. This is an audible-volume complaint, not evidence that the departure trigger failed. Output route and device-specific per-app volume are unconfirmed. The latest handset images show left-clipped content in both orientations and coloured progress; a still image does not prove continuous GPS updates.
- Android 100 adds a per-device, reversible speech emphasis setting (default on, +6 dB maximum target) using LoudnessEnhancer on the same dedicated audio session passed to TTS. Navigation, the voice test and departure/preparation/completion speech use the same helper. Ordinary media volume, output-device selection, alarm bells and all event/evidence gates are preserved. Unsupported or rejected effects fall back to ordinary speech and are reported by the voice-test status. Effects are released after completion, interruption, error or service shutdown. This mitigation does not establish the handset root cause or actual perceived volume.
- Web v89.15 exposes the native speech-emphasis switch and test effect status. Existing APKs retain their existing voice test without an unsupported switch. Orientation recovery clears a retained horizontal document offset as well as aligning the live panel vertically; intentional pinch zoom, records and inactive views retain their position. This fixes the confirmed omission of the horizontal coordinate, but the screenshots alone do not establish every cause of clipping.
- Local Node and CI/browser/Android build checks, merge, deployment and physical handset verification are recorded separately below when complete. The local browser binary downloaded successfully but could not launch because this executor prohibits the required socket; no local browser success is claimed. Operational records and the current server are unchanged.

## 2026-12-01 — speech routing update published; Android 99 delivered

- PR84 merged with expected head `65522148bbd840a689652beff4b75012b7205af8` at `bab27fc632efc61da99ed22379bb81e42746c86e`. The merged tree `d69d08c4c0ecb660475acbc603cad42481646c1a` equals the reviewed and tested tree.
- All 84 Node regression files passed. Browser workflow 46552928204 passed Chromium/WebKit checks; Android unit/signed build 46552892122 and emulator instrumentation 46552892053 passed. The emulator report includes the new speech audio mapping/focus tests (9 device tests total). No physical sound-pressure or handset listening test was performed.
- Pages workflow 46553401843 succeeded. Public index.html and sw.js returned HTTP 200 and matched the reviewed source bytes. Web v89.14 is published at the existing URL.
- Fixed-signed APK versionCode 99 / versionName `0.99-unified-speech-volume`, package `kr.bus70.driver`, passed APK v2 signature/content verification and matches the installed v98 signing certificate. APK SHA-256: `b1fb1d5878747eb1ffa40614aeec3c03df1f3f5bfd1bdfe410100001e366baa4`. The private installation file is available for an in-place update.
- Handset volume remains pending user verification. This patch corrects the inconsistent speech stream and adds playback diagnostics; it does not establish that the reported low volume is fully resolved. The actual road-warning evidence gates and current operating server remain unchanged.

## 2026-12-01 — unified speech volume prepared after handset feedback

- The user installed Android 98 but reports very quiet guidance even at maximum phone volume. This remains an unresolved physical-device issue; previous build/test success did not establish audible output.
- Android 99 (`0.99-unified-speech-volume`) now routes every native spoken message, including preparation/completion announcements and the voice test, through explicit media audio attributes and STREAM_MUSIC with utterance volume 1.0. Previously alarm announcements used alarm volume, while hardware buttons and the navigation test used media. This is a confirmed code inconsistency, not proof of the handset's complete root cause. Alarm chimes retain their alarm stream; device volume and output-device selection are never forced.
- Speech requests transient focus to ask competing media to pause. Muted media, denied focus, unsupported Korean TTS and enqueue failures remain failures. Existing GPS/evidence/notification enablement checks and unverified-zone suppression are preserved.
- Web v89.14 has a separate persistent voice-test result showing queued, started, completed or failed state from native callbacks, media/alarm levels and connected external audio device categories. Connected-device presence is not reported as the actual output route. These diagnostics contain no device identifiers and are not sent to the server. Playback callbacks do not prove perceived loudness.
- All 84 Node regression files passed locally. New Android instrumentation checks exercise the platform's media-volume mapping and matching focus configuration. Android unit/build/instrumentation CI, browser CI, merge, Pages publication and APK verification are pending at this preparation point. No operational records or Apps Script server changes are part of this patch.

## 2026-12-01 — web v89.13 published; Android 98 verified and delivered

- Following the user's explicit approval of the reviewed public update, PR83 was merged with expected head `b431feb7d286be59d8fe848a92969ed3560b9b64`. Merge commit: `68d5328ece40f5b0fda9a6d4ca3bd204076c9414`. The merged tree equals the reviewed and tested tree.
- All 83 Node regression files passed. Chromium/WebKit workflow 46515656044, Android unit/signed-build workflow 46515629495 and Android widget/emulator workflow 46515629503 succeeded. Synthetic portrait and landscape evidence was also inspected. These checks do not establish physical-handset GPS reception or audible volume.
- Pages workflow 46516558683 succeeded. Public `index.html`, `sw.js`, `driver-recording.js`, `driver-cockpit.js`, `driver-viewport.js` and `driver-viewport.css` returned HTTP 200 and matched reviewed source bytes after deployment. Earlier requests during deployment still returned the preceding index/cache; fresh post-deployment requests matched. Existing operating URL: https://skyballpd-wq.github.io/BUS70-TEST/ .
- Android versionCode 98 / versionName `0.98-location-audio-recovery`, package `kr.bus70.driver`, was built from the reviewed head. APK v2 signature and content integrity passed; the signer matches the verified existing v96 APK. APK SHA-256: `f595f1f1e634b91e57c4e792bc43ce0fe783375298dce79ec54695d59ad76a35`. The installable APK has been made available privately for an in-place update; installation on the user's phone remains pending.
- Stalled location subscriptions now request fresh fixes; invalid or old fixes remain excluded. Grey retained progress is intentional while current location is unavailable. Navigation audio recovery and media-volume diagnostics are included, without raising the user's device volume. The native fixes require the new APK, not only a web refresh.
- Actual navigation playback and GPS recovery must still be checked on the user's handset after a parked update. Zero verified road zones continues to suppress road/camera alerts. Apps Script server 82, the login procedure and operational records were not modified by this release. Public technical status and the private handoff journal retain these distinctions.

## 2026-12-01 — GPS reacquisition and navigation speech recovery prepared

- Web v89.13 adds bounded reacquisition of a stalled browser location watch. Old listener callbacks are ignored, and native tracking, denied permission, manual pause, completed trips and hidden pages stay excluded. Retained progress remains grey until a fresh acceptable location arrives; no unobserved movement or event time is invented.
- Android 98 (0.98-location-audio-recovery) re-registers stale location subscriptions and requests a current GPS/network fix through the existing age/accuracy/provider validation. Navigation speech requests transient audio focus, uses full utterance volume within the user's media setting, rejects muted/denied playback, and releases stuck speech after a bounded timeout. The device volume is never increased programmatically. The same speech implementation serves the voice test and native navigation guidance.
- Fresh fleet positions are not re-ranked around the driver's old position. Landscape rotation realigns a partially visible live panel; content remains scrollable.
- All 83 Node regression files passed locally, including replacement-listener callbacks, stale own-position peers, pause/permission/completion guards and existing recording/authentication rules. Browser and Android CI/build verification, merge, Pages publication and APK delivery are pending at this preparation point. Physical-phone GPS and audible playback are not verified by these tests.
- Safety facilities remain candidates until actual road/direction/limit evidence is verified. Zero verified zones still means no camera/road warning. Existing server deployment and operational records are unchanged.
- The user explicitly approved updating the reviewed 15 files in the existing public repository after automatic review had blocked the earlier broad approval. The full diff against public main contains no new driver data, operational rows, private IDs or credentials. Remote publication, CI/APK and Pages results will be recorded after they complete.
- Local browser execution could not start because browser binaries are unavailable; the standard Playwright browser download returned HTTP 403. Android SDK/Gradle and the production signing key are not present locally. These are pending verification steps, not passed tests.

## 2026-11-30 — private backup activated; server source merged

- PR82 merged at `be72e65577f51ed472851a2eadd570a0f3a8e9ca` after CI 46423633474 passed (82 Node files, Chromium/WebKit and static packaging). Pages run 46424568050 succeeded. Operating Apps Script version 82 had already been deployed in place; login procedure remains unchanged.
- The owner explicitly approved the separate backup app's Drive, Sheets, clock-trigger and email-identity scopes. Read-only preflight succeeded; the first snapshot completed at 22:10 KST. Source, destination and resulting copies were verified as owner-only.
- An isolated workbook restore copy was created from that snapshot. All 53 sheet structures matched. User-entered and effective values in the three current-month timetable ranges, maintenance, vehicle replacement and handoff journal ranges matched source → snapshot → restored copy. This is a workbook restore check, not a full service/API/secret recovery drill.
- Enabled the private backup and installed one clock trigger for `bus70BackupTick` at 22:13 KST. The reviewed code polls every 15 minutes and creates changed-workbook snapshots no more often than hourly, plus a daily baseline. Automatic scheduled execution has not yet been observed; manual snapshot success and trigger installation are separate evidence. No old snapshots are deleted automatically; capacity review is required at 240 snapshots.
- Cloudflare's sign-in returned a generic HTTP 403 error. Automatic sign-in attempts were stopped. Custom-domain connection and origin-equivalence validation are still pending; no DNS was changed. Existing GitHub Pages continues serving the app.
- Private workbook/project/folder IDs and operational values are retained only in the private journal. Field validation of authenticated driver sessions, APK installation and actual road alerts remains separate.

## 2026-11-30 — operating server v82 deployed after owner sign-in

- Updated the existing Apps Script deployment in place to version 82; its endpoint and execute-as/access settings were preserved. Live ping returned `v89.12-server1` at 21:48 KST; anonymous legacy `dispatch` GET returned `AUTH_REQUIRED`.
- Compared the private operating Code.gs before editing. Replaced only doGet/doPost; retained private business/setup functions. Public deployment-templates/WebEntrypoints.gs.txt documents the replacement without exposing private source or IDs. Non-ping GET requests no longer expose operational data; POST delegates to the existing authenticated dispatcher and returns redacted errors.
- Updated operating AuthStep9.gs and RoadSafety.gs. Reference-roster authorization now also checks legacy manager operation envelopes; driver headways expose vehicle identity without peer profiles. Facility-proximity-only advisories are suppressed server-side. Saved source was read back and matched the prepared text before deployment.
- Owner-only pre-deployment workbook snapshot created and its permissions verified. A separate private backup project, reviewed source/manifest and disabled properties are prepared. Its first preflight reached Google's new-app authorization screen; no permission grant, successful preflight, trigger installation, automatic backup or restore test is claimed.
- Cloudflare still shows a signed-out login form. The second domain is not connected or verified. Existing GitHub Pages remains the operating web address; existing DNS and other domain services were not modified.
- All 82 Node test files passed, including synthetic entrypoint, authentication and role/privacy regressions. Current name/employee-number login is unchanged. Real-user authenticated requests and real-road operation on v82 remain field validation; do not infer them from ping or local tests.

## 2026-11-30 — approved release applied to web, organization rollout artifacts prepared

- User approved deployment of the accumulated changes. PR81 merged with expected reviewed head `bd2d0874623c47e95a1c4ccdb8237f1618edf1a9`; merge commit `328fd45c536b20a51884814d8e6a3af36883f395`.
- Web v89.12: GitHub Pages run 46406176202 succeeded. Public HTTP 200 responses for index.html, driver-cockpit.js, driver-headway.js, road-safety.js and sw.js matched reviewed local bytes.
- Validation: 81 Node test files passed; PR Chromium/WebKit jobs and Android unit/build/widget emulator workflows passed.
- Android 97: package kr.bus70.driver, versionName 0.97-verified-road-guidance; APK v2 signature and contents verified, signer unchanged from v96. APK SHA-256: b704e7b96ee9bbbc12fab848e408293868871bad390f501b548882feefc4c496. Installation and real-road validation remain user-device work.
- Apps Script: public module changes are committed, but operating server deployment is still pending. The editor redirected to a signed-out Google account chooser. Do not describe server response minimization as deployed. Operating Code.gs entrypoints must be compared before a partial update.
- Custom domain equivalence and automatic private backup scheduling remain unverified/not enabled; do not equate source backup or manual snapshots with real-time operational backup.
- Institution adoption proposal (6 pages), role/operations manual (7 pages), 11 empty CSV templates and draft organization configuration prepared as private deliverables. Same product code + institution-isolated runtime/data/API configuration + migration validation + field trial + training/support is the recommended initial rollout model.
- `docs/display-demo.html` is a standalone synthetic demonstration only: public/staff/maintenance modes, clock, page rotation, stale-data simulation and full-screen controls. It has no operational data, credentials or backend connection. Production read-only device authentication and a server field allowlist are still required.
- No current login procedure was changed. Name plus prior-day vehicle remains unsuitable as sole authentication. Runtime GPS collection/retention/consent changes and comprehensive entrypoint authorization review remain separate work.
- Approved maintenance return reconciliation is recorded in the private operational journal. No driver names, operational assignments, private sheet IDs or maintenance details are published here.

# 승인된 개인정보·도로 안내 보정 배포 준비

- 사용자가 준비된 일련의 작업 배포를 명시 승인했다. 공개 기술 코드와 합성 검사를 대상으로 진행하며 실제 기사·배차·정비·사진·인증키는 비공개 원장에 유지한다.
- 웹 v89.12와 Android97(0.97-verified-road-guidance)을 배포 대상으로 구분한다. 서버 권한 제한은 Apps Script 설치·새 버전 적용 후에만 유효하며 별도 확인한다.
- 배차 복귀 차량의 기존 정비 완료 확인은 운영 원장과 대조하고 사용자 확인 근거를 비공개 작업연계DB에 남긴다. 실제 미제공 완료 시각을 만들지 않는다.
- 기관 도입·공용 안내화면 준비 범위는 아래 두 문서에 정리했다. 제안 단계 기능을 운영 완료로 표현하지 않는다.
- [기관 도입 준비](ORGANIZATION_ROLLOUT.md) · [안내 화면 준비](DISPLAY_MODE_PLAN.md)
- 검사·원격 병합·웹 공개 응답·APK·운영 서버 결과는 실제 완료 후 후속 기록한다.

# 경찰청 보호구역 API 승인 확인 — 재신청 불필요

- 사용자 제공 화면에서 기존 개발계정 승인을 확인했다. 앞선 추가 신청 안내를 정정하고 계정별 이용기간은 비공개 작업연계DB에 기록한다.
- 공식 목록 안내의 기본 주소·JSON·시군구 필수 조건을 확인했다. 실제 도형 종류와 좌표계를 확인하고 주행 도로와 대조할 기준을 [도로 안내 문서](ROAD_SAFETY_GUIDANCE.md)에 보완했다.
- 인증키는 저장·출력하지 않았고 이미지 인식값을 검증하지 못해 인증 요청을 보내지 않았다. 원문 HTML 직접 조회도 실패하여 실제 상세기능 경로·응답 도형을 아직 검증하지 못했다. 승인 화면과 운영 연결을 구분한다. 문서만 변경했으며 데이터·코드·배포 변경은 없다.

# 고속도로 구간단속 API 자료 범위 확인 — 시내 안내와 분리

- 한국도로공사 구간단속현황 공식 명세를 HTTP 200으로 읽었다. 최신 `20260801` 모델은 고속도로 노선·방향·시점·종점·인근시설물·연장 7개 항목이며 위경도·제한속도는 없다. 과거 모델의 제한속도를 최신 자료에 자동 적용하지 않는다.
- [자료 범위와 연결 기준](ROAD_SAFETY_GUIDANCE.md)에 시내 단속카메라·보호구역 경계 자료와의 차이를 기록했다. 사용자 계정 승인 확인과 인증 호출·서버 설치·안내 활성화는 구분하며, 이번에는 인증 요청을 보내지 않았다. 인증키는 저장·출력하지 않았다.
- 운영 데이터·코드·웹·서버·APK 배포 변경은 없다. 공개 명세 대조 및 문서 diff 확인만 수행하며 실행 코드가 바뀌지 않아 기존 회귀검사를 반복하지 않는다. 원격 main `e58bfeda583b1f915ab8c2927ae0b3d21f5320d9`를 다시 확인했다. 기존 공개 업로드의 승인 대기는 그대로다.

# 시설 인근 음성 제외 준비 — 실제 도로 안내와 후보 자료 분리

- 시설 대표좌표의 반경·정류장 연결선 기반 음성 안내를 웹에서 제거했다. 구형 서버·캐시 응답도 시설 인근 음성을 발생시키지 않는다. 서버 응답에서는 시설 후보를 음성 대상으로 보내지 않으며 후보 원본을 유지한다.
- Android 고정 음성 브리지는 구형 웹의 시설 인근 요청을 거부하고, 시설좌표가 검증 구간에 섞여도 제외한다. 기존 확인된 구간 경고와 앞뒤차 간격 안내는 유지한다.
- 로그인·계정 변경은 없다. 새 보호구역 경계·단속카메라·제한속도 등록은 하지 않았다. [실제 도로 안내 기준과 남은 자료 검증](ROAD_SAFETY_GUIDANCE.md)을 정리했다.
- Node 회귀 81개 검사 파일과 새 출력 디렉터리의 정적 앱 묶음 빌드가 통과했다. 구형 시설 응답의 무음 처리·검증 구간 우선·후보 보존·확인되지 않은 구간에서 시설 안내로 되돌아가지 않는 것을 검사했다. Android 회귀 항목은 추가했으며 로컬 Gradle/JUnit 실행 환경이 없어 실행하지 못했다. 실제 브라우저·단말·실차 음성 검증은 하지 않았다.
- 로컬 소스 수정 단계이며 웹·서버·Android 배포와 실차 확인은 미완료다. 이전 개인정보 수정본의 공개 반영은 자동 승인 검토 거부 후 구체적 공개 범위에 대한 사용자 답변을 기다리는 상태다. 이번 질문을 해당 공개 업로드의 승인으로 간주하지 않는다.

# v89.12 준비 — 기사 실명 전달 축소와 기준자료 권한 제한

- 기사 앞뒤차 카드·원형 눈금 툴팁에서 동료 이름을 제외하고 차량번호·간격·혼잡도를 유지한다. 구형 서버 응답의 실명도 화면에 표시하지 않는다.
- AuthStep9의 기사 roster 응답은 허용된 차량 식별 필드만 반환한다. 이전 캐시도 재투영하고 일반 기사 조회에서 실명 목록을 읽지 않는다. 전체 5·70번 기준자료 API는 서버에서 확인한 소장·마스터만 허용한다. 내부 일정 계산 및 관리자 업무 조회는 보존한다.
- Node 회귀 81개 파일 및 정적 배포 묶음 검사가 통과했다. 권한 위조·미인증·다른 날짜/타인 요청 차단, 캐시의 개인정보 제외, 본인 일정 및 관리자 식별 보존을 검사했다. 브라우저 검사·병합·웹 배포·실제 Apps Script 반영은 아래 후속 기록으로 구분한다.
- 기사명+전일 차량번호를 단독 인증으로 쓰지 않는다. 최초 관리자 확인 후 패스키/개인 비밀번호 등록 및 복구 설계를 제안하며 기존 로그인은 이번에 변경하지 않는다. [개인정보 개선 범위와 후속 과제](DRIVER_PRIVACY.md)에 기록했다.
- 웹 버전 표시 v89.12 / 캐시 `soshin-ops-static-v8912-driver-privacy`. 서버81·Android96의 실제 배포는 아직 변경하지 않았다. GPS 공유 동의 분리, 정확좌표 축소, 로그인 강화 및 운영 진입점 전체 점검은 후속 작업이다.
- 로컬 Chromium/WebKit 실행 파일이 없고 시스템 Chromium 실행기에도 본체가 없어 로컬 화면 검사는 시작하지 못했다. CI에서 브라우저 회귀를 실행한 뒤 결과를 별도 기록한다.

# 비공개 자동 스냅샷 준비 및 웹 배포 재확인

- 기존 웹 v89.11의 공개 `index.html`, `sw.js`, `driver-headway.js`에서 HTTP 200 응답을 받았고, 원격 main `f0e38d7a336fa7e54dcb5cccdf26e14747b1afda`의 해당 파일과 바이트 일치를 확인했다. 이 확인은 실제 휴대폰 GPS·음성 검증을 대신하지 않는다.
- `operations-backup/`에 운영 웹앱과 분리한 비공개 Apps Script 프로젝트용 스냅샷 모듈을 준비했다. 원장·폴더·소유자 정보는 비공개 스크립트 속성으로만 설정하며 기본값은 비활성이다. 소유자와 비공개 접근을 확인한 뒤 최소 1시간 간격의 변경 스냅샷·24시간 기본 스냅샷을 생성한다.
- 실패는 15~240분 간격으로 재시도하고 성공 커서를 보존한다. 생성 후 검증이 중단된 사본은 같은 사본을 재검증하며 중복 복사를 억제한다. 저장 한도 도달 시 검토 상태로 멈추며 기존 사본을 자동 삭제하지 않는다. 원본 원장·공유 권한·운영 저장 함수는 변경하지 않는다.
- `tests/private-backup.test.js`와 `tests/static-site-build.test.js`를 통과했다. 비활성 상태, 접근 차단, 변경 감지, 실패·사본 검증 재시도, 원장 변경 시 커서 분리, 트리거 중복·용량 제한 및 정적 앱 자산 분리를 확인했다.
- 별도 Apps Script 프로젝트 설치·권한 승인·시간 트리거 활성화·실제 자동 실행과 복원 시험은 미완료다. 준비된 모듈은 주기 스냅샷이며 실시간 변경분 복제나 무손실 백업이 아니다. 도메인 연결과 새 origin 검증도 후속 작업이다. 이번 준비 코드로 웹·Android·운영 서버 버전을 올리지 않는다.

- [PR80](https://github.com/skyballpd-wq/BUS70-TEST/pull/80)의 head `aba3e52e8d78fe335eb58c65dbc5efa7e149a45a`를 [전체 CI45403861877](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/45403861877) 통과 후 지정 병합했다. 병합 SHA는 `87ad9c0f2d04291acfd1e396a84416cdfcf12c25`이다. Node·Chromium·WebKit 및 공개 정적 묶음 검사를 통과했다. 사본 열기 API에 필요한 Sheets 권한을 보완했고, 실제 계정 권한 승인·백업 설치·활성화는 수행하지 않았다.
- Cloudflare 로그인 페이지에 인증 오류가 표시되어 이번에도 도메인 연결은 수행하지 못했다. DNS나 기존 웹주소는 변경하지 않았다. 계정 인증 후 새 origin 기능 검증이 필요하다.

# v89.11 — 기사 GPS 이력 복구 웹 배포·두 주소 운영 준비

- 정지 중 휴대폰 위치 수신 간격과 화면의 최신 위치 유효기간이 달라 통과 이력이 매번 사라질 수 있는 부분을 보정했다. 현재 위치는 45초 기준을 유지하고 통과 이력만 90초 수신 공백까지 보존한다. 동일 차량·배차·탕·날짜·방향 재수신만 연결하고 정확도 저하·역방향·중복/비정상 관측은 구분한다.
- 정류장 건너뜀을 통과시각으로 생성하지 않으며 45초 넘은 위치로 실시간 시간 간격을 표시하지 않는다. 일반 음성의 기존 지속/재안내 조건과 전착 우선순위를 유지한다. 경기 API 추가 호출은 없다.
- 기존 GitHub Pages를 유지하는 Cloudflare Pages 별도 배포용 정적 빌더를 추가했다. 같은 index/API/서비스워커를 사용하며 공개 앱 자산만 포함한다. 서버 소스·문서·테스트·Android 소스와 운영 데이터는 배포 묶음에 넣지 않는다.
- [두 주소 운영 절차](DUAL_HOST_ROLLOUT.md)와 [API 한도 확장 절차](GBIS_QUOTA.md)를 작성했다. Cloudflare 인증·도메인 연결, 자동 백업 활성화, 실제 API 계정 한도 확인/증량 신청은 아직 미완료다. 수동 비공개 스냅샷을 자동 백업으로 표현하지 않는다.
- 웹 v89.11 / 캐시 `soshin-ops-static-v8911-phone-history`. 서버81·Android96 소스와 배포는 변경하지 않는다. 기존 주소의 웹 갱신 대상이며 신규 도메인의 네이티브 기능은 별도 검증이 필요하다.
- [PR79](https://github.com/skyballpd-wq/BUS70-TEST/pull/79)의 최종 검증 head `9d77f2b20a52e30abe897d623f4dadb3f37330c0`를 지정 병합했다. 병합 SHA `5c5f810867c6ea12b3fbb0c4890c123ac8a125c2`. [CI45122073195](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/45122073195)에서 Node 79개 검사 파일, Chromium/WebKit 화면 회귀, 정적 빌드가 모두 통과했다. 통과 이력 복구·오래된 위치 제외·배차/방향 변경·정확도·중복/건너뜀·종료 상태와 배포 자산 완전성을 검사했다.
- [Pages45122429461](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/45122429461) 빌드·배포 성공을 확인했다. 기존 URL은 https://skyballpd-wq.github.io/BUS70-TEST/ 이다. 새 도메인은 아직 연결하지 않았다. [정적 패키지](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/45122073195/artifacts/14794730035)는 합성 CI에서 생성됐으며 소스 빌더로 재생성할 수 있다.
- 병합 후 기존 자동화가 실행한 [Android96 빌드45122429831](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/45122429831)도 성공했다. Android 소스·버전 증분·별도 APK 배포는 없으며 이번 웹 변경 때문에 기존 APK를 재설치할 필요는 없다.
- 실행 환경 연결 실패로 로컬 Node/브라우저를 실행하지 못했고 CI 화면 이미지를 직접 시각 검토하지 못했다. 공개 URL도 현재 조회 도구로 열리지 않아 배포 후 파일 바이트 일치는 이번에 재확인하지 못했다. 도구 접근 실패를 서비스 장애로 판단하지 않는다. 실차 GPS 회복·실제 단말·신규 origin 기능 검증은 남는다.

# v89.10 — 자정 이후 기사 운행일 유지 보정·배포 완료

- 자정에 기사 화면만 달력 날짜로 이동하던 불일치를 수정했다. 기사 로그인·저장 세션 복구·초기 조회·주기 갱신·화면 복귀·응답 검증은 서버/네이티브와 같은 한국시간 03:30 운행일 기준을 사용한다. 자정 이후에도 전날 막탕·진행률·기록 연결을 유지하며 화면 시계와 관리자 업무 날짜는 실제 달력 날짜로 표시한다.
- 과거/다음 날짜를 직접 선택하면 해당 날짜 조회를 유지하고, 현재 운행일을 다시 선택하면 자동 갱신에 복귀한다. 03:30 운행일 전환, 지난 요청 응답 무시, 잘못된 날짜 응답 거절과 인증 검사를 보존한다. 현재 운행일 배차가 없을 때 다른 날짜 배차로 대체하지 않는다.
- 5·23·70번의 별도 시간표·회차 정류장·편도/왕복 종료 유형·동일 노선 배차 간격을 유지한다. Android96의 전착 10분 임계값은 공통이며 노선별 하행 기준 정류장(5번 까치울역5번출구 / 23번 화곡역6번출구 / 70번 화곡역5번출구)을 혼용하지 않는다. 5번 도착 예측의 테크노파크 통과 조건은 타 노선에 적용하지 않는다.
- 웹 코드 보정이며 서버81·Android96 네이티브 변경은 없다. 기존 APK 재설치 없이 웹 갱신으로 적용한다. 날짜별 실제 운영 사진과 배차·시간표 입력·원본 대조 결과는 비공개 원장에 별도로 기록한다.
- [PR78](https://github.com/skyballpd-wq/BUS70-TEST/pull/78)의 검증 head `ed07a5696303135d6e2e76f99e544461a9fdf73c`를 지정 병합했다. 병합 SHA `860ed29aad85c5bdce4be375b425282947b750c1`. 로컬 Git tree와 원격 검증 tree가 일치했다.
- Node 77개 검사 파일과 [Chromium/WebKit CI44749223988](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44749223988)가 통과했다. 합성 5번 상행·하행 막차, 23·70번 막탕에서 실제 로그인→23:59:55→00:00:05→화면 복귀→저장 세션 복원을 거쳐 같은 운행일·진행률을 유지했다. 수동 다음날 미배차 조회와 이전 운행일 복귀도 확인했고 CI 화면을 시각적으로 검토했다. 03:30 경계, 요청 경합, 다른 날짜 응답 거절 및 기존 전체 화면 회귀 검사를 통과했다.
- [Pages44749810621](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44749810621)의 배포가 성공했다. 공개 index.html·sw.js 모두 HTTP200이며 병합 검증본과 바이트가 일치했다. 정적 캐시는 `soshin-ops-static-v8910-service-date`다.
- 실제 휴대폰의 자정 통과·백그라운드 복귀와 실차 GPS·음성 확인은 현장 검증이 남는다. 기존 03:30 운행일 경계를 변경한 것은 아니며 그 이후 지연 운행을 무기한 유지한다고 보장하지 않는다. 실제 운행 기록을 예정값으로 생성하지 않았다.

# v89.9 / Android96 — 현장 보정 검증·병합·웹 배포 완료

- 5번 고강차고지 도착 예상은 시간표 회차 기록만으로 시작하지 않고, 선택된 경로의 실제 테크노파크 방향전환 정류장(212000047) 통과 후 최신 GPS 이동 자료가 2분 이상 쌓일 때 산출한다. 최근 2~10분 평균과 최근 1분 속도를 함께 반영하여 짧은 정체를 전체 잔여 구간에 그대로 적용하던 편향을 줄였다. 실차 오차 감소는 현장 검증이 필요하다.
- 기존 서버81의 인증된 운행 기사 GPS를 활용한다. 경기버스 조회 제한과 독립적으로 최신 위치를 비교하고, 두 차량이 동일 정류장을 실제 통과한 관측 구간이 모였을 때만 시간 간격을 표시한다. 차량·배차·탕·날짜·방향 변경, 오래된 위치와 공급 간 위치 차이를 구분한다. GPS를 공유하지 않는 차량의 위치·시간을 만들지 않는다. 추가 경기 API 호출은 없다.
- 일반 간격 음성은 동일한 근접 상태가 새 관측으로 180초 지속할 때 안내하고, 동일 상태 반복은 600초 간격이다. 관측 시간 간격이 예정의 80% 이상이면 정류장 수만으로 반복 경고하지 않는다. 회차 도착 임박·10분 전착·보호시설 경고를 우선한다.
- 5번 상행/하행 막차는 시간표의 명시적 종료 유형과 현재 방향으로 구분한다. 하행 막차의 상행 운행 구간에는 하행 막차 종료 조건을 적용하지 않는다. 예정 뒷차가 없어도 수신된 실제 차량은 표시한다. 상행 영업종료와 차고지 회송을 혼합하지 않는다.
- 앞뒤차 문구와 도착 예상 표시를 간소화하고 시각 토큰의 중간 줄바꿈을 막는다. 다음날 영업종료 시각을 명시한다. 동일 정류장의 제3 차량 때문에 다른 차량의 확인된 정류장 간격까지 사라지지 않게 보완한다.
- 웹 v89.9 / 정적 캐시 `soshin-ops-static-v899-field-gps-guidance` / Android versionCode96, versionName `0.96-field-gps-guidance`. 기존 서버81을 사용하며 운영 시간표·운행 실제 기록 원장은 변경하지 않았다.
- 사용자 승인 범위에서 [PR77](https://github.com/skyballpd-wq/BUS70-TEST/pull/77)의 최종 검증 head `77c2204407d86dd5e0296fad814d5d52ddc6280d`를 지정 병합했다. 병합 SHA `074fadcd9517df05eaf581313c6b68cb9666fc05`.
- Node 77개 파일의 검사와 최종 [Chromium/WebKit CI44746450660](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44746450660)가 통과했다. 7개 화면 크기·회전·20% 글자 확대·다음날 편도 막차·시간 토큰·미수신·구형 네이티브 예측 정책을 검사하고 최종 합성 화면을 확인했다. 일반 음성 180초/600초 지속 조건과 최신 위치·방향·차량 변경·공급 불일치 억제도 회귀 검사했다.
- 최종 head의 [Android 단위·서명 빌드44746443051](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44746443051)가 성공했다. [Android 에뮬레이터44744748731](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44744748731) 성공 후 최종 head까지 Android 소스가 동일함을 확인했다. APK SHA256 `5a3876ff114c176357748e28717728d957ad2111f0244ad164e7a91e4840ad5f`. manifest·v2 서명·내용 무결성과 v95와 동일한 인증서를 확인했으며 기존 설치본 위 업데이트용 APK를 제공한다.
- [Pages44746895247](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44746895247)의 빌드·배포가 성공했다. 실제 공개 서비스의 index.html·sw.js·driver-headway.js·driver-cockpit.js·driver-journey.js·driver-viewport.css 6개가 HTTP200이고 병합 검증본과 바이트가 일치했다.
- 실제 단말 설치·기사 로그인·음성 청취·실차 도착 예측 오차는 현장 확인이 남는다. ETA는 최근 GPS 이동 기반 산출이며 구간·시간대별 실차 이력 학습 모델이나 통계적 신뢰구간은 아니다. 앱 GPS를 공유하지 않는 차량의 위치는 생성하지 않는다. 야간 제한의 실제 서버 원인·계정 한도 정상화를 확인한 것은 아니다. 기술 작업 기록과 비공개 작업연계DB 완료 기록을 구분해 남긴다.

# v89.8 / Android95 — 웹·서버81 배포 및 APK 검증 완료

- 사용자 승인에 따라 [PR76](https://github.com/skyballpd-wq/BUS70-TEST/pull/76)의 최종 검증 head `7ffe1d5e23d84a7893eb11ccbf4eaf87601c712f`를 지정하여 병합했다. 병합 SHA `f1b120abbec10ae47187c5f157d9906f93d873c5`. GitHub 업로드·배포·비공개 시트 작업 기록 승인 범위에서 진행했다.
- 출발 시간표 바로 아래 실제 출발 기록, 회차 기준점 주변 예정·예상·기록, 도착 시간표 아래 회차 후 도착 예상 범위와 실제 도착 기록을 표시한다. 실제 기록이 우선하며 예측으로 운행일지를 쓰지 않는다. 운행일·차량·배차·탕·최신 GPS·자정·완료 상태를 구분한다.
- 앞뒤차는 예정 분/환산 정류장과 관측 분/정류장 수를 비교한다. 정상 수신 중 정류장 점프는 기존 실제 통과 이력을 보존하되 건너뛴 시각은 만들지 않는다. 관측 수집·만료·위치 미수신·같은 정류장 순서 불확실을 구분한다.
- 소장/마스터의 전체 차량 간격 화면은 등록 노선 전체 또는 선택 노선의 방향별 차량·정류장 간격·관측 시간 간격을 동시에 표시한다. 같은 정류장 차량은 묶고 오래된 위치의 간격은 비운다. 당일 확정 배차의 차량·기사 연결이 유일할 때만 개인 공지 대상으로 사용한다.
- 기본 경고는 2정류장 이하가 180초 지속할 때다. 노선별로 지속시간·정류장 수·좁음/벌어짐 분 기준을 설정하며 시간 기준은 초기 0(꺼짐)이다. 설정은 해당 소장/기기에만 저장한다. 새 공급 관측이 이어질 때만 누적하고 미수신·관측 공백·차량쌍 변경·방향 변경·화면 숨김 때 연속성을 끊는다. 화면을 열어 둔 동안 감시하며 서버 상시 감시는 아니다.
- 소장 확인 후 해당 기사·노선·전체 노선(당일 배차 기사) 공지 초안을 연다. 현재 차량 배차를 재확인하고 기존 대상 미리보기·확인 체크·직접 발송·멱등성·수신/재생/기사 확인 구분을 유지한다. 자동 발송하지 않는다. 소장 경고 음성은 직접 켠 뒤 사용하며 기사 공지는 전경 앱/로그인 기준이다. 닫힌 앱 푸시는 구현하지 않았다.
- 운영 Apps Script 세 파일의 최신 UI 원본을 읽어 필요한 함수만 반영하고 저장 후 일치를 확인했다. 기존 배포 URL·실행 계정·접근 범위를 유지하여 서버81 배포 완료를 확인했다. 배포 후 무효 세션 managerRouteLive 요청은 AUTH_REQUIRED로 거절됐다. 운영 배차·근태·운행·정비 원장은 수정하지 않았다.
- Node 76개 파일과 최종 [Chromium/WebKit44338670786](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44338670786) 검사가 모두 통과했다. 작은 화면·가로 화면·확대 글씨·공지 표시와 회차 문구/범례 겹침을 보정하고 최종 WebKit 화면도 직접 확인했다. 가장 작은 화면에서 공지가 열리면 날씨를 숨겨 운행 정보 공간을 확보한다. Android [서명 빌드44331763267](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44331763267)·[에뮬레이터44331763281](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44331763281)도 통과했다. APK 빌드 이후 Android 소스의 차이가 없음을 확인했다.
- [Pages44339212095](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/44339212095)의 빌드·배포가 성공했다. 공개 서비스의 index.html·sw.js·driver-cockpit.js·driver-headway.js·driver-journey.js·driver-viewport.css/js·manager-gap-alerts.js·manager-live.js·operations-notices.js 10개가 모두 HTTP200이며 병합된 검증본과 바이트가 일치했다. 실제 서비스 로그인 화면의 v89.8 표시를 확인했다.
- Android versionCode95 / versionName `0.95-journey-times`. 실제 출발·도착 시각 안내와 회차 후 도착 예상 안내, 지연·중복 억제 및 안전 음성 우선순위를 적용했다. APK SHA256 `6dc44a34ec258622b46636e7f9d4b6659f8063439ee2e22faeefeec94d1b839b`. manifest·v2 서명/내용 무결성·v94와 동일 인증서를 검증했다.
- 실제 단말 설치·기사/소장 로그인·음성 청취·실차 GPS는 현장 검증이 남는다. 공급 API 야간 미수신·요청 한도를 해결하거나 단말의 시간 산식과 일치한다고 보장하지 않는다. 미수신을 고장·기사 조작·운행 종료로 단정하지 않는다.
- 실제 기사에게 시험 공지를 보내지 않았다. 비공개 작업연계DB에 서버/APK 완료와 웹 최종 검증·병합·배포 결과를 나누어 남기며 과거 기록을 덮어쓰지 않는다.

# v89.7 / Android94 — 저장소 병합·웹 배포 완료

- 사용자 승인에 따라 [PR75](https://github.com/skyballpd-wq/BUS70-TEST/pull/75)의 검증 head `ad9d79f568eae67629f43eb6fd142e4a4399bb2b`를 지정 병합했다. 병합 SHA `4ac621bd372306b5ec6fc90891b47d74012235d2`.
- 앞뒤차 카드에서 예정 분 간격·환산 정류장 수와 실제 관측 시간·정류장 수를 위아래로 비교한다. 차량·배차상 기사·혼잡도는 아래에 모았다. 실제 시간은 이미 받은 동일 노선 응답의 같은 정류장 통과 관측으로 계산한 근삿값이며, 신선도·운행일·식별·방향·연속 순서를 확인한다. 근거가 부족하면 시간 대기로 남기고 추가 외부 API 요청은 하지 않는다.
- 일시 미수신 차량은 마지막 관측 신원만 최대 3분 유지하고 실제 간격·혼잡도는 비운다. 관측 차량 변경을 표시하고 재등장 차량의 통과 이력은 새로 수집한다. 미수신만으로 고장·기사 조작·운행 종료·추월을 단정하지 않는다. 기존 차간 간격·보호시설 음성 조건은 유지했다.
- 회차 기준점 이름에 예정·GPS 기반 예상·실제 기록을 모으고, 물리 방향전환 지점은 별도로 표시한다. 오래된 관측에는 예상을 비우고 실제 기록 뒤에는 예상을 숨긴다. 중복 회차 예정 표시를 줄였다. 작은 화면·가로 화면·공지·확대 글씨 및 화면 회전 복귀에서 겹침을 검사하고 보정했다.
- 연계·출발 기준점 자동 기록은 회차 후 순서, 올바른 정류장 occurrence, 신선한 GPS와 방향·속도, 방문 후 이탈을 확인한다. 실제 이동을 관측한 시각을 보존하며 예정시각을 실제로 만들지 않는다. 웹/iOS 공유 엔진과 Android에 적용했다. 기존 회차 전 연계 기록은 검토 필요로 표시하고 원장 실제시각은 변경하지 않았다. 다음날 예정·실제 기록 칸의 겹침도 보정했다.
- Node 74종, [Chromium/WebKit43847059557](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43847059557), [iOS 시뮬레이터·기기 컴파일43847059576](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43847059576), [Android 단위·APK43843757980](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43843757980), [Android 기기43842022207](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43842022207) 검사가 통과했다. 최종 합성 화면도 확인했다. Android 빌드 이후 변경은 웹 배치와 브라우저 검사뿐이며 네이티브 소스는 동일하다.
- [Pages43847943423](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43847943423) 성공. 실제 공개 index.html·sw.js·driver-cockpit.js·driver-headway.js·driver-viewport.js/css·driver-automation.js 7개가 HTTP200이고 검증본과 바이트가 일치했다. 웹 v89.7, 캐시 `soshin-ops-static-v897-field-comparison`.
- Android versionCode94 / versionName `0.94-ordered-checkpoints` APK 제공. SHA256 `1e1762f62d0db3e5517e314ed1686383fc9f7a7b7b1263084da3b0d2b4f22b5a`. 실제 manifest, v2 서명·내용 무결성 및 기존 v93과 동일 인증서를 확인했다. 네이티브 감지 보정에는 기존 앱 위 업데이트 설치가 필요하다.
- Apps Script 서버80 및 실제 운행·배차·정비 원장은 변경하지 않았다. 실물 휴대폰 설치·로그인·음성 청취·실차 GPS 검증은 별도다. 외부 공급의 야간 수신·요청 한도를 해결하거나 차량 단말기의 시간 간격과 일치한다고 보장하지 않는다. 현장 설명과 원본 자료는 비공개 작업연계DB에 보존한다.

# v89.6 K1 통합 보정 — 웹·서버 배포 완료 / Android93 제공

- 사용자가 수정본 저장소 등록, 검사 통과 후 배포, 서버 적용과 Google 로그인 복구를 명시 승인했다. [PR74](https://github.com/skyballpd-wq/BUS70-TEST/pull/74)의 검증 head `446fb7a1ccd80107b261489f904cb7eb43e32984`를 지정 병합했다. 병합 SHA `520f2362cc3c415dfcbcd164db06f4a99c4e2ab5`.
- 실제 영업종료·차고지 복귀 기록에 맞춘 음성, 90초 초과·중복 재생 억제, 물리 방향전환과 시간표 기준점 구분, 세로 원형·가로 타원형 진행률 및 기존 GBIS 응답의 혼잡도를 적용했다. 예정시각을 실제 기록으로 만들지 않는다.
- Web/iOS 공유 모듈과 Android의 오프라인 큐는 같은 배차의 순서를 유지하면서 다른 배차의 준비된 기록을 전송한다. 오류 재시도 대기시간을 저장하고 이전 로그인 요청이 새 사용자 화면·공지 수신 확인을 바꾸지 않도록 보정했다.
- 차량 현황에는 현재 운행일 배차만 연결한다. 자기 제출 정비 요청과 현재 차량 이력을 유지하며, 한 노선 조회에서도 같은 근무조의 다른 노선 기사·차량 중복을 경고한다. 전체 검토 범위와 후속 구조 작업은 `docs/K1_UPGRADE_REVIEW.md`에 기록했다. 전체 프로젝트 채팅 원문 열람을 완료했다는 의미는 아니다.
- 전체 Node 72개와 [Chromium/WebKit CI43574134591](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43574134591), [iOS 시뮬레이터 CI43574134605](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43574134605), [Android 빌드 CI43574030188](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43574030188), [Android 기기 CI43574030187](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43574030187)가 모두 통과했다. 가로 운행과 작은 화면 확대 글씨 합성 캡처도 확인했다.
- [Pages43574775062](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43574775062) 성공. 공개 index.html·sw.js·driver-cockpit.js·driver-viewport.js/css·driver-outbox.js·operations-notices.js·driver-automation.js·driver-headway.js 9개 HTTP200·검증본 바이트 일치. 캐시 `soshin-ops-static-v896-k1-audit`.
- Google 로그인 복구 후 운영 PublicTransitApi/ManagerDispatch/OperationsData를 다시 읽어 부분 적용했다. PublicTransitApi/OperationsData의 수정 전 원본은 저장소 main과 일치했고, ManagerDispatch의 기존 분할 읽기·운행일 연결 등 차이는 보존했다. 현재 운행일 변수·배차 읽기 재사용·자기 신고 조회도 해당 운영 함수에 반영했다. 운영에 없는 사고사진 모듈을 이번에 추가하지 않았다.
- 운영 기준으로 구성한 서버 검증본의 관련 검사 6종이 통과했다. 편집기 읽기 검사에서 노선별 정류장 조회, 미등록 사용자 권한 차단, 혼잡도 파싱 및 7개 업무 원장 내용 보존을 확인했다. 현재 운행일 확정배차는 0건이며 과거 자료로 대체하지 않았다. 세 파일 저장본 일치, 임시 검사 함수 제거와 재접속 후 저장 상태를 확인하고 기존 URL·실행 계정·접근 범위를 유지해 서버80 배포 완료 화면을 확인했다. 배포 후 무효 세션 요청은 HTTP200 `AUTH_REQUIRED`로 거부됐다.
- Android versionCode93 / versionName `0.93-reliable-dispatch-sync`의 APK를 생성했다. SHA256 `75db501e7e567cb19389da4434a8c33adc0e763e890e42da1f78148354d4d22d`. 실제 manifest와 기존 v92의 v2 서명 인증서 일치를 확인했다. 네이티브 음성·재전송 변경을 적용하려면 v93 업데이트 설치가 필요하다.
- 실물 휴대폰 설치, 실제 기사 로그인·음성 청취·실차 GPS 검증은 별도다. 외부 공급의 야간 수신·계정 한도 정상화를 보장하지 않는다. 예비기사 분리, 접속 현황, 정비 시간 여유·지연 통보·공지 원본 이미지, 사고사진 서버 구성 대조, iOS 실기기 서명 배포 및 대규모 부하 검증은 후속 항목으로 유지한다.

# v89.5.2 현장 표시 보정 — 웹 배포 완료

- 회차 없는 편도 운행의 원형 포인트를 출발지와 실제 영업 종료지로 구성한다. 고강차고지 출발 막탕이 종료지를 출발 지점으로 표시하거나 존재하지 않는 회차 시각을 표시하지 않는다. 구형 네이티브 연결에서도 화면 방향 문구는 편도 계획에 맞추며, 위치 판정과 실제 운행 기록 및 별도 차고지 복귀 기록은 변경하지 않는다.
- 긴 상태·정류장 이름으로 가로 화면 내용이 높아지면 첫 화면 높이를 늘려 운행기록 영역과 겹치지 않도록 보완한다. 원 안 글자는 원 크기에 맞추고 미확인 속도도 단위를 작게 표시한다. 안전 상태를 간추리되 음성 업데이트 필요·제한속도 미확인 표시는 보존한다.
- [PR73](https://github.com/skyballpd-wq/BUS70-TEST/pull/73) head `19ae0af77a230bb446e66903d9a58b8b94f5b2e7`의 [Chromium/WebKit CI 43559197482](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43559197482)가 모두 통과했다. 합성 자료로 7개 화면 크기의 막탕 포인트/방향, 회전, 긴 문구, 20% 글자 확대, 글자/눈금/하단 작업 비겹침 및 기존 정비·공지·자동 기록 회귀를 검사했다. 화면 산출물도 확인했다. 큰 글씨로 한 화면을 넘으면 정상 스크롤로 이어진다.
- 앞서 승인한 기사 화면 수정의 후속 보정으로 검증 head를 지정 병합했다. 병합 SHA `2063659c3c989b93bc4c7b3f87204008172fe0c7`. [Pages 43559505905](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43559505905) 성공 및 실제 index.html/sw.js/driver-cockpit.js/driver-viewport.js·css/maintenance-board.js/operations-notices.js 7개 HTTP200·검증본 바이트 일치 확인. 캐시는 `soshin-ops-static-v8952-field-layout`. 실물 단말·실차 검증은 별도다.
- 공급 정보의 HTTP429와 단말 GPS 수신은 독립 상태다. 공급 제한 중 앞뒤차 위치·간격을 예정 값으로 만들어 표시하지 않는다. 서버의 제한 원인·한도 사용량과 실제 기기의 음성 연결 버전은 별도 확인 대상으로 남긴다. 기존 보호시설 후보를 검증된 속도 단속 구간으로 승격하지 않는다.
- 서버79·Android91 변경 및 운영 원장 변경 없음. 정비 가능 시간 판단·지연 통보·공지 원본 이미지 첨부는 기존 후속 항목으로 유지한다. 공개 검증 자료에는 합성 자료만 사용하며 사용자 원본 화면과 기사별 운행 자료는 포함하지 않는다.

# v89.5.1 포인트 표시 간소화 — 웹 배포 완료

- 포인트 행을 원형 진행률 위·아래의 별도 공간으로 옮겨 12시·6시 방향 차량 눈금을 가리지 않도록 수정했다. 고강차고지/삼정복지회관으로 간소화하고 출발은 명칭 왼쪽, 도착·회차는 오른쪽에 표시한다. 전체 명칭은 접근성 설명과 상세 기록에 유지한다.
- 원 크기는 포인트 두 행을 제외한 가용 공간에 맞춘다. 짧은 화면에서는 여백을 줄이고 원·포인트 묶음을 가운데 정렬한다. 앞뒤차 카드·하단 운행관리 스크롤과 왕복/회차지 출발편의 시각 의미 및 실제 위치·기록 판정을 유지한다.
- [PR72](https://github.com/skyballpd-wq/BUS70-TEST/pull/72)의 코드 head `92079cd6b4bdfe6222b9730a00df2b8d5a34bb61`을 [Chromium/WebKit CI 43299657591](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43299657591)에서 검증했다. 합성 자료로 320×568부터 1008×392까지 세로·가로 7개 크기의 대기/운행/경계 차량 위치, 포인트·글자 겹침, 공지, 수신 장애 및 하단 스크롤 회귀를 검사하고 화면을 확인했다. 관련 Node 회귀 5종과 구문/차이 검사도 통과했다.
- 사용자가 정비·기사 화면 수정 배포를 승인하여 PR72 head `b36d2786d5192c35c2901c480479e9ea19c6432d`를 지정 병합했다. 병합 SHA `cc88bb2a90b93fa4e149d503089a38b13b1309b5`. 문서 포함 최종 head의 [CI 43300617366](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43300617366)와 [Pages 43301909257](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43301909257) 성공을 확인했다.
- 실제 서비스의 index.html, sw.js, driver-cockpit.js, driver-viewport.js/css, maintenance-board.js/css, operations-notices.js 8개가 HTTP200이며 검증본과 바이트 일치한다. 캐시는 `soshin-ops-static-v8951-point-labels`. 이미 배포된 정비소 복귀·점검 공유를 포함하며 서버79·Android91 네이티브 코드 변경 및 운영 원장 변경은 없다. 기존 설치자는 웹 갱신으로 적용한다. 실물 휴대폰·실차 운행 검증은 남아 있다.

# v89.5 정비소 복귀·점검 공유 — 웹·서버 배포 완료

- 사용자의 정비 기능 포함 게시·배포 승인으로 웹89.5와 Apps Script 서버79를 배포했다. Center 첫 화면 및 Master/Major ‘차량·정비’에 5·23·70번 차량 현황, 점검 대상 필터, 차고지 방면 남은 정류장과 접근 차량 강조를 제공한다. 정류장 위치·시간표 예정·실제 입고를 구분한다.
- Center/Master는 미완료 정비 건과 현재 운행일 확정 배차 기사를 미리 확인해 복귀 후 점검 또는 긴급 연락 요청을 보낸다. Major는 조회한다. 기존 기사 공지함·수신/음성재생/직접확인 기록을 재사용하며 대차·기사 변경·실제 입고/완료·취소·만료 후 전달을 차단한다. 실제 시험 발송·입출고/수리/배차/운행 기록 변경은 하지 않았다.
- [PR71](https://github.com/skyballpd-wq/BUS70-TEST/pull/71) head `e1059ddbf656daf14cdb90d91eade7b8188de2e0`를 지정 병합했다. 병합 SHA `81c6a377d72b1349309f2c51ea6169556ee052b3`. [최종 Chromium/WebKit CI 43256252313](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43256252313) 통과. 320/412/1180px 정비 화면, 필터, 미리보기, 유실 응답 재시도, 수신/취소, 장애·권한·세션 분리와 기존 회귀를 검사했다. 앞선 CI 화면도 직접 확인했다.
- 신규 공급 응답의 조회 시각이 요청 시작보다 늦을 수 있으므로, 위치 최신성 기준 시각을 공급 조회 완료 뒤 계산하도록 보완했다. 시간을 진행시키는 합성 회귀 검사 통과. 위치가 오래되거나 현재 위치를 받지 못하면 접근·진행 표시를 추정하지 않는다.
- 운영 Apps Script 원본에 ManagerDispatch 네 operation/특정 정비건 조회와 OperationsNotice feed 연결만 부분 반영하고 MaintenanceDispatch.gs를 추가했다. 세 파일을 저장 후 새로 읽어 검증본 일치를 확인했다. 임시 읽기 진단을 제거하고 기존 배포 ID·URL·실행 계정·접근 범위를 유지해 서버79 배포 완료를 확인했다. 무효 세션 요청은 HTTP200 `AUTH_REQUIRED`로 거부된다.
- 운영 읽기 진단에서 정비 현황, 역할 제한, 차량/정비/정비이력/배차/운행일지/사건 원장 내용 보존을 확인했다. 진단 중 기존 공급 상태 변경 로그가 추가될 수 있으므로 업무 원장과 공급 감사 로그를 구분했다. 편집기 실행의 일시 오류는 재실행 성공으로 해소했다. 배포 전 현재 운행일 확정 배차 없음과 공급 응답 미가용을 확인했으며 이를 정상 위치·실차 검증으로 표현하지 않는다.
- [Pages 43257562266](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43257562266) 성공. 공개 index.html·정비 JS/CSS·공지 JS·서비스워커를 HTTP200으로 읽어 검증본과 바이트 일치를 확인했다. Android91 네이티브 코드는 변경하지 않았으며 기존 설치자는 웹 갱신으로 적용한다. 현장 정비소 모니터·실물 휴대폰·기사 음성 수신은 추가 확인이 남아 있다. 앱을 닫거나 로그아웃한 기사에게는 푸시하지 않는다.
- 후속 검토: 복귀 예상/실제 도착과 다음 탕 사이 정비 가능 시간, 정비소 예상 작업시간·준비 여유·기사 휴식/배차 제약, 지연 위험의 소장/해당 기사 통보·대차 연결, 노선 공지 요약과 비공개 원본 이미지 첨부. 이번 배포는 자동 정비 시간 판단·지연 자동 전파·공지 이미지 첨부를 포함하지 않는다. 세부 내용은 MAINTENANCE_RETURN_BOARD.md에 기록했다.

# v89.4 공지·정비 회신 — 웹·서버 배포 완료, Android91 제공

- 사용자의 수정본 게시·배포 승인으로 웹89.4와 서버78을 배포했다. 소장/마스터의 전체·당일 배차·노선·개별 기사 공지, 기사 수신/음성 완료/직접 확인 구분, 정비소/마스터 접수 확인 및 기존 정비 이력 회신이 대상이다. 실제 기사에게 시험 공지를 발송하거나 실제 정비 상태를 바꾸지는 않았다.
- 노선 대상은 기본 소속이 아닌 현재 운행일 확정 배차로 계산하고 미리보기 이후 변경을 재검사한다. 저장 시 대상 ID를 고정하며 요청 ID 재시도로 중복 발송을 막는다. 공지는 지정 유효시간 또는 다음 운행일 경계 03:30 중 빠른 시점에 만료된다.
- 서버는 인증된 역할과 수신 대상 여부를 검사한다. 공지/취소 변경이력 및 별도 수신 DB를 기록한다. 본문/기사명/인증값은 브라우저 저장소에 저장하지 않는다. 새 시트는 실제 최초 쓰기 때 생성하며 조회는 생성하지 않는다.
- 운행 화면에는 한 줄 공지 표시를 추가한다. 상세·확인·음성 설정은 하단 공지함에 둔다. 운행 중 속도가 있거나 GPS가 불명확하면 수동 조작을 비활성화한다. 음성은 세션마다 명시적으로 켜며 긴급 공지만 자동 안내한다. 기기 재생 완료 콜백은 ‘재생’만 기록하고 기사 확인을 대신하지 않는다.
- 정비 접수 확인은 실제 입고·수리 완료·운행 가능 판정과 구분한다. 기존 정비 상태/차량 상태/입출고 시간을 바꾸지 않으며 원 요청기사·신고자·당일 해당 차량 배차기사에게 최근 7일 회신을 제공한다.
- 웹89.4 / 서버78 / Android versionCode 91, versionName 0.91-operations-notices. 신뢰한 앱 페이지·현재 세션·전면 화면에 한해 공지 TTS를 허용하고 안전 안내가 공지 음성을 중단할 수 있다. 로그아웃·화면 이탈·취소/만료·오래된 동기화 시 안내를 중단한다. 백그라운드 푸시와 미접속 기사 전달은 구현하지 않았다.
- [PR70](https://github.com/skyballpd-wq/BUS70-TEST/pull/70)의 head `394f943609a27c63a242736522cf5c63c2e99a89`를 지정하여 병합했다. 병합 SHA `f5b159d330b93ae778e736a0250c269c6783d5d0`. [Pages 43210258649](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43210258649) 성공 및 운영 index.html·sw.js·operations-notices.js/css·driver-viewport.js HTTP200/검증본 바이트 일치. 캐시 `soshin-ops-static-v894-operations-notices`.
- 합성 서버 검사: 권한/대상 분리, 당일 확정 배차, 변경된 미리보기 거부, 재시도, 감사 실패 전달 차단, 만료/취소, 별도 수신 상태, 정비 접수 멱등성 및 실제 기록 보존 통과. 클라이언트 상태 검사(응답 유실 재시도, 세션 분리, 재생 완료와 확인 구분, 중단/만료/전경·안전 음성 우선순위) 및 관련 기존 Node 회귀 9종 통과. [Chromium/WebKit 43208207763](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43208207763) 성공: 새 공지 화면·발송 재시도·세션 분리·주행 중 조작 제한·재생 완료 이벤트 및 작은 세로/가로 첫 화면 검증. 기존 회귀 검사 한 곳의 이전 캐시 버전 고정값을 새 버전으로 갱신 후 통과했다.
- [Android APK 43207808631](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43207808631) 단위 검사·서명 빌드 성공. APK SHA256 `bbe6fe5912c7b12a6c874cb0b8dce04c697a50a3db56f1010f13b168ff131f6b`; 실제 manifest의 versionCode91/name 및 이전 v90과 v2 서명 인증서 일치 확인. 이후 Android 소스 변경 없음. [Android 기기 검사 43207808687](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43207808687)는 기존 사진 선택창 종료 대기 한 건이 시간 초과했고 같은 소스 재실행에서 7건 모두 통과했다. 실제 단말 설치·공지 TTS 청취·실차 검증은 별도다.
- 운영 Apps Script 원본을 UI로 다시 읽어 7개 operation 연결과 정비 접수 확인 필드만 추가하고 OperationsNotice.gs를 저장했다. 운영에 빠져 있던 저장소의 요청 내 권한 조회 재사용도 반영하여 기사별 시트 반복 조회를 줄였다. 전체 파일 재조회 일치, 임시 읽기 전용 진단 함수 제거, 기존 배포 ID·URL·실행 계정·접근 범위 유지 및 서버78 배포 완료 화면 확인. 배포 후 무효 세션 요청은 HTTP200 `AUTH_REQUIRED`로 거절됐다.
- 운영 읽기 전용 검사에서 권한 없는 기사 요청 차단, 기사 공지 조회, 관리자 목록/전체 대상 미리보기, 정비·이력 열 구성을 확인했다. 오늘 확정 배차가 없으면 당일/노선 대상은 0명으로 거절하고 과거·미래 배차로 대신하지 않는다. 실제 당일 배차 기준 대상과 기기별 음성 전달은 사용 현장에서 추가 확인한다. 진단 결과의 개인별 자료·계정 값은 공개 기록에 포함하지 않는다.

# v89.3 현장 간격·안전시설 안내 개선 — 웹·서버 배포 완료

- 사용자 배포 승인으로 웹 v89.3을 반영했다. Android versionCode 90 / versionName 0.90-field-headways 설치파일을 제공한다. Apps Script 기존 배포를 서버 77로 갱신하고 CCTV API 실접속 검사 결과를 확인했다. 기존 출발 자동기록 판정은 변경하지 않는다. 서버·웹·APK 설치·실차 음성 검증은 별개다.
- [PR69](https://github.com/skyballpd-wq/BUS70-TEST/pull/69)의 검증 head `be49c78faa6f30b1674098a00887fea9cd516057`를 지정 병합했다. 병합 SHA `6caf456103b55a129571580d013a565c895a4188`. [Pages 43175677770](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43175677770) 성공. 운영 index.html·sw.js·driver-automation.js·road-safety.js HTTP 200 및 검증본 바이트 일치 확인. 캐시 `soshin-ops-static-v893-field-headways`.
- 2026-11-12 Google 인증 복구 후 운영 AuthStep9/PublicTransitApi/RoadSafety 원본을 대조하여 부분 적용했다. 운영에 이미 존재하던 차이는 보존했고 관련 검사 6종이 통과했다. 저장 후 재조회 일치와 임시 검사 함수 제거를 확인하고 기존 배포를 서버 77로 갱신했다. 배포 완료 화면, 기존 URL·실행 계정·접근 범위 유지를 확인했다.
- 실제 DB 읽기 검사에서 5·23·70번의 확정 배차 차량번호·기사명 연결, 허용 필드만 반환, 노선별 단일 회차점 및 보호시설 안내 후보를 확인했다. 과거 예정 간격의 노선 범위도 재검증했다. 운영 DB의 배차·실제 기록을 쓰는 시험은 수행하지 않았다. 운영 코드에 누락돼 있던 시트와 동일한 초 단위 반올림 표시를 반영했으며 원본 Date 값과 실제 운행시각은 변경하지 않았다.
- Android90 고정 서명 APK의 SHA-256 `f2d6e7e145bd247c892c35a980e13e6aa108ce80ab15f0b655a1fa54bb93e1c3`을 전달 직전에 재확인했다. 실제 단말 설치 및 실차 음성 검증 완료를 의미하지 않는다. 기사명·보호시설 후보·신규 한도 진단의 서버 연계는 반영했으며 실제 운행 중 수신·음성 확인은 별도다.
- 동일 노선·운행일·방향의 실제 앞뒤차 2대를 구분하고 기존 앞뒤차 박스에 차량번호·배차 기사명·정류장 간격을 표시한다. 실제 운행일지와 확인된 배차를 대조하며 사번·연락처·계정 자료는 내려주지 않는다. 동일 차량의 복수 운행자가 구별되지 않으면 이름을 추정하지 않는다.
- 앞차를 강조하고 최근 3개 이상 정류장 이동시간으로 예정 간격을 정류장 수로 환산한다. 관측 부족 시 계산하지 않으며 추정값은 실제 통과시각으로 저장하지 않는다. 2정류장 이내 음성은 최신 위치·8초 지속·3분 반복 제한을 적용한다. 앞차 안내가 우선이며 혼잡시간을 예외로 처리하지 않는다.
- 앱 GPS 45초·공급 조회 60초 이후에는 회색 이전 위치로 최대 180초만 표시한다. 수신 중단 때 오래된 간격으로 음성을 발생시키지 않는다. 원형 방향은 노선 정류장 발생 순번으로 구별한다.
- 서버 운행기록의 예정 간격 계산에 노선·날짜·버전 범위를 보강하고 공지된 앞뒤 순차 발차 조정을 대조한다. 과거 실제 기록은 바꾸지 않는다.
- 공식 어린이보호구역 자료의 시설 대표좌표로 노선 방향에 맞는 보호시설 인근 주의 안내를 추가한다. 이 자료로 보호구역 경계·제한속도·단속카메라 종류·범칙금을 만들어 안내하지 않는다. 검증된 기존 구간 경고와 별도로 처리한다. 공식 단속카메라 원본 파일 확보는 접속 실패로 미완료이며 실제 단속구간 활성화를 주장하지 않는다.
- HTTP 429 외 공공데이터 게이트웨이 XML/JSON 한도 코드 22/23도 구분해 공통 재시도 대기 및 집계·상태 변경 로그에 남긴다. 17시 장애의 실제 원인은 해당 시간대 서버 진단 원본과 대조해야 한다.
- 날씨 마지막 수신값은 유효시간 내에서 갱신 중으로 표시하고 야간 맑음 아이콘과 SVG 정렬을 보완한다.
- 새 간격·보호시설 음성은 웹 화면이 켜진 동안 작동한다. Android 90은 별도 전경 음성 연결을 추가하며 기존 89 설치본에서 새 네이티브 음성 기능이 생긴 것으로 표시하지 않는다. iPhone·실차 음성은 검증 전이다.
- 큰 세로 화면에서는 글자와 원형 표시를 키우고, 작은 화면은 박스 내부 줄바꿈과 가로 넘침을 검사한다. 이전 위치는 오래된 정류장 간격을 현재 간격처럼 쓰지 않고 회색 위치·경과시간으로만 표시한다.
- 사용자 제공 2026-11-12 신청 화면: 경찰청 보호구역 API는 심의/신청 상태, 행정안전부 CCTV API는 승인 상태다. 공식 명세는 각각 https://www.data.go.kr/data/15142010/openapi.do (보호구역 geometry), https://www.data.go.kr/data/15155042/openapi.do (일반 CCTV 설치 목적·위치 등)다. 방범·교통정보용 CCTV를 속도단속 카메라로 간주하지 않는다.
- `BUS70_inspectCctvApi()`는 편집기 전용 1건 연결·응답 구조 검사다. 기존 서버 비밀속성을 사용하고 15분 캐시를 적용하며 인증키·요청 URL·원본 응답·항목 값 없이 상태/필드명만 로그·이력에 남긴다. 운영 편집기에서 실행한 결과 HTTP 200 내 공공데이터 게이트웨이 JSON 오류 코드 04를 확인했다. 공식 GET /info 및 요청 변수와 대조했고, 오류의 단일 원인이나 인증키 불일치는 확정하지 않았다. JSON 게이트웨이 오류도 값 노출 없이 코드만 분류하도록 보완하고 합성 회귀 검사를 통과했다. 검사 결과는 비공개 변경이력에 기록했으며, CCTV 자료 수신·자동 수집·구간 승격·단속 경고 활성화는 완료하지 않았다. 경찰청 API 승인과 실제 응답의 설치 목적·좌표·방향·제한속도 자료 검증이 남았다.
- 배포 전 운영 기준은 웹 v89.2.1 / 서버 76 / Android 89였다. 현재 웹 v89.3 / 서버 77 배포 완료 / Android90 설치파일 제공, 실제 설치 확인 전이다.
- 로컬 관련 Node 회귀 검사(출발·기록시각·예정간격·수신중단·날씨·보호시설·CCTV 검사 비밀값 비노출) 통과. 전체 Node 검사 중 기존 기준에서도 실패하는 frontend-resilience/navigation-reacquisition/current-vehicle-scope/pilot-readiness 4건은 별도 미해결이다. 로컬 브라우저 socket 제한으로 화면 검사는 CI에서 실행한다.
- 구현 코드 `20aa5b8a0da9f4f3db368d66e26dcc209f066ce5`의 [Chrome·WebKit CI 43170321411](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43170321411) 통과. 320×568, 360×640, 390×664, 412×780, 432×900, 844×390, 1008×392에서 정상·환산간격·이전위치·중단·상세펼침·탕전환 화면의 첫 화면 적합성, 박스 내부 글자 넘침·겹침 및 하단 작업 접근을 검사했다. 사용자 원본·실명·좌표·인증값은 합성 시험 자료에 포함하지 않는다.
- [Android 단위 검사·고정 서명 빌드](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/43168272721) 성공. versionCode 90 / versionName 0.90-field-headways. 다운로드한 app-release.apk SHA-256 `f2d6e7e145bd247c892c35a980e13e6aa108ce80ab15f0b655a1fa54bb93e1c3`. 빌드 후 네이티브 코드 변경 없음. 실제 설치·잠금 복귀·실차 음성과 iPhone 단말은 미검증이다.
- 비공개 운행일지의 잘못된 예정 뒷차간격 한 셀을 당일 확정 시간표·발차조정 원본과 대조해 정정했고 변경이력·대상 재조회로 실제 기록 보존을 확인했다. 개인별 원본과 정확한 대상은 작업연계DB에서 확인한다.

# v88.2.1 대체 차량 4자리 검색 — 운영 웹 반영 완료

- 차량번호 4자리가 정확히 일치하는 대차 가능 차량이 한 대이면 대체 차량 선택과 변경 미리보기를 자동 갱신한다. 입력이 없으면 전체 노선의 대차 가능 차량·예비차를 드롭다운으로 제공한다. 부분 입력은 검색만 하며, 검색어를 지우면 전체 가용 목록을 복원한다.
- 원차·이미 배차된 차량·미결 정비 차량은 자동 선택하지 않는다. 검색 결과에서 선택 불가 사유를 안내하며, 동일한 4자리 번호가 여러 대이면 직접 확인하도록 한다. 없는 번호는 차량 등록 경로를 안내한다. 검색/선택 변경 시 확인 체크를 해제하고 명시적 저장 전에는 배차를 변경하지 않는다.
- [PR64](https://github.com/skyballpd-wq/BUS70-TEST/pull/64)의 검증 head `d3eef5012e93a68d140ee86e50db236d58edcfcc`를 지정 병합했다. 병합 SHA `3f3fcb5cca9cb703720094301599f7ce2ab18046`. [CI 42481725642](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42481725642)의 Chromium·WebKit 및 관련 회귀 검사 통과. 320/360/412/1280px에서 자동 선택·빈 검색 전체 목록·부분 검색·선택 불가/중복/미등록 번호·미리보기·확인 해제·명시적 저장을 합성 데이터로 확인했다. 차량 대차 및 GBIS 복구 Node 검사와 구문 검사도 통과했다.
- [Pages 42481870999](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42481870999) 성공. 운영 index.html·manager-replacement.js·sw.js HTTP 200 및 검증본 바이트 일치. 웹 v88.2.1, 캐시 `soshin-ops-static-v8821-vehicle-search`.
- Apps Script 서버 74 및 Android v88 유지. 서버·네이티브 코드는 변경하지 않았으며 APK 재설치가 필요 없다. 운영 대차 이력은 읽기만 했고 기존 배차·정비 기록을 변경하지 않았다. 합성 브라우저 검증과 실제 단말의 현장 확인을 구분한다.

# v88.2 차량 대차 — 웹·서버 74 운영 반영 완료

- 소장 업무 홈·배차·시간표·차량·정비에서 전용 차량 대차 화면에 진입한다. 발생/통보일시(KST)와 배차 적용일을 분리하고 전체 노선 차량 검색 및 미등록 차량 등록을 제공한다.
- 선택 날짜의 확정 배차 한 건만 변경한다. 기사·시간표·운행 실제 기록·차량 소속을 보존한다. 적용일 중복 배차·정비 상태·운행가능일·최신 배차 revision을 재검사한다. 고장·점검은 기존 미결 정비를 연결하거나 접수하며 완료시키지 않는다.
- 비공개 차량대차DB에 요청ID·처리자·시각·적용일·원차/대체차·사유·변경 전후 및 처리 상태를 기록한다. 동일 요청 응답 재확인과 쓰기 오류 원복을 검증한다. 처리중/복구필요 이력은 추가 대차를 차단하고 마스터 확인이 필요하다.
- [PR63](https://github.com/skyballpd-wq/BUS70-TEST/pull/63)의 head `0a662588e866f07ca0901523351c02720ed6c688`를 지정 병합했다. 병합 SHA `d62db32ad7a2935359557d5cd5d63ea51bcb8ac3`. [CI 42472285730](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42472285730)의 Chromium·WebKit 및 관련 회귀 검사 통과. 320/360/412/1280px 화면, 전체 노선 검색, 명시적 신규 차량 등록, 응답 유실 후 동일 요청 재확인, 세션 초기화, 화면 가로 넘침을 합성 데이터로 검사했다. 서버 단위 검사는 권한·날짜 분리·중복 배차·최신 revision·재시도·오류 원복·기존 시간표/운행/정비 보존을 확인했다.
- [Pages 42472407583](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42472407583) 성공. 운영 index.html·manager-replacement.js·sw.js HTTP 200 및 로컬 검증본 바이트 일치. 운영 웹의 v88.2 표시 확인. [Android 42472407912](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42472407912) 성공; 네이티브 수정·새 설치파일 배포는 하지 않았다.
- Apps Script는 운영 ManagerDispatch 원본의 다른 변경을 보존하여 3개 operation 연결만 추가하고 VehicleReplacement 모듈을 추가했다. 편집기 전체 내용 재조회 일치 및 운영 자료 읽기 전용 검사 통과. 기존 배포 ID·실행 계정·접근 범위를 유지하여 서버 74 배포 완료(2026-11-08 19:40 KST). 배포 endpoint의 무효 토큰 요청은 HTTP 200 AUTH_REQUIRED로 거절됐다.
- 실제 배차 변경·신규 차량 등록·정비 접수는 검증을 위해 실행하지 않았다. 실제 관리자 계정의 대차 저장과 실물 모바일 사용은 현장 확인이 남아 있다. 소장 안내 PDF는 비공개로 제공하며 합성 기사·차량의 검증 화면을 사용했다.
- Android 네이티브 수정 없음. 기존 v88에서 운영 웹 새로고침으로 사용할 수 있으며 APK 재설치 대상 변경이 아니다.

# v88.1 기사 본인 가입 신청 — 웹·서버 73 운영 반영 완료

- 기사 본인이 성명·6자리 사원번호·노선을 신청하고 마스터가 기존 기사에 연결하거나 새 기사로 승인한다. 신청만으로 기사DB·운영계정·배차를 변경하지 않는다. 기존 기사ID·근무조·노선·기사구분·사번구분·배차 이력을 보존하고 중복 사번·퇴직·운영계정 연결·오래된 승인 화면을 차단한다.
- 휴대폰 무작위 확인 토큰으로만 신청 상태를 조회한다. 서버에는 해시만 보관하고 승인 후 1회 세션으로 전환한다. 같은 개인 휴대폰에서 7일간 앱이 열린 동안 20초 주기로 확인한다. 승인 후 일반 성명·사번 로그인도 가능하다. 실제 기사 승인 권한은 마스터에게 있으며 이번 검증에서는 실제 기사 신청·승인을 하지 않았다.
- [PR62](https://github.com/skyballpd-wq/BUS70-TEST/pull/62) 검토 head `90e12230b85e49965b4af8ba54bd4e0b3c3253ad`를 지정 병합했다. 병합 SHA `9f154357ccc7ba7140dcf8811e7c47bc0f809410`. [Chrome/WebKit CI 42463427491](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42463427491)에서 320/360/412px의 신청·대기·승인·자동 로그인·로그아웃·마스터 확인 및 가로 넘침을 검사했다. WebKit select 폭 문제는 수정 후 통과했다. [Android CI 42463423556](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42463423556) 성공. 네이티브 코드는 변경하지 않고 기존 서명된 v88 설치파일을 유지한다.
- [Pages 42463790404](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42463790404) 성공. 운영 index.html·driver-signup.js·sw.js HTTP 200 및 검증본 바이트 일치. 실제 운영 웹에서 v88.1 신규 신청 항목과 70번 기본값을 확인했다.
- Apps Script 운영 AuthStep9 최신 원본 전체를 다시 읽고 다른 수정은 보존한 채 7줄 연결과 DriverSignup 모듈만 추가했다. 저장 후 새로고침하여 두 파일 전체 일치 확인. 운영 환경의 잘못된 입력·잘못된 확인 토큰·비마스터 목록/승인 차단·기사/신청 DB 열 검사를 모두 통과했다. 신규 가입신청DB는 13열 헤더만 있으며 실제 신청 행 0개. 검증용 함수 제거 후 기존 배포 ID·실행 계정·공개 설정을 유지하여 서버 버전 73 배포 완료(2026-11-08 17:40 KST).
- 로컬 승인/중복/권한/만료/선행 0 보존, 날짜·세션 복구·관리자·초기 로딩·GBIS 복구 검사 통과. 기존 frontend-resilience 정규식 및 authstep9 ROUTE_PROGRESS 기대 실패는 변경 전 기준에서도 재현되어 별도 미해결이다. 실제 단말 설치·현장 운행·실제 기사의 신청/승인은 이번 검증 범위가 아니다.
- 단톡방 배포용 ZIP은 기존 v88 APK, 설치/로그인/운행 안내 PNG 3장, 3쪽 PDF, README를 포함한다. APK SHA-256 `1fe3bcf0e8f916f36ff3c6ba10daf5a9204263fcfcec27be774988d3e49989bf`. 안내의 모든 PDF 페이지를 렌더링하여 확인하고 ZIP 무결성·내부 APK 해시를 확인했다. 안내에는 Android 전용, 기존 앱 위 업데이트, 개인 휴대폰 자동 확인 조건, 미등록 안전구간의 실제 도로 경고 비활성을 명시한다. 개인 정보나 원본 운영 DB는 공개 저장소에 넣지 않는다.

# v88 출발 재수신·예정 간격·공공 차량 위치 — 웹 v88·서버 72 배포 완료

- 같은 기점/종점 좌표는 정류장 발생 순번과 탕 단계로 구분한다. GPS 단절 시 이동 증거와 함께 출발지 방문까지 삭제하던 경로를 수정했다. 이번 탕에서 확인한 방문은 최대 2시간 유지하되 이동 증거는 새로 쌓고 단절 구간의 시각은 추정하지 않는다. 낮은 속도의 출발 후보는 신선한 배정차량 GBIS 출발 상태와 기점 순번이 일치할 때만 보존하며 독립 출발 확정 조건을 유지한다. Android는 오래된 위치 수신 복구와 화면 복귀 시 상태 재동기화를 추가한다.
- 예정 앞뒤차 분 간격을 복원하고 정류장·운행 지점명은 단어/연결구 단위로 줄바꿈한다. GBIS 미가입 차량은 정류장 순번 기준 참고 위치로 표시한다. 조회시각과 실제 관측시각을 구분하며 속도·GPS 좌표를 만들어 넣지 않는다. 왕복 순번·경계 정차 제외·차량 중복/식별 모호성·오래된 위치 제외를 검사한다.
- 안전운전 선택/해제·음성 시험과 Android 서비스의 검증 구간 음성 판정을 추가했다. 검증된 방향·제한속도·유효기간 자료가 없으면 실제 도로 경고는 비활성이다. 카카오내비 SDK 또는 실운행 단속카메라 안내가 완료된 것으로 표현하지 않는다. 완료 후 회송 및 최초 영업 전 이동을 운행 기록으로 만들지 않는다.
- 2026-11-08 사용자의 설치파일·운영 병합·Google 재로그인·서버 편집 실행 승인 후 [PR61](https://github.com/skyballpd-wq/BUS70-TEST/pull/61)을 검토 head `54aa2fe7218fc116729f76d55c31bafdd8599b5c` 지정 병합했다. 병합 SHA `dc0844dea02c47e5b2e7025fcac7d43e8eb2e5b3`, [Pages 42441420350](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42441420350) 성공. 운영 index.html·driver-automation.js·driver-cockpit.js·sw.js HTTP 200 및 검증본 바이트 일치를 확인했다. 이전 자동 검토로 보류된 병합은 이번 직접 승인으로 완료됐다.
- Apps Script 기존 운영 원본 PublicTransitApi의 cross-check/fleet 부분만 적용하여 다른 선행 변경을 보존했다. 저장 후 편집기 재시작·전체 문자열 일치, 임시 검사 함수 제거 확인. 기존 배포를 서버 72로 갱신하고 완료 화면·기존 URL·실행 계정·접근 범위 유지를 확인했다. 실제 운행 원장 변경 시험 없음.
- 읽기 전용 서버 검사: 5/23/70번 GBIS 조회 성공, 정류장 114/93/106개, 당시 공급 차량·fleet·cross-check fleet 수 13/9/5대 일치. 전 항목이 PROVIDER_STOP_REFERENCE이며 관측시각 null, 속도·위경도 미조작 조건 통과. 이 수치는 검사 순간의 조회 결과이며 실차 검증을 대신하지 않는다.
- 검증 head의 관련 Node 회귀 검사, [Chrome/WebKit 42440667340](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42440667340), [Android 단위 검사·서명 빌드 42440664769](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42440664769), [iOS pilot 42440667320](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42440667320) 통과. 320/360/412px 및 150% 확대 글자 화면을 확인했다. 서명된 iOS 배포는 하지 않았다.
- 전달 APK `kr.bus70.driver`, versionCode 88 / `0.88-field-recovery`, SHA-256 `1fe3bcf0e8f916f36ff3c6ba10daf5a9204263fcfcec27be774988d3e49989bf`. v2 서명 인증서가 기존 설치본과 일치한다. 웹 v88·서버 72 운영 반영 완료, 네이티브 수정 이용에는 Android v88 업데이트가 필요하다.
- 남은 확인: 실제 휴대폰 설치·잠금 후 복귀·반복 탕 출발 정확도·음성 재생. 개별 현장 출발 오차의 원인은 연속 GPS 자료 없이 확정하지 않는다. 검증된 안전운전 구간 자료가 없어 실제 도로 경고는 비활성이다. 개인별 배치·운행 기록은 비공개 작업연계DB에서 확인한다.

# v87 정류장 간격·간결 표시 — 웹 v87·서버 71 배포 완료

- 2026-11-07 KST: 사용자의 직접 공개 승인으로 보류된 업로드를 재개했다. 검토 head `55751644f0eb44f3b6ae635366051248fc3e33f5`의 [Chrome/WebKit CI 42279323715](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42279323715) 두 작업이 통과했다. [PR 60](https://github.com/skyballpd-wq/BUS70-TEST/pull/60)을 검토 head 지정으로 병합했고 병합 SHA는 `886e60c4bbb3a09d364a588fb8fddc801886070e`다.
- [Pages 42279812688](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42279812688) 배포 성공. 운영 index.html·driver-cockpit.js·sw.js의 HTTP 200 및 검증본 바이트 일치를 확인했다. 웹 v87 / Android versionCode 86 / Apps Script 71이며 이번 작업에서 Android·서버를 다시 배포하지 않았다.

- 원형 눈금에서 실제 정류장 순서로 가까운 앞차 2대(파랑), 뒷차 2대(주황), 내 차의 마지막 통과 정류장(보라)을 표시한다. 각 방향의 두 차량이 같은 정류장에 있으면 해당 눈금을 두 줄로 나눈다. 내 차와 같은 정류장으로만 확인되는 차량은 앞뒤 순서를 임의 추정하지 않으며 다른 차량의 표시는 유지한다. 왕복 노선의 정류장 발생 순번을 사용하므로 회차 경계를 지나도 연결되고, 종점을 출발점으로 순환시켜 해석하지 않는다.
- 서버가 운행일·노선·기사·배차·차량·순차·탕을 실제 운행일지와 대조해 running을 제공한다. 실제 출발 전, 도착 완료, 이전 탕 위치는 이 표시에 사용하지 않는다. 중복 완료 기록이 있으면 완료를 우선한다. 앱 GPS는 정차 중에도 15초 주기로 전송하며 눈금에서는 45초를 넘긴 위치·정확도 불량·미확인 상태를 제외한다. 화면에는 짧은 색상 범례만 두고 분 단위 간격과 긴 앞뒤차 설명을 제거했다. 시간 간격 기록은 이력에서 유지한다.
- 날씨는 그림문자와 기온으로 표시하며 관측 출처·시각은 접근성 설명과 도움말에 둔다. 미수신·오래된 관측은 날씨를 만들어 표시하지 않는다.
- 공유 PNG는 이름·기점을 세로로, 순차는 숫자만, 시각·차량번호 뒤 3자리는 가로 숫자로 그린다. 40개 순차까지 한 줄로 유지하고 초과 명단은 글자 크기를 유지해 다음 줄로 배치한다. 미지정·조회 누락 표시, 배차 원본 불변, 오래된 이미지 공유 차단과 기존 Android 공유·저장 연동을 보존했다.
- 검증: 관련 Node 검사 및 최신 Chrome/WebKit CI 통과. 320/360/412px 원형 눈금·기록 화면·소장 저장/실패/지원기사 흐름과 PNG 공유/저장을 합성 자료로 확인했다. 11/18/27/40/80개 합성 명단의 순차 보존·한 줄 배치·실제 글자 경계·PNG 크기를 확인했다. 실물 휴대폰의 소장 저장·실차 GPS는 미검증이다.
- AuthStep9만 기존 서버 원본에 부분 적용했고 재시작 후 저장본 전수 문자열 일치, 임시 읽기 검사 함수 제거를 확인했다. 기존 배포를 서버 버전 71로 갱신하여 완료 화면과 URL·권한 유지를 확인했다. 운영 배차와 운행일지를 변경하는 시험은 하지 않았다.
- 남은 확인: 실제 소장 모바일 저장, 운행 중 네 차량 위치 송수신·종료 후 제거, 실차 음성. 검증된 방향·제한속도·단속구간 자료가 없어 과속 경고는 비활성 상태다. 아래 이전 기록의 웹 업로드 보류는 이번 배포 완료로 해소됐으며 운영 DB·개인별 원본은 비공개 기록에서 확인한다.

# v87 현장 개선 — 서버 70 배포 완료, 웹 업로드 승인 차단

- Apps Script 기존 배포를 버전 70으로 갱신하고 배포 완료 화면·기존 URL·실행 계정·접근 범위 유지를 확인했다. AuthStep9/PrivateRouteStore/ManagerDispatch/Route5Schedule 및 신규 RoadSafety를 저장 후 편집기를 다시 열어 5개 파일 전수 문자열 대조했다. 운영 서버에 이미 있던 운행일 생성·연결과 추가 열 보존을 유지했다. 공개 저장소의 ManagerDispatch 전체를 그대로 덮어쓰면 이 선행 운영 변경이 사라질 수 있으므로 다음 배포도 원본 대조 후 부분 적용해야 한다.
- 임시 읽기 전용 검사에서 월간명단의 월 범위·양성 노선 제외·타노선 기사ID 휴무·기존 당일 확정배차 조회·회차장소 보존·미검증 안전자료 비활성을 확인했다. 검사 함수는 삭제 후 저장본에서 제거를 재확인하고 배포했다. 실제 소장 모바일 저장·실차 GPS·음성 검증과 웹 v87 공개 업로드는 남아 있다. 운영 DB의 구체적인 인원·일정·근거는 비공개 작업연계DB에 기록한다.

- 월간근무명단DB를 조회일의 월에만 적용하는 읽기 전용 후보 명단으로 추가한다. 실제 소속·사번·과거 배차는 바꾸지 않는다. 70번 양성 노선에는 월간 고정 명단을 적용하지 않는다. 예비기사의 확정 휴무는 노선이 달라도 기사ID로 연결하며 동명이인과 미확정 이름 연결을 분리한다. 월 경계·명단 취소·타노선 휴무·동명이인·기존 확정 배차 보존 검사를 추가했다. 실제 명단과 원본은 비공개 DB에만 보관한다.
- 제공된 어린이보호구역 JSON/XLS는 빈 값 표기 정규화 후 일치했다. 시설 좌표·CCTV 설치 여부는 단속카메라의 방향·제한속도·구역 경계를 대신하지 않는다. 노선 정류장 연결선 주변 시설은 비공개 후보 DB로 분리하며, 검증된 경고구간 DB로 승격하지 않는다. 제공된 신호등 자료에도 단속카메라·제한속도 정보가 없다. 경고음 활성화에는 별도 구간 검증이 남아 있다.
- 기존 기능 head `62ece705571bd7746ba38dc267f855941f3105c1`의 Chrome/WebKit CI `40911824852`가 통과했다. 이후 작은 화면 체크박스·월간명단·휴무 연결은 로컬 `32a9a81` 추가 수정본이다. 관련 Node 4종과 추가 월간/타노선 검사 통과. 공개 소스 업로드는 기존 승인 근거와 공개 endpoint 바이트 일치를 확인한 뒤에도 자동 검토에서 거절됐다. 이유는 운영 endpoint 및 로직을 포함한 전체 소스의 이번 공개에 대한 직접 승인이 필요하다는 것이며, 우회 업로드·병합·웹 배포를 하지 않았다. 이후 보안 로그인으로 서버 편집 접근이 복구되어 서버 70만 별도로 배포했다.

- 전철 연계 중간지점 시각과 회차지를 분리한다. 중간 기준시각이 회차시각과 같더라도 회차 장소를 지우지 않는다. 기사 화면에 연계 출발과 자정 이후 익일 표시를 추가한다. 원본별 정정과 근거는 비공개 작업연계DB에 기록한다.
- 같은 노선·운행일·진행방향의 앱 GPS를 정류장 눈금 위 앞차(파랑)/뒷차(주황)로 표시한다. 30초 초과는 지연, 90초 초과·정확도 불량·같은 정류장 순서 불명은 위치를 추정하지 않는다. 상대 차량의 앱 GPS 송신이 필요하며 GBIS 위치 지연 자체를 해결한 것은 아니다. 내 차량 화살표를 눈금 폭에 맞춰 축소한다.
- 소장 저장 버튼·결과를 상단에 유지하고 저장 응답의 노선/날짜/배차를 대조한 뒤 화면을 다시 그린다. 실패 시 입력을 유지하고 타노선 지원기사 선택과 사유를 제공한다. 서버 수정은 기존 배차 ID와 추가 열을 보존하며 기사/차량 변경 시 재확인을 요구한다. 실제 현장 저장 장애의 단일 원인은 아직 확정하지 않았다.
- 안전경고는 신선한 GPS·속도·진행방향과 검증된 구간 자료로 전방 접근/과속을 판정하는 전경 웹 기능을 준비했다. 방향·제한속도·유효기간이 있는 비공개 안전운전구역DB가 필요하다. 현재 자료 미등록이며 실운행 경고가 활성화된 상태가 아니다. 화면 잠금/배경 음성은 구현하지 않았고 실제 차량 음성 검증도 남아 있다.
- 관련 Node 검사 11종 통과. Chrome/WebKit 320/360/412px 저장·실패·지원기사·연계시각·원형 표시를 CI로 검증했다. 웹 v87 소스 준비, 운영 웹은 v86.1·Android 86 유지. Apps Script는 70으로 배포했다. 운영 중 실제 기사·차량 재배정이나 기록 변경으로 시험하지 않았다.

# v86.1 현재 탕 표시·날짜 선택 — 웹 배포 완료, 실물 휴대폰 확인 대기

- 현재 운행 대상으로 선택된 탕에서만 한국 날짜·요일·시각, 날씨·관측시각 및 실시간 진행률 원을 표시한다. 완료한 탕·다른 탕·과거/미래 날짜 조회에서는 실시간 영역을 숨긴다. 출발 자동 감지가 지연된 현재 탕도 기존 진행률 표시 조건을 유지한다.
- 날짜 선택을 접힌 메뉴에서 직접 선택하는 한 줄 입력으로 바꾸고 변경 안내 문구·중복 라벨을 제거했다. 화면 읽기용 이름과 44px 터치 높이, 날짜 변경 즉시 조회, 시간 형식 선택을 유지한다.
- 비현재 탕 조회에서는 날씨 요청을 생략하고 기존 10분 캐시를 유지한다. 진행률은 실제 위치·정류장 진행값에 따라 갱신하며 시간 경과만으로 증가시키지 않는다.
- 웹 v86.1, 캐시 `soshin-ops-static-v861-live-trip-display`. Android versionCode 86 / versionName 0.86-trip-results 및 Apps Script 69 유지. 이번 변경은 웹 화면 수정으로 APK 재설치가 필요 없다.
- 관련 Node 검사 5종과 검증 head `2a61fc17805161db51819aed8e1ede7ac8715467`의 [Chrome/WebKit 40467129774](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40467129774)가 통과했다. 320/360/412px 날짜 직접 선택·실시간 영역 격리·현재 탕 복귀·시계 갱신·위치 기반 42.5→63% 진행률 증가·150% 확대를 확인했고 합성 화면 캡처를 검토했다. 날짜 전환 시험 데이터 및 실행 속도 의존 시계 검사를 보정했다.
- [PR59](https://github.com/skyballpd-wq/BUS70-TEST/pull/59) 병합 `4fa3cee4f8ece753149abf3e910d57b8307991b6`. [Pages 40467429610](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40467429610) 성공. 운영 index.html·sw.js HTTP 200과 검증본 바이트 일치를 확인했다. 실제 휴대폰에서 재실행 후 표시 확인은 남아 있으며 실차 출발 정확도 검증 완료로 표현하지 않는다.

# v86 결과 화면·현재 날씨·출발 관측 보존 — 배포 완료, 실차 검증 대기

- 완료·지난 탕은 기록표 중심으로 표시하고 중복 완료 원·빈 정류장·저장되지 않은 간격 영역을 숨긴다. 기록 시각은 초까지, 자동 기록의 계획 차이는 분:초로 표시한다. 수동 입력은 표시하되 실제 지연으로 판정하지 않는다. 작은 화면과 확대 시 표의 지점명을 별도 행으로 배치한다.
- 현재 한국 날짜·요일·시각과 기온·관측시각을 주 화면에 표시한다. 과거 운행을 조회해도 현재 날씨라는 구분을 유지하며 오래된 온도는 표시하지 않는다. 기존 날씨 API·10분 캐시를 사용한다. 과거 배차 날짜는 날씨 조회 권한 확인에만 쓰며 현재 관측값을 과거 날씨로 저장하지 않는다.
- 연속 GPS 이동 후 긴 신호 대기에서 출발 후보가 3분 후 소실되는 문제를 합성 궤적으로 재현했다. 유효한 연속 관측의 보존 상한을 10분으로 늘린다. 차고지 내부에서 45초 이상 정차한 후보는 폐기한다. 별도 차량/노선 이동 증거가 충족되어야 출발을 확정하며 보행·예정 전·역방향·GPS 단절·완료 기록 보호는 유지한다. 이 재현은 개별 실차 오차의 원인을 확정하는 자료가 아니다.
- 정류장·신호 정차가 전체 평균속도를 떨어뜨려 출발 증거를 소실시키는 조건을 재현했다. 정차 구간은 이동 근거에 포함하지 않고, 유효 이동 5구간·20초·180m 및 정류장 순서 진행을 함께 요구한다. 반복 운행·보행·차량 미확인·복귀·완료·GPS 단절 검사를 추가했다.
- Android versionCode 86 / versionName 0.86-trip-results, 웹 v86. 네이티브 출발 개선에는 APK 업데이트가 필요하다. iOS 공통 엔진 소스에도 반영되지만 서명 iOS 배포는 별도다. Apps Script·실제 운행 원장 변경 없음.
- 관련 Node 검사 24종 및 변경 전/후 재현 비교를 통과했다. 검증 head `aea61d6c6b36d6011bb80d8dd0d1b5cf5eebbf00`의 [Chrome/WebKit 40454334840](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40454334840)에서 320/360/412px·150% 확대·실제 앱 합성 기록·현재 날짜와 과거 기록 분리·기온 시각·오래된 온도 제외를 확인했다. 캡처도 검토했다. [iOS 40454334828](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40454334828) 시뮬레이터와 서명 없는 대상 빌드 통과. 대기 화면 격리 테스트의 누락 mock 및 차량 이력 범위 테스트 실패는 변경 전 기준본에서도 동일하게 재현됐다.
- [PR58](https://github.com/skyballpd-wq/BUS70-TEST/pull/58) 병합 `3b3691f9d62c3360b0b801d4b6792dfa6b50acdc`. [Pages 40454848672](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40454848672) 성공. 운영 index.html·driver-cockpit.js·driver-automation.js·sw.js HTTP 200과 검증본 바이트 일치를 확인했다. 웹 캐시 `soshin-ops-static-v86-trip-results`.
- 전달 APK는 [고정 서명 빌드 40454042418](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40454042418)의 산출물이다. 소스 `bf2c64446314905d8077323052e71304ddc56268` 이후 변경은 HTML 스타일뿐이며 Android 소스는 동일하다. 실제 패키지 `kr.bus70.driver`, versionCode 86 / versionName `0.86-trip-results`; SHA-256 `375dc71bfee29ab463d6541578834afa05d211cf30a4a28f88df74ee765e9d79`. v85와 v2 서명 인증서 일치를 확인했다. [Android 기기 검사 40454042275](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40454042275)도 통과했다.
- 개별 현장 자동 미감지 원인은 연속 GPS 원본이 없어 확정하지 않았다. 사용자 현장 보고와 운영 원장은 비공개 작업연계DB에 보관한다. 기존 수동 시각의 소급 변경 없음. 실제 휴대폰 설치·화면 잠금·반복 탕 출발 정확도와 운영 기온 응답은 현장 확인 대상이며 합성 검사를 실차 검증으로 표현하지 않는다. 서버 버전69 유지.

# v85 기사 화면·바로 기록 — 배포 완료, 실물 휴대폰 확인 대기

- 현재 탕의 출발·회차·도착 기록 버튼을 운행 카드에 표시한다. 과거·미래·완료 탕, 예정 전 출발, 저장 중 중복 터치를 차단하고 저장 결과를 버튼 옆에 표시한다. 기존 수동 저장 API와 기사·배차·차량 검증을 유지한다.
- 주 화면은 진행률·정류장·속도·예정 간격·핵심 시각표 한 개로 정리한다. 중복 상세표, 현재 시계, 경과시간, 대체운행 안내를 정리하고 진단·날씨·배차 정보는 한 상세 영역에 둔다. 시각은 주 화면에 분 단위로 표시하고 운행일지의 초 단위 원본을 유지한다. 수동 시각의 계획 차이는 실제 지연으로 단정하지 않고 기록 기준으로 표시한다.
- Android 85는 시스템 상태표시줄·내비게이션·키보드 영역을 제외한 컨테이너에 WebView를 배치한다. 기존 패키지와 고정 서명을 유지한다. 웹 v85와 APK 배포·기기 검증은 각각 확인한다.
- 관련 Node 검사 22종 통과. 최종 head `ee907f21b3eaffd63512301ddcce3b15a758c311`의 [Chrome/WebKit CI 40156262832](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40156262832)에서 320/360/412px 전체 앱 화면, 수동 기록 조건·중복 저장 방지·날짜/탕 격리·저장 오류를 확인했다. 합성 화면 캡처도 검토했다. [Android CI 40155870489](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40155870489)에서 Android 15 시스템 여백과 기존 네이티브 검사를 통과했다. 이후 변경은 웹 화면과 브라우저 검사뿐이며 Android 소스는 동일하다.
- [PR57](https://github.com/skyballpd-wq/BUS70-TEST/pull/57) 병합 `316d03dc879a9440cacb2155ce84d4ebb4c7254d`. [Pages 40156506136](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40156506136) 배포 성공. 운영 index.html·driver-cockpit.js·sw.js HTTP 200 및 검증본 바이트 일치를 확인했다. 웹 캐시는 `soshin-ops-static-v85-driver-screen`이다.
- [고정 서명 APK 빌드 40155870445](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/40155870445) 성공. 전달 파일 `BUS70-v85.apk`의 실제 패키지는 `kr.bus70.driver`, versionCode 85 / versionName `0.85-driver-screen`. APK SHA-256 `cee230bb1a0fd0adf14ece8b2af74ddcdb4ad60e60b47ab7786cae812c67181d`; 서명 인증서가 v84와 일치한다. 빌드 소스는 `31a4a036031616f6a2f02476061cef554cdbc324`이며 이후 Android 소스 변경은 없다. 기존 앱 위에 업데이트할 수 있다. 웹 화면 변경은 기존 설치본에도 적용되며 시스템 영역 겹침 수정에는 v85 APK 설치가 필요하다.
- 경기도 차량정보는 출발 판정의 대조 근거이며 공급자 단말기의 최초 송신시각을 실제 출발시각으로 복사하지 않는다. 실제 시각 원장과 출발 자동 판정 엔진은 이번 변경으로 수정하지 않는다. 현장 상세·개인별 기록은 비공개 작업연계DB에 보관한다.
- 수동 버튼은 기존 서버 접수시각을 기록하며 과거 실제 출발시각을 입력하는 기능은 아니다. Apps Script 배포 버전은 69를 유지한다. 실물 휴대폰 설치·시스템 여백·수동 기록 체감 지연·실차 GPS 정확도·화면 잠금은 확인 대기다. 과거 출발시각 차이와 API 429 원인도 별도 확인 대상이며 이번 화면 개선으로 해결됐다고 판단하지 않는다.

# v84 복수 노선 DB 연결 — 배포 완료, 실차 검증 대기

- 활성 노선을 노선마스터DB에서 읽고 추가 노선의 확정 시간표를 날짜별 DB에서 조회한다. 기사 당일 타노선 배차와 대체 차량을 기존 소속 변경 없이 연결한다. 전체 노선 현황·시간표·배차 이미지·통합 DB 메뉴에 신규 노선을 포함한다.
- 23번 상하행 정류장과 회차점은 운영 DB에서 제공한다. Android/iOS 전착 안내는 23번 하행 화곡역6번출구 이후 정류장별로 재판단한다. Android versionCode84, 기존 고정 서명 업그레이드 빌드 대상. iOS 서명 배포는 보류 유지.
- 로컬 검증: DB 전용 추가 노선, 날짜 없는 조회 차단, 타노선 기사/차량, 자정 도착, 전체 현황, 정규화 연결·권한 검사, iOS 경고 경계, GPS 재현 검사 통과. 기존 authstep9.test.js 240행의 ROUTE_PROGRESS 기대값은 변경 전 기준본에서도 실패하여 별도 기존 실패로 기록한다.
- [PR56](https://github.com/skyballpd-wq/BUS70-TEST/pull/56) 병합 `e2fda227c8680eb06ca56ff7830399930979a922`. Android APK, mascot, iOS pilot, Chrome/WebKit 검사 4종 통과. [Pages 39912209413](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39912209413) 성공 후 운영 index.html·sw.js HTTP 200과 검증본 바이트 일치 확인.
- Apps Script 기존 배포를 버전 69로 갱신했다. URL·실행 계정·접근 권한을 유지했다. 운영 원본의 다른 편집을 보존하여 PrivateRouteStore/AuthStep9/ManagerDispatch/PublicTransitApi 저장본을 대조했다. 임시 진단은 제거했다. 서버에서 추가 노선 기사 스케줄과 관리자 배차·정비·마스터 조회 정상 응답을 확인했다. GBIS 신규 노선 현재 차량 응답도 정상이며 장시간 안정성 검증과 구분한다.
- [고정 서명 APK 빌드 39911013757](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39911013757) 성공. `kr.bus70.driver`, versionCode 84 / versionName 0.84-multi-route. v83과 서명 인증서 일치. APK SHA-256 `0feedbb67f050deb7c57e2ffa7c7a29cc453425e672bebd5a4b655459bf31ca9`. 최초 설치와 기존 앱 업그레이드에 같은 파일을 사용한다.
- 운영 DB 원본 대조와 재조회 완료. 개인별 배차·시각·원본 근거는 비공개 작업연계DB에 기록한다. 실제 기사·사번·배차·원본 사진·좌표 원장·API 키는 공개 파일에 포함하지 않는다. 사번 미제공 기사의 로그인은 비활성 상태다. 실물 모바일 로그인·화면 잠금·23번 실차 GPS와 전착 음성·350명 부하 검증은 미완료다. 23번 화곡역6번출구 경고 기준은 기존 운영 규칙을 적용한 구성으로 현장 확인이 필요하다.

# 공통 기술 작업현황

## v83 출발 관측 시각·기사 원형 화면 개선 — 배포 완료, 실차 검증 대기

- 차고지 안의 유효 차량 이동 관측을 보관하고, 기존 차량/노선 출발 근거가 충족된 뒤 최초 관측 시각을 사용한다. 예정 전·보행·역방향·GPS 단절·완료한 운행 보호를 유지한다. 신호 정차 중 연속 위치가 있으면 출발 근거를 유지한다. 예정시각을 실제시각으로 사용하지 않는다.
- 정류장 수의 원형 구간과 구간 내 부분 진행을 표시한다. 화살표는 GPS 주행/서행/정차/미확인으로 구분하며 외부 교통 혼잡 판정으로 표현하지 않는다. 위치 유지 시 회색으로 남긴다.
- 7개 탕 원형 버튼이 작은 화면에 맞도록 조정하고, 운행 카드 좌우 밀기로 탕을 전환한다. 현재 탕 버튼을 누르면 자동 따라가기를 재개한다. 별도 현재탕 복귀 버튼과 반복 지점명은 제거한다.
- 앞뒤 차량의 같은 정류장 관측 구간을 비교하는 간격 추정을 추가했다. 노선별 공유 GBIS 요청을 재사용하며 추가 API 요청은 없다. 공급자가 실제 통과시각을 제공하지 않아 실시간 약 N분으로 표시하며 관측 누락/방향 불일치/오래된 자료는 수집 대기로 구분한다. 직선거리와 가정 속도 기반 간격은 제거한다.
- Android versionCode 83 / versionName 0.83-field-cockpit. 웹 캐시와 수정 JS 주소를 함께 v83으로 갱신한다.
- 로컬 Node 출발/장애 복구/간격/대시보드/iOS 공통 엔진 검사 및 Java/JUnit 5개 검사 통과. [Chrome/WebKit CI 39902394192](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39902394192)에서 작은 화면·정류장 구간·좌우 전환·보류 상태를 검증했다. [iOS 시험 CI 39902394128](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39902394128)도 통과했다. 실물 휴대폰·실차 검증은 별도다.
- [Android 서명 APK 빌드 39901857902](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39901857902) 성공. v83 APK SHA-256 `b50534af2c71d894af93268a44c1db7cd73125dcd231dddf04b8dd3b9174616e`, 기존 v82와 서명 인증서 일치. 최초 설치와 업그레이드에 같은 파일을 사용한다. 이후 커밋은 테스트·CI 설치 대기 제한·문서만 변경했다.
- [PR55](https://github.com/skyballpd-wq/BUS70-TEST/pull/55) 병합 `1070b1b5d2f119194c9eeab8d5d12774bb85f773`. [Pages 39902634552](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39902634552) 배포 성공. 운영 index.html, sw.js, driver-automation.js, driver-cockpit.js의 HTTP 200과 검증 파일 바이트 일치를 확인했다.
- Apps Script 기존 배포를 버전 68로 갱신했다. URL·실행 계정·접근 권한을 유지했다. PublicTransitApi.gs 전체와 AuthStep9.gs의 간격 함수 2개를 저장·읽기 대조했고, 다른 운영 편집은 보존했다. 현재 연결 진단은 HTTP 200, available=true, 차량 22대, 요청 1건/200 응답 1건이었다.
- 실제 차량 출발부터 확인까지의 시차, 수 시간 운행·잠금 화면·음성·관측 간격 정확도는 다음 실차 검증이 필요하다. 현재 API 정상 응답만으로 과거 429의 일일 할당/순간 제한 원인이 해결됐다고 판단하지 않는다. 원장의 비정상 예정 간격 계산 원인과 과거 누락 시각은 별도 확인 대상이며, 실제 운행 원장은 수정하지 않았다.


## iOS 위치·음성 네이티브 시험 앱 빌드 검증 — 2026-10-21

- iOS 16 이상 대상 Core Location/JavaScriptCore/한국어 음성 시험 앱 작성. WKWebView와 독립된 공통 GPS 판정, 내구성 기점 기록, 기기별 인증정보 보관, 완료·로그아웃·운행일 종료 보호를 구현했다. 웹 v82.3은 iOS 위치 브리지를 Android 알람과 별도로 감지한다.
- 합성 Node 검사에서 예정 전/보행 오출발 방지, 차량 대조·계정/차량 분리, 통신 재전송, 완료·지난 운행일 보호, 정류장별 10분 경고 경계 통과. 최종 head `37647796399e25b9d56b7768cee3ecac78a86d2d`의 [iOS CI 39576561595](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39576561595)에서 iPhone 시뮬레이터 4개 XCTest와 서명 없는 실기기 대상 빌드 통과. [Chrome/WebKit CI 39576561476](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39576561476)도 통과했으며 iOS 네이티브 브리지의 브라우저 GPS 중복 방지·숨김 유지·중지를 합성 검증했다.
- [PR54](https://github.com/skyballpd-wq/BUS70-TEST/pull/54) 병합 `887215e578fb63ebff96921135df997f816534fb`. 일반 GPS 상태 저장은 15초 간격으로 모으되 기점 이벤트·전송 응답·음성 상태는 즉시 저장한다. 전화 중단 시 이전 음성을 취소하고 이후 새 위치에서 재판단한다. 최초 Swift 초기화/기존 웹 격리검사 누락과 URL 루트 경로 검사를 수정해 최종 빌드에서 확인했다. 자동 검토에서 지적된 URL 조건은 HTTPS·호스트·포트를 독립적으로 필수 검사하도록 수정하고 외부 :443 주소 거부 검사를 통과했다.
- 서명 IPA/TestFlight 배포·실물 iPhone 화면잠금·전화/Bluetooth 음성·장시간 운행은 미검증. Apple 개발자 팀/앱 등록·서명·아이콘·배포 개인정보 표시가 필요하다. 비용 지출·테스터 초대 없음. Android 네이티브 변경 없고 v82 설치/업그레이드 공용 APK 유지.
- 웹 v82.3 [Pages 39577470256](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39577470256) 성공. 운영 index.html, sw.js, mobile-compat.js?v=823 HTTP 200 및 검증 파일 바이트 일치 확인. 기존 Android 설치본과 Safari는 유지되며 iOS 네이티브 설치본은 아직 없다. 서버 버전67·운영 DB 원장은 변경하지 않았다.
- 구현 범위와 배포 준비는 `ios/README.md` 참조. 실제 기사·배차·인증정보는 공개 코드에서 제외한다.

## v82.2 조회 부하 절감 — 2026-10-21

- 관리자 휴무·후보 조회에서 전체 계획 재이관/쓰기 제거. 같은 요청 내 시트 읽기 재사용. 비공개 원본의 미이관 계획은 읽을 수 있고 DB 취소가 우선한다. 다른 요청에서 변경된 상태를 다시 읽는다. 기사 로그인은 별도 휴무 조회 경로도 사용하므로 이 변경을 전체 로그인 속도 개선의 실측 결과로 해석하지 않는다.
- 위치 저장 응답에 최신 차량정보가 있거나 위치 저장 중이면 중복 차량 조회를 생략한다. 오래된 응답·실패·배차 변경 시 조회를 재개한다. GPS 관측 주기나 실제 운행 이벤트 저장은 줄이지 않는다.
- 관련 Node 검사와 공개 데이터·인증 경계 검사 통과. [Chrome/WebKit CI 39566227177](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39566227177) 성공. 검증 head `022d6528fa482c08311d788820667f1d80bfd9d8`. 최초 CI의 이전 캐시 이름 고정 검사를 새 버전으로 수정한 후 재검증했다.
- [PR53](https://github.com/skyballpd-wq/BUS70-TEST/pull/53) 병합 `6b5d89f8a22df6dcf53a4687af34917137e02afd`, [Pages 39566956256](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39566956256) 성공. 운영 index.html과 sw.js HTTP 200 및 검증 파일 바이트 일치 확인. Android 네이티브 변경이 없어 기존 서명 v82 APK를 유지한다.
- 기존 Apps Script 운영 배포를 버전 67로 갱신했다. URL·실행 계정·접근 권한은 유지했다. PrivateRouteStore.gs의 대상 함수만 검증본으로 반영하고 함수 밖 코드는 보존했다. 저장된 함수 2,167자, UTF-16 FNV-1a `1d978943` 대조. 임시 API 차량 진단은 원본으로 복원한 뒤 배포했다.
- 회사 검토용 350명 용량·보안·단계 전환 제안서와 Android/iPhone 설치 안내서를 작성했다. iPhone은 Safari/홈 화면 웹 앱이며 IPA나 화면 잠금 중 지속 위치 추적을 제공하지 않는다. 실제 휴대폰·실차 검증은 별도다.
- 350명 용량 평가는 코드 기반 계산이며 실부하 검증 아님. 운영 서버에 대량 시험 부하를 보내지 않았다. Cloudflare 도메인 연결만으로 Apps Script/Sheets 병목이 제거되지 않는다. 제안된 전용 API/DB 전환은 별도 부하 검증과 회사 결정 후 진행한다.

## v82.1 Android / iPhone 웹 호환성 — 2026-10-21

- 기준 원격 main `491ac38db31f40ceaec5d85f1ddc21194fe0a171`. Android 네이티브 코드는 변경하지 않으며 설치 파일은 기존 v82를 유지한다. iPhone은 Safari / 홈 화면 웹 앱으로 접근한다. iOS 설치용 앱은 아직 없다.
- 기기 기능을 확인해 Android 전용 예약 시험·알람음 선택과 미지원 진동 설정을 숨긴다. 웹 알림을 잠금 화면 예약 알람으로 표현하지 않는다. 직접 누르는 음성 시험은 서비스워커 대기 전에 시작한다.
- 웹 화면을 숨길 때 GPS watch를 정리하고 다시 열 때 새 watch로 재수신한다. 사용자 일시중지·완료한 운행·당일 배차 조건은 유지한다. 화면 잠금 중 누락된 경로를 추측하여 복원하지 않는다.
- GPS 상세에서 선택적으로 화면 켜짐 유지를 요청한다. 미지원·권한 거절·OS 해제 상태를 구분하며 추적 중지/로그아웃 시 해제한다. 이 기능은 백그라운드 위치 추적이 아니다.
- 사진 다중 첨부/촬영을 유지하고 MIME이 비어 있는 이미지 파일도 실제 디코딩으로 확인한다. 읽을 수 없는 HEIC 등은 JPEG/PNG 또는 재촬영 안내를 표시한다. 서버에는 기존처럼 용량을 제한한 JPEG만 보낸다.
- 검증 완료: Node 기능 검사와 [Chrome/WebKit CI 39543466266](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39543466266) 통과. 검증 head `fcf2e43c47cc9735ccd6d1fa735ff39a2772d0b8`. 실제 페이지의 합성 로그인·음성 호출·화면 복귀·일시중지/완료 보호·사진 5장·동일 내용 재전송·이미지 공유·날짜 선택을 확인했다. WebKit 검사의 임시 blob 주소 차단을 수정했고, 한글 줄바꿈 차이는 같은 필드 내 전체 문구와 글자 경계로 검증한다.
- [PR52](https://github.com/skyballpd-wq/BUS70-TEST/pull/52) 병합 `05eb8582887f8c20eca616ea36f3acf8da65359d`, [Pages 배포 39543679169](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39543679169) 성공. 운영 index.html, sw.js, mobile-compat.js?v=821, accident-report.js?v=821 모두 HTTP 200 및 검증 파일 바이트 일치 확인. Android 네이티브 변경이 없어 기존 서명 v82 APK를 유지한다.
- 실물 iPhone/Safari 음성·사진 선택·화면 잠금·수 시간 실차 운행 검증과 iOS 전용 백그라운드 앱은 미완료다. 브라우저 엔진 검사 통과를 실물 기기 확인으로 표현하지 않는다.
- Apple 공식 근거: [Home Screen Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)는 별도 Push 서버 연동이 필요하며 현재 앱에 구현하지 않았다. [Safari 18.4](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)부터 홈 화면 웹 앱의 Screen Wake Lock을 지원한다. 기기별 실제 가능 여부를 기능 검사한다.

## v82 운영 서버 배포 완료 — 2026-10-21

- 승인된 Google 인증 후 기존 Apps Script 운영 배포를 버전 65에서 66으로 갱신했다. URL·실행 계정·접근 권한은 그대로 유지했다.
- PublicTransitApi.gs 저장본 전체가 검증된 저장소 코드와 일치. 공유 캐시/동시 요청 제어/429 대기/집계 적용 후 진단에서 HTTP 200, available=true, 차량 21대, 요청 집계 1건/응답 200 1건 확인.
- ManagerDispatch.gs의 당일 확정 배차 우선 후보 함수도 검증본과 대조해 반영했다. 이 함수 밖의 운영 편집본 차이는 덮어쓰지 않았다.
- 현재 API 연결 정상은 확인했으나 이전 429의 일일 한도/순간 제한 구분과 장시간 실차 검증은 미완료. 과거 실제 운행 시각은 수정하지 않았다.

## v82 실시간 기록 복원 후보 — 2026-10-21

- 기준 main: `7657867bff31476a5ae38a3feb5730e553f881e1` (PR49 이후 변경 보존).
- 출발 확인이 늦어져도 연속 관측의 첫 유효 시각을 사용한다. 같은 날짜·배차·차량을 먼저 대조한 경우 API 장애 중 연속 상행 GPS 근거로 기록을 계속한다. 예정 전 출발, 차고지 보행, 상하행 혼동, 오래된 차량 근거, 완료한 탕 재개는 허용하지 않는다. 당일 차량 대조가 한 번도 없으면 자동 출발 확정을 보류한다.
- 회차 후에는 도착지까지 남은 정류장 경로 거리를 표시한다. ETA는 최근 이동·정차 속도로 계산하며 교통 예측 서비스가 아니다. 정차 시 마지막 추정은 최대 60초만 표시하고 유지된 추정임을 구분한다. 정류장 사이에도 ETA를 표시하지만 음성 경고는 승인된 하행 기준점 이후 정류장에서만 판단한다.
- GBIS 요청은 노선별 동시 1건, 정상 응답 45초 공유 캐시를 사용한다. HTTP 429에는 Retry-After와 공유 지수 대기를 적용하고 일별 요청·응답 코드 집계를 보관한다. 외부 API 응답을 기다리는 동안 위치 저장 잠금을 유지하지 않는다. 특정 시각에 중단되는 분기는 없다. 실제 계정의 일일/순간 요청 한도 원인은 별도 운영 진단이 필요하다.
- 화면의 시각·수집 상태 갱신을 선택적인 지도·원형 그림 갱신보다 먼저 처리한다. API 장애 중 GPS 수신과 서버 전송 상태를 구분한다.
- 로컬 검증: 관련 Node 12개 파일 통과, Java/JUnit 18개 검사 통과. 전체 Node 검사에서 기존 `current-vehicle-scope.test.js` 실패가 확인되었고 이번 변경 대상은 아니다. 로컬 Chromium 다운로드 실패로 화면 검증은 CI에서 수행해야 한다.
- PR50 최초 검증 head `25a3b9bfbd1ca268a6a5e9606012cb9a34c6a666`: [서명 APK 빌드](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39538440844)와 [모바일 화면 CI](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39538494382) 성공. Android versionCode 82, versionName 0.82-live-recovery. APK SHA-256: `54808ed80332e30e8df4d70f0fe28b0300844149c1fc96061e59ba2cef0b02dd`.
- [PR50](https://github.com/skyballpd-wq/BUS70-TEST/pull/50) 병합: `711152bfc5b7f6811bee587089150b8eacea37b3`. 최종 화면 CI [39538904280](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39538904280) 성공, 320/360/412px 남은 거리·ETA·추정 기준시각·장애 상태 확인. 첫 Android 변경 head의 에뮬레이터 검사 [39538440708](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39538440708) 성공.
- [PR51](https://github.com/skyballpd-wq/BUS70-TEST/pull/51)에서 두 GPS 모듈 URL과 서비스워커 캐시를 함께 v82로 갱신했다. 기존 설치폰이 예전 모듈을 재사용하는 문제를 방지한다. 검증 head `9a9d184d3711ea18ac8b0ffdd3020dbf654c5954`, 화면 CI [39539473319](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39539473319) 성공. 병합 `2e44cd761e3e2301ba5eb8018471d36620642f76`, Pages 배포 [39539611412](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39539611412) 성공.
- 후속 상태: 운영 Apps Script 배포는 위의 버전 66 기록에서 완료. 실제 모바일 설치·실차 검증과 과거 누락 실제 시각 복구는 미완료. 과거 실제 시각은 변경하지 않았다.


확인 기준: 2026-10-18 KST. 코드 작성, 테스트, APK 빌드, 웹 배포와 실제 모바일 확인은 별도 단계로 기록한다. 작업 재개 시 최신 main과 PR·Actions 결과를 다시 확인한다. 운영 상세와 원본 확인 결과는 비공개 작업기록에서 관리한다.

## 최근 확인

- v75 휴무 안내와 정적 캐릭터 아이콘은 사용자의 모바일 화면 확인을 받았다.
- v76 변경은 휴무 안내 글자·줄바꿈과 투명 캐릭터 자산, Android 홈 화면 위젯이다.
- Android v76 구현·서명 APK 빌드·Android 시험 검증과 PR43 병합이 완료되었다. 휴무 화면 HTML 변경은 10/18 사용자 명시 승인 후 PR44 병합과 웹 v76.0 배포를 완료했다.

## v76 변경

- 휴무 제목·날짜·기간·설명 글자 크기와 간격을 정리한다. 한글 단어와 날짜 중간 줄바꿈을 방지하고 월별 날짜는 작은 목록으로 표시한다.
- 투명 PNG 앱 아이콘을 제공한다. 일반 런처 아이콘의 마스크와 효과는 런처 설정에 따른다.
- 별도의 홈 화면 위젯 **소신 버스 캐릭터**는 눈 깜박임, 웃음, 한 바퀴 회전, 점프, 제자리 복귀를 반복한다. 누르면 기존 앱을 연다.
- 위젯은 로컬 이미지와 ViewFlipper로 재생한다. 추가 서비스, 알람, 네트워크 또는 위치 호출을 사용하지 않는다. 시스템 애니메이션을 끈 상태로 추가하면 정적 캐릭터를 표시한다.
- 휴무 화면의 작은 캐릭터는 한 번 인사하며 움직임 감소 설정에서는 정지한다. 실제 운행 화면에는 추가하지 않는다.
- Android versionCode 76 / versionName 0.76-mascot. 웹 v76.0 배포 완료. 운행 판정과 서버 코드는 변경하지 않는다.

## 검증 범위

- 합성 데이터로 휴무 기간·날짜·계정 분리 및 기존 일정 조회를 확인한다.
- 브라우저에서 320/360/412px 화면과 150% 글자 확대, 움직임 감소 설정을 확인한다.
- Android에서 투명 픽셀, 위젯 생성·재생·화면 분리 시 정지, 클릭 연결을 확인한다.
- 빌드·배포 확인과 삼성 홈 화면의 실제 동작 확인을 구별한다. 실기기 미확인 동작을 완료로 표현하지 않는다.

## 별도 미완료 작업

- 외부 실시간 API의 장시간 안정성·계정별 제한 원인 검증. 현재 연결 확인은 위의 서버 버전 66 기록 참조.
- 누락 운행 기록의 근거 확인과 복구.
- 접속·트래픽 기능 검토와 실제 현장 검증.

전체 앱 HTML 공개 업로드와 기존 비공개 작업연계 시트 기록은 10/18 사용자 명시 승인을 받았다. 기존 서버 주소와 인증·권한 처리를 보존한 채 휴무 화면 변경을 반영한다.


## v76 검증 결과

- [PR43](https://github.com/skyballpd-wq/BUS70-TEST/pull/43) 병합: `9a8b9b08fd1fee9b14082d336d324315f4668429`. 검증 head: `9da9d7989e92290980f803ff9a00eb02487f9fd6`.
- [APK 빌드 39085800681](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39085800681) 및 [후속 빌드 39086147184](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39086147184) 성공. 전달 APK는 첫 빌드 산출물이며 이후 변경은 종료 시점 검증 테스트뿐이다.
- 전달 APK SHA-256: `289e35967892cc06b2f40c93ca0d58d9012e7855818551badbc45549fea9f5ed`. 기존 설치 버전과 서명 일치 확인.
- [Android 위젯 시험 39086147164](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39086147164) 성공. Android 15에서 RemoteViews 생성, 프레임 재생, 실제 창 분리 후 정지, 투명 픽셀, 정적 대체 표시 2개 통합 시험 통과. 순수 Java 동작 검증 2개도 통과.
- 삼성 휴대폰 홈 화면에 위젯 추가·실제 재생은 사용자 확인 대기. 홈 화면 길게 누르기 → 위젯 → 소신여객 기사 → 소신 버스 캐릭터.
- 휴무 HTML/CSS 수정본 공개 반영을 승인받아 PR44로 배포했다. 로컬 휴무·현재 날짜 검증, 브라우저 320/360/412px·150% 글자 확대·움직임 감소 검사 모두 통과했다.

## 웹 v76.0 배포 확인

- [PR44](https://github.com/skyballpd-wq/BUS70-TEST/pull/44) 병합: `35200d1e1b820e7e452b0f7537cff7d2c51537a6`. 검증 head: `fd06dda6af57b04fa404e708f59336a7b5d0221a`.
- [모바일 브라우저 검사 39089993975](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39089993975), [APK 빌드 39089987271](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39089987271) 성공. 합성 휴무 데이터의 작은 화면과 글자 확대 캡처를 검토했다.
- [Pages 배포 39090249876](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39090249876) 성공. 실제 서비스의 v76.0 표시를 브라우저에서 확인했다. HTML, 서비스워커, 웹매니페스트, 캐릭터 4개 이미지의 HTTP 200 응답과 검증 원본 일치를 확인했다.
- 기존 Android v76 설치본은 재설치 없이 웹 변경을 받는다. 서버 배포 및 운행 기록·배차·휴무 원장은 이번 변경 대상이 아니다.
- 실제 삼성 휴대폰의 글자 크기·위젯 재생은 사용자 확인 대기다. 브라우저 합성 검사와 Android 시험 결과를 실차 검증으로 간주하지 않는다.


## v78 원장 표·정류장별 도착 안내 준비

- 사용자 승인에 따라 앱 원장 표·모바일 지점표·XLSX의 항목과 실제 시각을 공통 모델로 표시한다. 실제 도착·복귀 시각은 빨간색이며 누락 시각을 계획으로 채우지 않는다. 현장 종이 원본의 세부 배치는 추후 대조한다.
- Android 78은 하행 역곡역북부 통과 후 각 정류장 도착 때 고강차고지 조기 도착을 판단한다. 동일 정류장 중복 안내를 억제하고 다음 정류장에서 재평가한다. 출발 전·완료·기준점 없음·오래된 위치에서는 경고하지 않는다.
- 로컬 순수 Java 경고 정책 7개 검사와 원장/XLSX·시각·과거 기록·초기 조회 회귀검사를 통과했다. 브라우저 및 서명 APK 빌드는 CI에서 확인한다.
- Apps Script 편집 접근 제한은 아직 해소되지 않았다. 서버 의존 기능은 준비 상태를 확인하며 운영 배포·실차 검증 완료로 표현하지 않는다.

- Android 78 고정 서명 빌드 [39102646538](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39102646538) 성공, 소스 `4b290cab7576be5ef9167396541a41747431bdd9`. 모바일 검사에서 새 예측 상태를 모르는 기존 격리 테스트 설정을 보완하여 재검사한다. 운영 Apps Script 수정은 이번 커밋에서 제외했다.

- [모바일 검사 39102834959](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39102834959) 통과. 320/412px 원장 열·행·빈 실제 시각·빨간 도착·스크롤 범위·기존 사고/휴무/날짜 흐름 확인. [Android 위젯 39102646499](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/39102646499) 통과. 대기·완료 상태와 대시보드 로컬 회귀 검사도 통과했다.
- APK78 SHA-256 `764aa4f02ef4ffa5693e60dc9150f2c554938de3774e4ae92ddecdfbc16242b7`, 기존 설치본과 인증서 일치 확인. 설치파일 빌드 소스 이후 변경은 시험·상태 문서뿐이다. 실제 차량 음성과 GPS 예측 정확도는 현장 확인이 남아 있다.


## Dispatch image export and roster consistency v81

- Add an Android PNG share chooser and document save flow. Validate filename, PNG bytes and size; share a private content URI with read permission only. Opening the chooser does not mean a message was sent.
- Keep browser sharing and download paths, identify older APKs, and reject stale images after roster/date/route changes.
- Use confirmed same-day dispatch when reconciling monthly leave plans, even when normalized timetables contain no roster. Keep explicit daily absence restrictions and unassigned planned leave exclusions. Show a visible missing-driver placeholder instead of an empty selector.
- The user explicitly approved publishing the 12 reviewed source files and the database field/business logic definitions, excluding real driver and dispatch records. PR48 contains the approved changes.
- Local manager dispatch, native export protocol, normalized data, driver dashboard and current-date tests pass. Mobile browser CI 39111941065 passed. Fixed-signature APK build 39111932746 passed; versionCode 81 / versionName 0.81-dispatch-share and the existing production certificate were verified.
- Android emulator run 39111932735 exposed a test-host launch timeout. The new export tests now use ActivityScenario with a fresh task and a MIME-aware document intent filter. In run 39112485489 the two export tests passed; an existing photo-test window-detach assertion failed once. Attempt 2 passed all six Android tests without further code changes. Runtime export code was unchanged by these test corrections.
- Qualified source: c14028a898ccb10899759b7e9899492ded5d49d5. Mobile browser run 39112487881 and fixed-signature release build 39112485484 also passed. The delivered APK comes from build 39111932746; subsequent changes affect only tests, their dependency and this status document. SHA-256: 7eda04b2b939306ed7c03860808342f32f22f14843f9c74df1106e2a9f4065e2.
- PR48 is ready to publish web v81.0 / service-worker cache soshin-ops-static-v81-dispatch-share. Deployment outcome is available in the repository Pages workflow and the private work handoff record.
- Apps Script roster deployment and real handset sharing remain separate, unverified steps. Protected browser-session access currently prevents the server patch from being applied. Operational roster and leave rows have not been rewritten.

## Dispatch board layout v81.1

- Field feedback confirms image generation and group-chat sharing on the pilot's smaller route board. Long departure labels overlapped the driver area, and a missing candidate blocked generation of the whole board.
- Render at most eight sequences per row with fixed text areas for sequence, departure time, full departure place, driver and the last three vehicle digits. More sequences add rows. Each text area uses measured wrapping and clipping. The heading includes the selected date, weekday and shift.
- Allow preview/export with missing assignments, mark unresolved and unassigned fields visibly, and preserve all sequence numbers. Generating an image does not save or invent an assignment. Confirmed assignment IDs missing from the candidate response remain visible as disabled placeholders.
- Monthly leave plans and confirmed daily assignments can differ after an offline change. Confirmed daily roster display takes priority; the changed leave date and agreement details remain unknown until verified. The server candidate-filter patch from v81 still requires Apps Script deployment; no operational leave or roster rows were changed for this presentation fix.
- Web-only change compatible with Android v81; no APK reinstall is required. Local manager dispatch/native export regressions and JavaScript syntax checks pass. Browser verification includes 8, 22, 32 and 80 synthetic sequences, missing fields, actual glyph bounds, timezone-independent weekday and Android PNG limits. CI/Pages results are recorded with the release handoff after verification.

## Account audit and road-safety readiness v89.1

- Operating-account authentication remains hash-only. Missing salt, disabled accounts and duplicate login names fail closed. Account mutation audits use an explicit field allowlist; credentials and hashes are excluded from account-list responses and audit snapshots.
- Successful and rejected login outcomes are recorded without submitted secrets. Repeated failures are coalesced for 60 seconds. Session issuance requires a successful audit write, and successful logins update the account timestamp. Password changes roll back if the audit write fails.
- Safety data reports verified-zone availability, candidate counts and rejection/validity diagnostics. Candidate facility coordinates are never promoted to road warnings. The driver sees an explicit warning-stopped status when no verified zones are available. Readiness logs do not assert actual audio playback or road passage.
- Validation completed: focused Node regressions and Chromium/WebKit CI [run 42788848969](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42788848969) passed for commit d5aa484a39a73ef6a44a1f9c287e2993c34d2418. An outdated asset/cache-version assertion was aligned with v89.1 before the successful run. Android runtime sources and version remain unchanged; the existing signed-APK workflow also passed, and existing Android v89 installations can load the web update without reinstalling.
- Web v89.1 was merged in [PR66](https://github.com/skyballpd-wq/BUS70-TEST/pull/66) and published by [Pages run 42789233282](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42789233282). Live index.html, sw.js and road-safety.js returned HTTP 200 and matched the verified source bytes. Service-worker cache: soshin-ops-static-v891-auth-safety-status.
- Apps Script server version 76 is deployed with the existing URL and access scope. A synthetic rejected login returned LOGIN_FAILED without a token; its credential-free audit row was read back. Successful account recovery and real driving/audio verification remain separate and incomplete.

## Driver first-screen layout v89.2

- The current driver's live panel occupies the available mobile viewport. Date/time, weather, route/vehicle/trip, planned spacing, the origin-aware progress ring and its neighbour markers, previous/next stops, next scheduled event and recording/safety status stay together.
- Trip selection, manual records, safety/voice controls, planned/actual history, diagnostics and work/reporting remain below the live panel in the ordinary scrolling document. A refresh preserves open record details. No document-wide scroll lock or text scaling is used. Short landscape screens use two columns; enlarged content remains reachable rather than being clipped.
- Login, staff views, non-current trips and missing schedules release the live layout. Current feed failures remain visible. Vehicle identity, authentication, dispatch data, recording rules, peer selection and speech rules are unchanged. Named neighbour bubbles and two-stop speech alerts remain separate, not implemented by this layout change.
- Relevant Node regressions and inline JavaScript syntax pass. Chromium and WebKit CI [42801139871](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42801139871) passed for source `0202cf3e3909d1883d5a317c87fbc2bc398768ed`. The new browser test checks actual viewport bounds (not only card height), portrait 320×568/360×640/390×664/412×780 and landscape 844×390, data loss, lower work controls and refresh/trip/logout transitions. Synthetic screenshots were inspected at small/medium portrait sizes and landscape, including lost GPS/data. Remaining space is measured to size the ring; larger text remains scrollable instead of being clipped.
- The user approved deployment of this reviewed layout on 2026-11-10. [PR67](https://github.com/skyballpd-wq/BUS70-TEST/pull/67) was merged at `8e23294468dd67578569027332f3c4d798c22f27`, and [Pages run 42803369042](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42803369042) completed successfully. The existing BUS70-TEST URL serves web v89.2 with cache `soshin-ops-static-v892-live-first-screen`. Live index.html, sw.js, driver-viewport.js and driver-viewport.css returned HTTP 200 and exactly matched the verified source bytes. Android native code and Apps Script are unchanged; physical-phone and real driving verification are not claimed. Named neighbour bubbles and two-stop speech alerts remain pending.

## Operating-account password keyboard v89.2.1

- The shared login field and the current-password field were configured with numeric input mode, preventing some mobile keyboards from offering letters and symbols after an operating account changed its password. Both now request a text keyboard while retaining password masking. New/reset password fields use the same explicit keyboard, capitalization, autocorrection and spellcheck settings.
- The shared login also accepts driver employee numbers. Dedicated employee-number fields retain numeric keyboards. No account-name inference, password transformation, authentication rule, credential or database value was changed. The web cache is `soshin-ops-static-v8921-password-keyboard`; native Android and Apps Script sources are unchanged.
- Actual input attributes, synthetic execution of the login function (mixed-case/symbol operating-account passwords and a leading-zero driver employee number), and existing authentication, mobile compatibility and cache/recording Node regressions pass. Chromium and WebKit CI [42805410767](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42805410767) passed for source `40b824f570e7bace195bd6f05dc7d57d6a5e8e06`; Chromium's initial font-download timeout was resolved by rerunning the failed job without a source change. [PR68](https://github.com/skyballpd-wq/BUS70-TEST/pull/68) contains the reviewed fix; publication is tracked separately. Actual Android/iPhone keyboard layouts and successful operating-account logins require handset confirmation; no real credentials are used in synthetic verification.
- Publication status: the user explicitly approved deployment of this keyboard fix on 2026-11-10, resolving the earlier approval hold. [PR68](https://github.com/skyballpd-wq/BUS70-TEST/pull/68) was merged at `b45172d0f04b421d5797079abd8b2d631d0a5430`; [Pages run 42811652691](https://github.com/skyballpd-wq/BUS70-TEST/actions/runs/42811652691) completed successfully. The existing BUS70-TEST URL, index.html and sw.js returned HTTP 200 and matched the verified source bytes exactly. Web v89.2.1 and all five masked text-password field settings were checked in the served HTML. Existing Android installations load this web update without a new native version; actual Android/iPhone keyboard appearance and successful operating-account login remain handset checks.
