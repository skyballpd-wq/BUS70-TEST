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
    private java.util.function.Consumer<String> playback;
    private String failure="";
    private String utteranceId="";
    private TextToSpeech engine;
    private final AudioManager audio;
    private final NativeStore store;
    private SpeechBoost boost;
    private String boostState="";
    private final AudioFocusRequest focus;
    private final Handler main=new Handler(Looper.getMainLooper());
    private Runnable expiry;
    private boolean focused;
    private boolean ready=false,closed=false;
    ArrivalVoice(Context context){
        store=new NativeStore(context);
        audio=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
        AudioAttributes attributes=SpeechAudio.attributes();
        focus=SpeechAudio.focus(change->{if(change<0){if(engine!=null)engine.stop();finish(false);}},main);
        engine=new TextToSpeech(context,status->{
            if(closed||engine==null)return;
            if(status==TextToSpeech.SUCCESS){
                int language=engine.setLanguage(Locale.KOREAN);
                ready=language!=TextToSpeech.LANG_MISSING_DATA&&language!=TextToSpeech.LANG_NOT_SUPPORTED;
                engine.setSpeechRate(.95f);
                engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    public void onStart(String id){synchronized(ArrivalVoice.class){if(id.equals(utteranceId)&&playback!=null)playback.accept("started");}}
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
    boolean speak(String message){return speak(DriverSpeechText.guidance(message),false,null);}
    boolean speakNotice(String message,java.util.function.Consumer<Boolean> done){return speak(message,true,done);}
    boolean speakTest(String message,java.util.function.Consumer<String> events){return speak(message,true,null,events);}
    String failure(){return failure;}
    String boostState(){return boostState;}
    private boolean speak(String message,boolean isNotice,java.util.function.Consumer<Boolean> done){return speak(message,isNotice,done,null);}
    private synchronized boolean speak(String message,boolean isNotice,java.util.function.Consumer<Boolean> done,java.util.function.Consumer<String> events){
        failure="";boostState="";
        if(!ready||closed){failure="engine";return false;}
        synchronized(ArrivalVoice.class){
            if(activeVoice!=null){if(!isNotice&&activeVoice.notice)activeVoice.stopNotice();else {failure="busy";return false;}}
            // Respect the user's media volume. An inaudible/denied request is
            // not a delivered warning and must not consume its cooldown.
            try{
            if(audio==null||audio.getStreamVolume(AudioManager.STREAM_MUSIC)==0){failure="muted";return false;}
            if(audio.requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){failure="focus";return false;}
            focused=true;
            activeVoice=this;notice=isNotice;completion=done;playback=events;utteranceId=java.util.UUID.randomUUID().toString();
            boost=SpeechBoost.open(audio,store.speechBoost());boostState=boost.state();
            Bundle params=boost.parameters();
            boolean ok=engine.speak(message,TextToSpeech.QUEUE_FLUSH,params,utteranceId)==TextToSpeech.SUCCESS;
            if(ok){String id=utteranceId;expiry=()->{if(id.equals(utteranceId)){engine.stop();finish(id,false);}};main.postDelayed(expiry,Math.min(90000L,Math.max(15000L,message.length()*250L)));}
            if(!ok){failure="engine";finish(false);}return ok;
            }catch(RuntimeException unavailable){failure="engine";finish(false);return false;}
        }
    }
    private void finish(boolean ok){finish(null,ok);}
    private void finish(String id,boolean ok){java.util.function.Consumer<Boolean> done;java.util.function.Consumer<String> events;
        synchronized(ArrivalVoice.class){if(id!=null&&!id.equals(utteranceId))return;if(activeVoice==this)activeVoice=null;done=completion;completion=null;events=playback;playback=null;notice=false;utteranceId="";if(boost!=null){boost.close();boost=null;}if(expiry!=null){main.removeCallbacks(expiry);expiry=null;}if(focused){focused=false;try{audio.abandonAudioFocusRequest(focus);}catch(RuntimeException ignored){}}}
        if(events!=null)events.accept(ok?"completed":"failed");
        if(done!=null)done.accept(ok);
    }
    void stopNotice(){if(notice){if(engine!=null)engine.stop();finish(false);}}
    void close(){finish(false);closed=true;ready=false;if(engine!=null){engine.stop();engine.shutdown();}}
}
