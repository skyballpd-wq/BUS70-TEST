package kr.bus70.driver;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.AudioFocusRequest;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import org.json.JSONObject;
import java.util.Locale;

public class AlarmPlaybackService extends Service implements TextToSpeech.OnInitListener {
    private static final String CHANNEL="bus70_driver_alarm"; private TextToSpeech tts; private Ringtone ringtone; private JSONObject alarm; private String speechId=""; private boolean ttsReady=false,speakPending=false,active=false; private final Handler handler=new Handler(Looper.getMainLooper());
    private SpeechBoost boost;
    private AudioManager audio; private AudioFocusRequest focus; private boolean focused;
    @Override public void onCreate(){super.onCreate();createChannel();audio=getSystemService(AudioManager.class);focus=SpeechAudio.focus(change->{if(change<0)stopPlayback();},handler);tts=new TextToSpeech(this,this);}
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null){stopPlayback();return START_NOT_STICKY;}
        if("STOP".equals(intent.getAction())){stopPlayback();return START_NOT_STICKY;}
        try{
            JSONObject next=new JSONObject(intent.getStringExtra("alarm"));
            if(!AlarmScheduler.claim(this,next)){if(!active)stopSelf();return START_NOT_STICKY;}
            clearPlayback();alarm=next;active=true;
            startForeground(alarm.getInt("id"),notification(alarm));playSound(alarm);
            if(alarm.optBoolean("vibration",true)){Vibrator v=(Vibrator)getSystemService(VIBRATOR_SERVICE);v.vibrate(VibrationEffect.createWaveform(new long[]{0,500,250,500},-1));}
            handler.postDelayed(()->stopPlayback(),30000);
        }catch(Exception e){stopPlayback();}
        return START_NOT_STICKY;
    }
    private void createChannel(){NotificationChannel c=new NotificationChannel(CHANNEL,"소신여객 운행 알람",NotificationManager.IMPORTANCE_HIGH);c.setDescription("노선별 출근 및 탕별 운행 준비 알람");c.setSound(null,null);getSystemService(NotificationManager.class).createNotificationChannel(c);}
    private Notification notification(JSONObject a)throws Exception{
        Intent open=new Intent(this,MainActivity.class);PendingIntent openPi=PendingIntent.getActivity(this,1,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Intent stop=new Intent(this,AlarmPlaybackService.class).setAction("STOP");PendingIntent stopPi=PendingIntent.getService(this,2,stop,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(a.getString("title")).setContentText(a.getString("message")).setStyle(new Notification.BigTextStyle().bigText(a.getString("message"))).setPriority(Notification.PRIORITY_MAX).setCategory(Notification.CATEGORY_ALARM).setOngoing(true).setContentIntent(openPi).addAction(new Notification.Action.Builder(null,"알람 끄기",stopPi).build()).build();
    }
    private void playSound(JSONObject a){try{String selected=a.optString("soundUri");Uri uri=selected.isEmpty()?RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM):Uri.parse(selected);ringtone=RingtoneManager.getRingtone(this,uri);ringtone.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());ringtone.play();handler.postDelayed(()->{if(ringtone!=null&&ringtone.isPlaying())ringtone.stop();speak();},3000);}catch(Exception e){speak();}}
    private void speak(){
        if(!active)return;
        if(alarm==null||!alarm.optBoolean("voice",true)){stopPlayback();return;}
        if(!ttsReady){speakPending=true;return;}
        try{
            if(audio==null||audio.getStreamVolume(AudioManager.STREAM_MUSIC)==0||audio.requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){stopPlayback();return;}
            focused=true;speakPending=false;speechId=AlarmPolicy.receiptKey(alarm);
            boost=SpeechBoost.open(audio,new NativeStore(this).speechBoost());
            if(tts.speak(alarm.optString("message"),TextToSpeech.QUEUE_FLUSH,boost.parameters(),speechId)!=TextToSpeech.SUCCESS)stopPlayback();
        }catch(RuntimeException error){stopPlayback();}
    }
    @Override public void onInit(int status){
        if(status!=TextToSpeech.SUCCESS||tts==null){stopPlayback();return;}
        int language=tts.setLanguage(Locale.KOREAN);
        if(language==TextToSpeech.LANG_MISSING_DATA||language==TextToSpeech.LANG_NOT_SUPPORTED){stopPlayback();return;}
        ttsReady=true;tts.setSpeechRate(.95f);tts.setAudioAttributes(SpeechAudio.attributes());
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
            public void onStart(String id){}
            public void onDone(String id){handler.post(()->{if(id.equals(speechId))stopPlayback();});}
            public void onError(String id){handler.post(()->{if(id.equals(speechId))stopPlayback();});}
        });
        if(active&&speakPending)speak();
    }
    private void clearPlayback(){active=false;speakPending=false;speechId="";handler.removeCallbacksAndMessages(null);if(ringtone!=null&&ringtone.isPlaying())ringtone.stop();if(tts!=null)tts.stop();if(boost!=null){boost.close();boost=null;}if(focused){focused=false;audio.abandonAudioFocusRequest(focus);}Vibrator v=(Vibrator)getSystemService(VIBRATOR_SERVICE);if(v!=null)v.cancel();}
    private void stopPlayback(){clearPlayback();stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
    @Override public void onDestroy(){clearPlayback();if(tts!=null)tts.shutdown();super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
