package kr.bus70.driver;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

/** Short navigation speech; never opens a full-screen alarm or queues stale advice. */
final class ArrivalVoice {
    private static ArrivalVoice activeVoice;
    private java.util.function.Consumer<Boolean> completion;
    private boolean notice;
    private String utteranceId="";
    private TextToSpeech engine;
    private final AudioManager audio;
    private final AudioFocusRequest focus;
    private final Handler main=new Handler(Looper.getMainLooper());
    private Runnable expiry;
    private boolean focused;
    private boolean ready=false,closed=false;
    ArrivalVoice(Context context){
        audio=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
        AudioAttributes attributes=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
        focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(attributes).setWillPauseWhenDucked(true)
            .setOnAudioFocusChangeListener(change->{if(change<0){if(engine!=null)engine.stop();finish(false);}},main).build();
        engine=new TextToSpeech(context,status->{
            if(closed||engine==null)return;
            if(status==TextToSpeech.SUCCESS){
                int language=engine.setLanguage(Locale.KOREAN);
                ready=language!=TextToSpeech.LANG_MISSING_DATA&&language!=TextToSpeech.LANG_NOT_SUPPORTED;
                engine.setSpeechRate(.95f);
                engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    public void onStart(String id){}
                    public void onDone(String id){finish(id,true);}
                    public void onError(String id){finish(id,false);}
                    @Override public void onStop(String id,boolean interrupted){finish(id,false);}
                });
                engine.setAudioAttributes(attributes);
            }
        });
    }
    boolean speak(){return speak(EarlyArrivalPolicy.MESSAGE);}
    boolean ready(){return ready&&!closed;}
    boolean speak(String message){return speak(message,false,null);}
    boolean speakNotice(String message,java.util.function.Consumer<Boolean> done){return speak(message,true,done);}
    private synchronized boolean speak(String message,boolean isNotice,java.util.function.Consumer<Boolean> done){
        if(!ready||closed)return false;
        synchronized(ArrivalVoice.class){
            if(activeVoice!=null){if(!isNotice&&activeVoice.notice)activeVoice.stopNotice();else return false;}
            // Respect the user's media volume. An inaudible/denied request is
            // not a delivered warning and must not consume its cooldown.
            try{
            if(audio==null||audio.getStreamVolume(AudioManager.STREAM_MUSIC)==0)return false;
            if(audio.requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED)return false;
            focused=true;
            activeVoice=this;notice=isNotice;completion=done;utteranceId=java.util.UUID.randomUUID().toString();
            Bundle params=new Bundle();params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,1f);
            boolean ok=engine.speak(message,TextToSpeech.QUEUE_FLUSH,params,utteranceId)==TextToSpeech.SUCCESS;
            if(ok){String id=utteranceId;expiry=()->{if(id.equals(utteranceId)){engine.stop();finish(id,false);}};main.postDelayed(expiry,Math.min(90000L,Math.max(15000L,message.length()*250L)));}
            if(!ok)finish(false);return ok;
            }catch(RuntimeException unavailable){finish(false);return false;}
        }
    }
    private void finish(boolean ok){finish(null,ok);}
    private void finish(String id,boolean ok){java.util.function.Consumer<Boolean> done;
        synchronized(ArrivalVoice.class){if(id!=null&&!id.equals(utteranceId))return;if(activeVoice==this)activeVoice=null;done=completion;completion=null;notice=false;utteranceId="";if(expiry!=null){main.removeCallbacks(expiry);expiry=null;}if(focused){focused=false;try{audio.abandonAudioFocusRequest(focus);}catch(RuntimeException ignored){}}}
        if(done!=null)done.accept(ok);
    }
    void stopNotice(){if(notice){if(engine!=null)engine.stop();finish(false);}}
    void close(){finish(false);closed=true;ready=false;if(engine!=null){engine.stop();engine.shutdown();}}
}
