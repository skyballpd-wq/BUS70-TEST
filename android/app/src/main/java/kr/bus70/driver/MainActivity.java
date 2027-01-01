package kr.bus70.driver;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final int PERMISSIONS=70, RINGTONE=71, LOCATION_PERMISSIONS=72;
    private WebView web;
    private boolean checkedHomeWidget;
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused || checkedHomeWidget || web == null) return;
        checkedHomeWidget = true;
        web.post(() -> {
            if (!startLocationAfterPermission) MascotPin.offer(this);
        });
    }
    private byte[] workbookBytes;
    private static final int SAVE_WORKBOOK=78;
    private AccidentPhotoChooser photoChooser;
    private DispatchImageExporter dispatchImageExporter;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private boolean startLocationAfterPermission;
    private ArrivalVoice safetyTestVoice;
    private long voiceTestGeneration;
    private long lastDriverGuidanceAt;
    private String operationsNoticeOwner="";
    private long noticeGeneration;
    @Override protected void onCreate(Bundle state){super.onCreate(state);setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);photoChooser=new AccidentPhotoChooser(this);web=new WebView(this);SystemBarLayout.install(this,web);WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setGeolocationEnabled(true);settings.setAllowFileAccess(false);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);web.setWebViewClient(new WebViewClient(){@Override public boolean shouldOverrideUrlLoading(WebView view,android.webkit.WebResourceRequest request){Uri uri=request.getUrl();if("https".equals(uri.getScheme())&&"skyballpd-wq.github.io".equals(uri.getHost())&&uri.getPath().startsWith("/BUS70-TEST/"))return false;startActivity(new Intent(Intent.ACTION_VIEW,uri));return true;}});web.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView view,android.webkit.ValueCallback<Uri[]> callback,WebChromeClient.FileChooserParams params){Uri current=Uri.parse(view.getUrl()==null?"":view.getUrl());if(!"https".equals(current.getScheme())||!"skyballpd-wq.github.io".equals(current.getHost())||!current.getPath().startsWith("/BUS70-TEST/")){callback.onReceiveValue(null);return true;}return photoChooser.open(callback,params);}@Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
            if(!trustedLocationOrigin(origin)){callback.invoke(origin,false,false);return;}
            if(locationAllowed()){callback.invoke(origin,true,false);return;}
            if(locationRequested()){callback.invoke(origin,false,false);return;}
            geoOrigin=origin;
            geoCallback=callback;
            askLocationOnce();
        }});web.addJavascriptInterface(new Bridge(),"Bus70Android");web.loadUrl("https://skyballpd-wq.github.io/BUS70-TEST/");}
    @Override protected void onPause(){voiceTestGeneration++;noticeGeneration++;if(safetyTestVoice!=null)safetyTestVoice.stopNotice();super.onPause();}
    @Override protected void onDestroy(){if(photoChooser!=null)photoChooser.cancel();if(safetyTestVoice!=null)safetyTestVoice.close();super.onDestroy();}
    @Override protected void onResume(){super.onResume();cleanupLegacyCalendar();if(web!=null)web.postDelayed(()->{NativeStore store=new NativeStore(this);sendLocationStatus(true,store.locationTracking()&&DriverLocationService.running,null);},250);}
    private void cleanupLegacyCalendar(){if(calendarAllowed())try{CalendarSync.migrateLegacy(this);}catch(Exception e){Toast.makeText(this,"이전 운행 알림 정리에 실패했습니다. 캘린더 권한을 확인해 주세요.",Toast.LENGTH_LONG).show();}}
    @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}

    private void requestSetup(){
        java.util.ArrayList<String> permissions=new java.util.ArrayList<>();
        if(checkSelfPermission(Manifest.permission.READ_CALENDAR)!=PackageManager.PERMISSION_GRANTED)permissions.add(Manifest.permission.READ_CALENDAR);
        if(checkSelfPermission(Manifest.permission.WRITE_CALENDAR)!=PackageManager.PERMISSION_GRANTED)permissions.add(Manifest.permission.WRITE_CALENDAR);
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)permissions.add(Manifest.permission.POST_NOTIFICATIONS);
        if(!permissions.isEmpty())requestPermissions(permissions.toArray(new String[0]),PERMISSIONS);else requestExactAlarmAccess();
    }
    private void requestExactAlarmAccess(){if(Build.VERSION.SDK_INT>=31){AlarmManager manager=(AlarmManager)getSystemService(ALARM_SERVICE);if(!manager.canScheduleExactAlarms())startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}}
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){super.onRequestPermissionsResult(requestCode,permissions,results);if(requestCode==PERMISSIONS){cleanupLegacyCalendar();requestExactAlarmAccess();return;}if(requestCode==LOCATION_PERMISSIONS){boolean allowed=locationAllowed();if(geoCallback!=null){geoCallback.invoke(geoOrigin,allowed&&trustedLocationOrigin(geoOrigin),false);geoCallback=null;geoOrigin=null;}if(startLocationAfterPermission){startLocationAfterPermission=false;if(allowed)startLocationService();else sendLocationStatus(false,false,"정확한 위치 권한이 필요합니다. 정차 후 앱 권한 설정을 확인하세요.");}}}
    private boolean calendarAllowed(){return checkSelfPermission(Manifest.permission.READ_CALENDAR)==PackageManager.PERMISSION_GRANTED&&checkSelfPermission(Manifest.permission.WRITE_CALENDAR)==PackageManager.PERMISSION_GRANTED;}
    private boolean locationAllowed(){
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;
    }
    private boolean trustedLocationOrigin(String origin){
        return trustedNoticePage() && origin!=null
            && origin.matches("https://skyballpd-wq[.]github[.]io(:443)?/?");
    }
    private boolean locationRequested(){
        return getPreferences(MODE_PRIVATE).getBoolean("dutyLocationAsked",false)
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED
            || shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION);
    }
    private void askLocationOnce(){
        getPreferences(MODE_PRIVATE).edit().putBoolean("dutyLocationAsked",true).apply();
        requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION_PERMISSIONS);
    }
    private boolean currentDuty(JSONObject payload){
        return trustedNoticePage() && RecordingDuty.available(payload,System.currentTimeMillis());
    }
    private void callback(String name,JSONObject data){runOnUiThread(()->web.evaluateJavascript("window."+name+"&&window."+name+"("+JSONObject.quote(data.toString())+")",null));}
    private void startLocationService(){try{
        // A permission reply can arrive after logout, reassignment or close.
        if(!currentDuty(new JSONObject(new NativeStore(this).trackingSchedule())))return;
        DriverLocationService.start(this);}catch(Exception error){sendLocationStatus(false,false,"위치 서비스를 시작하지 못했습니다. 앱을 열고 GPS 권한을 확인하세요.");return;}sendLocationStatus(true,true,"위치 자동 기록을 준비 중입니다.");web.postDelayed(()->{NativeStore store=new NativeStore(MainActivity.this);sendLocationStatus(store.locationTracking(),store.locationTracking(),store.locationStatus());},1500);}
    private void requestLocationAndStart(){
        if(startLocationAfterPermission)return;
        if(locationAllowed()){startLocationService();return;}
        if(locationRequested()){
            sendLocationStatus(false,false,"정차 후 앱 권한 설정에서 정확한 위치를 허용하세요.");
            return;
        }
        startLocationAfterPermission=true;
        askLocationOnce();
    }
    private void stopDuty(){
        startLocationAfterPermission=false;
        NativeStore store=new NativeStore(this);
        store.trackingSchedule("{}");
        store.locationTracking(false);
        store.locationStatus("위치 자동 기록을 중지했습니다.");
        stopService(new Intent(this,DriverLocationService.class));
    }
    private void updateTrackingSchedule(NativeStore store,JSONObject next,boolean tracking){
        if(!trustedNoticePage()||(!store.locationTracking()&&!startLocationAfterPermission&&!DriverLocationService.running))return;
        try{
            JSONObject old=new JSONObject(store.trackingSchedule());
            // A different day's preview or a calendar-only sync is not a duty change.
            String date=next.optString("date");
            if(!date.isEmpty()&&!date.equals(old.optString("date")))return;
            if(!currentDuty(next)||!next.optString("driverId").equals(old.optString("driverId"))){
                if(tracking)stopDuty();
                return;
            }
            store.trackingSchedule(next.toString());
        }catch(Exception error){if(tracking)stopDuty();}
    }
    private void sendLocationStatus(boolean ok,boolean active,String message){sendLocationStatus(ok,active,message,null);}
    private void sendLocationStatus(boolean ok,boolean active,String message,String requestedOwner){try{NativeStore store=new NativeStore(this);JSONObject result=new JSONObject().put("ok",ok).put("active",active).put("versionCode",getPackageManager().getPackageInfo(getPackageName(),0).versionCode).put("locationEnabled",((android.location.LocationManager)getSystemService(LOCATION_SERVICE)).isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)).put("permissionGranted",locationAllowed()).put("preciseLocation",locationAllowed()).put("permissionRequested",locationRequested()).put("message",message==null?store.locationStatus():message);org.json.JSONArray events=new org.json.JSONArray(store.eventOutbox());JSONObject current=new JSONObject(store.trackingSchedule().isEmpty()?"{}":store.trackingSchedule());String owner=requestedOwner==null?current.optString("driverId"):requestedOwner;result.put("driverId",owner);org.json.JSONArray ownEvents=new org.json.JSONArray();for(int i=0;i<events.length();i++){JSONObject item=events.getJSONObject(i);if(owner.equals(item.optString("driverId"))){JSONObject copy=new JSONObject(item.toString());copy.remove("apiUrl");JSONObject body=copy.getJSONObject("body");body.remove("latitude");body.remove("longitude");body.remove("accuracy");body.remove("returnEvidence");ownEvents.put(copy);}}result.put("events",ownEvents).put("pendingCount",EventOutbox.pending(events,owner)).put("syncError",store.eventSyncError());JSONObject saved=new JSONObject(store.locationState()),tripStates=saved.optJSONObject("trips"),latest=null;String binding=current.optString("driverId")+"|"+current.optString("dispatchId")+"|"+current.optString("vehicleId")+"|"+current.optString("date");if(owner.equals(current.optString("driverId"))&&binding.equals(saved.optString("scheduleKey"))&&tripStates!=null){java.util.Iterator<String> keys=tripStates.keys();while(keys.hasNext()){String key=keys.next();JSONObject nav=tripStates.getJSONObject(key).optJSONObject("navigation");if(nav!=null&&nav.has("matchedMeters")&&(latest==null||nav.optLong("timestamp")>latest.optLong("timestamp")))latest=new JSONObject(nav.toString()).put("trip",Integer.parseInt(key)).put("arrivalEstimate",tripStates.getJSONObject(key).optJSONObject("arrivalEstimate"));}if(latest!=null)result.put("navigation",latest.put("vehicleIdentityAt",saved.optLong("vehicleIdentityAt")).put("date",current.optString("date")).put("dispatchId",current.optString("dispatchId")).put("vehicleId",current.optString("vehicleId")));}if(owner.equals(current.optString("driverId"))&&store.locationTimestamp()>0)result.put("latitude",store.locationLatitude()).put("longitude",store.locationLongitude()).put("accuracy",store.locationAccuracy()).put("speed",store.locationSpeed()<0?JSONObject.NULL:store.locationSpeed()).put("heading",store.locationHeading()<0?JSONObject.NULL:store.locationHeading()).put("speedAccuracy",store.locationSpeedAccuracy()<0?JSONObject.NULL:store.locationSpeedAccuracy()).put("provider",store.locationProvider()).put("timestamp",store.locationTimestamp());callback("bus70NativeLocationStatus",result);}catch(Exception ignored){}}

    private boolean trustedNoticePage(){Uri page=Uri.parse(web.getUrl()==null?"":web.getUrl());return "https".equals(page.getScheme())&&"skyballpd-wq.github.io".equals(page.getHost())&&page.getPath()!=null&&page.getPath().startsWith("/BUS70-TEST/");}
    private void noticeResult(String id,boolean done){try{callback("bus70OperationsNoticeResult",new JSONObject().put("requestId",id).put("state",done?"DONE":"FAILED"));}catch(Exception ignored){}}
    private void voiceTestResult(String state,String reason){
        try{
            android.media.AudioManager audio=getSystemService(android.media.AudioManager.class);
            java.util.Set<String> outputs=new java.util.LinkedHashSet<>();
            for(android.media.AudioDeviceInfo device:audio.getDevices(android.media.AudioManager.GET_DEVICES_OUTPUTS)){
                int type=device.getType();
                if(type==android.media.AudioDeviceInfo.TYPE_BLUETOOTH_A2DP||type==android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO||type==android.media.AudioDeviceInfo.TYPE_BLE_HEADSET||type==android.media.AudioDeviceInfo.TYPE_BLE_SPEAKER)outputs.add("블루투스");
                else if(type==android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET||type==android.media.AudioDeviceInfo.TYPE_WIRED_HEADPHONES)outputs.add("이어폰");
                else if(type==android.media.AudioDeviceInfo.TYPE_USB_DEVICE||type==android.media.AudioDeviceInfo.TYPE_USB_HEADSET)outputs.add("USB 오디오");
            }
            JSONObject result=new JSONObject().put("state",state).put("reason",reason)
                .put("versionCode",getPackageManager().getPackageInfo(getPackageName(),0).versionCode)
                .put("accepted",!"failed".equals(state))
                .put("speechBoostState",safetyTestVoice==null?"":safetyTestVoice.boostState())
                .put("mediaVolume",audio.getStreamVolume(android.media.AudioManager.STREAM_MUSIC))
                .put("mediaMax",audio.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC))
                .put("alarmVolume",audio.getStreamVolume(android.media.AudioManager.STREAM_ALARM))
                .put("alarmMax",audio.getStreamMaxVolume(android.media.AudioManager.STREAM_ALARM))
                .put("communicationMode",audio.getMode()!=android.media.AudioManager.MODE_NORMAL)
                .put("connectedOutputs",new org.json.JSONArray(outputs));
            callback("bus70SafetyVoiceTest",result);
        }catch(Exception ignored){}
    }
    private void speechAudioSettingsResult(){
        try{callback("bus70SpeechAudioSettings",new JSONObject().put("enabled",new NativeStore(this).speechBoost()));}catch(Exception ignored){}
    }
    public final class Bridge {
        @JavascriptInterface public void speechAudioSettings(){runOnUiThread(()->{if(trustedNoticePage())speechAudioSettingsResult();});}
        @JavascriptInterface public void setSpeechBoost(boolean enabled){runOnUiThread(()->{
            if(!trustedNoticePage()||!hasWindowFocus()||isFinishing()||isDestroyed())return;
            new NativeStore(MainActivity.this).speechBoost(enabled);speechAudioSettingsResult();
        });}
        @JavascriptInterface public void setOperationsNoticeSession(String owner){runOnUiThread(()->{if(!trustedNoticePage())return;noticeGeneration++;if(safetyTestVoice!=null)safetyTestVoice.stopNotice();operationsNoticeOwner=owner==null?"":owner;});}
        @JavascriptInterface public void stopOperationsNotice(){runOnUiThread(()->{if(trustedNoticePage()){noticeGeneration++;if(safetyTestVoice!=null)safetyTestVoice.stopNotice();}});}
        @JavascriptInterface public void speakOperationsNotice(String json){runOnUiThread(()->{
            try{JSONObject r=new JSONObject(json);String id=r.optString("requestId"),owner=r.optString("driverId"),message=r.optString("message");
                if(!trustedNoticePage()||!hasWindowFocus()||isFinishing()||isDestroyed()||operationsNoticeOwner.isEmpty()||!owner.equals(operationsNoticeOwner)||id.isEmpty()||message.isEmpty()||message.length()>800){noticeResult(id,false);return;}
                if(safetyTestVoice==null)safetyTestVoice=new ArrivalVoice(MainActivity.this);
                final long generation=++noticeGeneration;
                web.postDelayed(new Runnable(){int tries=0;public void run(){
                    if(generation!=noticeGeneration||!hasWindowFocus()||!owner.equals(operationsNoticeOwner)||isFinishing()||isDestroyed()||!trustedNoticePage()){noticeResult(id,false);return;}
                    if(!safetyTestVoice.ready()&&tries++<15){web.postDelayed(this,200);return;}
                    if(!safetyTestVoice.speakNotice(message,done->noticeResult(id,done)))noticeResult(id,false);
                }},200);
            }catch(Exception ignored){}
        });}

        @JavascriptInterface public void speakDriverGuidance(String json){runOnUiThread(()->{
            String requestId=""; boolean accepted=false;
            try {
                JSONObject request=new JSONObject(json);requestId=request.optString("requestId");
                Uri page=Uri.parse(web.getUrl()==null?"":web.getUrl());
                NativeStore store=new NativeStore(MainActivity.this);
                JSONObject schedule=new JSONObject(store.trackingSchedule().isEmpty()?"{}":store.trackingSchedule());
                String message=DriverGuidancePolicy.message(request,schedule);
                long now=System.currentTimeMillis(),age=now-store.locationTimestamp();
                if(message!=null&&hasWindowFocus()&&!isFinishing()&&!isDestroyed()
                        &&"https".equals(page.getScheme())&&"skyballpd-wq.github.io".equals(page.getHost())
                        &&page.getPath().startsWith("/BUS70-TEST/")&&store.locationTracking()
                        &&age>=0&&age<=6000&&store.locationAccuracy()>=0&&store.locationAccuracy()<=30
                        &&now-lastDriverGuidanceAt>=30000){
                    if(safetyTestVoice==null)safetyTestVoice=new ArrivalVoice(MainActivity.this);
                    accepted=safetyTestVoice.speak(message);
                    if(accepted)lastDriverGuidanceAt=now;
                }
            }catch(Exception ignored){}
            try{callback("bus70DriverGuidanceResult",new JSONObject().put("requestId",requestId).put("accepted",accepted));}catch(Exception ignored){}
        });}
        @JavascriptInterface public void testSafetyVoice(){runOnUiThread(()->{
            if(!trustedNoticePage()||!hasWindowFocus()||isFinishing()||isDestroyed())return;
            if(safetyTestVoice==null)safetyTestVoice=new ArrivalVoice(MainActivity.this);
            final long generation=++voiceTestGeneration;
            web.postDelayed(new Runnable(){int attempts=0;@Override public void run(){
                if(generation!=voiceTestGeneration||!trustedNoticePage()||!hasWindowFocus()||isFinishing()||isDestroyed())return;
                if(!safetyTestVoice.ready()&&attempts++<15){web.postDelayed(this,200);return;}
                boolean accepted=safetyTestVoice.speakTest("안전운전 음성 시험입니다. 실제 운행 안내도 같은 미디어 음량으로 재생됩니다.",state->runOnUiThread(()->{
                    if(generation==voiceTestGeneration&&trustedNoticePage())voiceTestResult(state,"");
                }));
                voiceTestResult(accepted?"queued":"failed",safetyTestVoice.failure());
            }},200);
        });}
        @JavascriptInterface public void exportDispatchImage(String requestId,String action,String name,String base64){runOnUiThread(()->{
            Uri current=Uri.parse(web.getUrl()==null?"":web.getUrl());
            if(!"https".equals(current.getScheme())||!"skyballpd-wq.github.io".equals(current.getHost())||!current.getPath().startsWith("/BUS70-TEST/"))return;
            if(dispatchImageExporter==null)dispatchImageExporter=new DispatchImageExporter(MainActivity.this,result->callback("bus70DispatchImageResult",result));
            dispatchImageExporter.export(requestId,action,name,base64);
        });}
        @JavascriptInterface public void saveWorkbook(String name,String base64){runOnUiThread(()->{
            try{
                Uri current=Uri.parse(web.getUrl()==null?"":web.getUrl());
                if(!"https".equals(current.getScheme())||!"skyballpd-wq.github.io".equals(current.getHost())||!current.getPath().startsWith("/BUS70-TEST/")||workbookBytes!=null||base64.length()>7000000||!name.matches("BUS70-run-log-[0-9-]+_[0-9-]+\\.xlsx"))throw new IllegalArgumentException();
                byte[] bytes=android.util.Base64.decode(base64,android.util.Base64.DEFAULT);
                if(bytes.length<4||bytes.length>5000000||bytes[0]!=80||bytes[1]!=75)throw new IllegalArgumentException();
                workbookBytes=bytes;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").putExtra(Intent.EXTRA_TITLE,name),SAVE_WORKBOOK);
            }catch(Exception e){workbookBytes=null;Toast.makeText(MainActivity.this,"엑셀 저장을 시작하지 못했습니다.",Toast.LENGTH_LONG).show();}
        });}
        @JavascriptInterface public void requestSetup(){runOnUiThread(()->MainActivity.this.requestSetup());}
        @JavascriptInterface public void chooseAlarmSound(){runOnUiThread(()->{Intent i=new Intent(RingtoneManager.ACTION_RINGTONE_PICKER).putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE,RingtoneManager.TYPE_ALARM).putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT,true).putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI,new NativeStore(MainActivity.this).soundUri().isEmpty()?null:Uri.parse(new NativeStore(MainActivity.this).soundUri()));startActivityForResult(i,RINGTONE);});}
        @JavascriptInterface public String capabilities(){try{AlarmManager a=(AlarmManager)getSystemService(ALARM_SERVICE);return new JSONObject().put("android",true).put("calendar",calendarAllowed()).put("location",locationAllowed()).put("exactAlarm",Build.VERSION.SDK_INT<31||a.canScheduleExactAlarms()).put("soundName",new NativeStore(MainActivity.this).soundName()).toString();}catch(Exception e){return "{\"android\":true}";}}
        @JavascriptInterface public void syncSchedule(String json){runOnUiThread(()->{try{JSONObject payload=new JSONObject(json);NativeStore store=new NativeStore(MainActivity.this);updateTrackingSchedule(store,payload,false);JSONObject result=AlarmScheduler.sync(MainActivity.this,payload);if(calendarAllowed()){try{result.put("calendarCount",CalendarSync.sync(MainActivity.this,payload));}catch(Exception calendarError){result.put("calendarError","캘린더 연결 확인 필요 · 운행 알람은 별도 등록됨");}}else result.put("calendarPermission",false);callback("bus70NativeSyncResult",result);}catch(Exception e){try{callback("bus70NativeSyncResult",new JSONObject().put("ok",false).put("message",e.getMessage()));}catch(Exception ignored){}}});}
        @JavascriptInterface public void cancelDriverAlarms(){runOnUiThread(()->{try{AlarmScheduler.cancel(MainActivity.this);cleanupLegacyCalendar();callback("bus70NativeSyncResult",new JSONObject().put("ok",true).put("alarmCount",0).put("message","운행 알림이 해제되었습니다."));}catch(Exception e){try{callback("bus70NativeSyncResult",new JSONObject().put("ok",false).put("message","운행 알림 해제를 확인하지 못했습니다."));}catch(Exception ignored){}}});}
        @JavascriptInterface public void scheduleTestAlarm(int seconds,boolean voice,boolean vibration){runOnUiThread(()->{try{callback("bus70NativeTestResult",AlarmScheduler.scheduleTest(MainActivity.this,seconds,voice,vibration));}catch(Exception e){try{callback("bus70NativeTestResult",new JSONObject().put("ok",false).put("message",e.getMessage()));}catch(Exception ignored){}}});}
        @JavascriptInterface public void alarmStatus(){runOnUiThread(()->{try{callback("bus70NativeAlarmStatus",AlarmScheduler.status(MainActivity.this));}catch(Exception e){try{callback("bus70NativeAlarmStatus",new JSONObject().put("ok",false).put("message",e.getMessage()));}catch(Exception ignored){}}});}
        @JavascriptInterface public void syncTrackingSchedule(String json){
            runOnUiThread(()->{try{updateTrackingSchedule(new NativeStore(MainActivity.this),new JSONObject(json),true);}catch(Exception error){if(trustedNoticePage())stopDuty();}});
        }
        @JavascriptInterface public void ensureLocationTracking(String json){
            runOnUiThread(()->{
                try{
                    JSONObject payload=new JSONObject(json);
                    if(!currentDuty(payload))return;
                    new NativeStore(MainActivity.this).trackingSchedule(payload.toString());
                    if(!DriverLocationService.running)requestLocationAndStart();
                    else sendLocationStatus(true,true,null);
                }catch(Exception error){sendLocationStatus(false,false,"자동기록 배차 연결을 확인하세요.");}
            });
        }
        @JavascriptInterface public void openLocationSettings(){runOnUiThread(()->startActivity(locationAllowed()?new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS):new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()))));}
        @JavascriptInterface public void startLocationTracking(){
            ensureLocationTracking(new NativeStore(MainActivity.this).schedule());
        }
        @JavascriptInterface public void stopLocationTracking(){runOnUiThread(()->{
            NativeStore store=new NativeStore(MainActivity.this);
            String owner="";
            try{owner=new JSONObject(store.trackingSchedule()).optString("driverId");}catch(Exception ignored){}
            stopDuty();
            sendLocationStatus(true,false,store.locationStatus(),owner);
        });}
        @JavascriptInterface public void syncPendingEvents(String driverId,String token){runOnUiThread(()->{
            if(driverId.isEmpty()||token.isEmpty())return;
            NativeStore store=new NativeStore(MainActivity.this);
            sendLocationStatus(true,store.locationTracking()&&DriverLocationService.running,null,driverId);
            EventSync.flush(MainActivity.this,driverId,token,result->sendLocationStatus(true,store.locationTracking()&&DriverLocationService.running,null,driverId));
        });}
        @JavascriptInterface public void locationStatus(){runOnUiThread(()->{NativeStore store=new NativeStore(MainActivity.this);sendLocationStatus(true,store.locationTracking()&&DriverLocationService.running,store.locationStatus());});}
        @JavascriptInterface public void clearDriverSession(){runOnUiThread(()->{operationsNoticeOwner="";noticeGeneration++;if(safetyTestVoice!=null)safetyTestVoice.stopNotice();NativeStore store=new NativeStore(MainActivity.this);stopDuty();try{AlarmScheduler.cancel(MainActivity.this);}catch(Exception ignored){}store.clearDriverSession();});}
    }

    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){super.onActivityResult(requestCode,resultCode,data);if(dispatchImageExporter!=null&&dispatchImageExporter.onResult(requestCode,resultCode,data))return;if(requestCode==SAVE_WORKBOOK){byte[] bytes=workbookBytes;workbookBytes=null;if(resultCode==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){new Thread(()->{boolean ok=false;try(java.io.OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new java.io.IOException();out.write(bytes);ok=true;}catch(Exception ignored){}final boolean saved=ok;runOnUiThread(()->Toast.makeText(this,saved?"운행일지 엑셀 저장 완료":"엑셀 저장 실패 · 다시 시도하세요.",Toast.LENGTH_LONG).show());}).start();}return;}if(photoChooser.result(requestCode,resultCode,data))return;if(requestCode==RINGTONE&&resultCode==RESULT_OK&&data!=null){Uri uri=data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);String value=uri==null?"":uri.toString();String name=uri==null?"휴대폰 기본 알람음":RingtoneManager.getRingtone(this,uri).getTitle(this);new NativeStore(this).sound(value,name);try{callback("bus70NativeSoundSelected",new JSONObject().put("soundName",name));}catch(Exception ignored){}}}
}
