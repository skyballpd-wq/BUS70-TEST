package kr.bus70.driver;

import android.media.AudioManager;
import android.media.audiofx.AudioEffect;
import android.media.audiofx.LoudnessEnhancer;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;

/** Bounded speech-only gain. Never changes a device volume or the output route. */
final class SpeechBoost implements AutoCloseable {
    static final int GAIN_MB=600; // +6 dB maximum target, independent of media volume.
    interface Effect {
        void enable();
        boolean enabled();
        void release();
    }
    interface Factory { Effect create(int session); }
    private Effect effect;
    private final Bundle parameters=SpeechAudio.parameters();
    private String state;
    private SpeechBoost(boolean enabled,int session,Factory factory){
        state=enabled?"unsupported":"off";
        if(!enabled||session<=0)return;
        try{
            effect=factory.create(session);effect.enable();
            if(!effect.enabled())throw new IllegalStateException("Speech effect unavailable");
            parameters.putInt(TextToSpeech.Engine.KEY_PARAM_SESSION_ID,session);
            state="ready";
        }catch(RuntimeException unavailable){close();}
    }
    static SpeechBoost open(AudioManager audio,boolean enabled){
        int session=0;
        if(enabled&&audio!=null)try{session=audio.generateAudioSessionId();}catch(RuntimeException ignored){}
        return create(enabled,session,id->new Effect(){
            final LoudnessEnhancer enhancer=new LoudnessEnhancer(id);
            public void enable(){enhancer.setTargetGain(GAIN_MB);if(enhancer.setEnabled(true)!=AudioEffect.SUCCESS)throw new IllegalStateException("Speech effect rejected");}
            public boolean enabled(){return enhancer.hasControl()&&enhancer.getEnabled()&&Math.abs(enhancer.getTargetGain()-GAIN_MB)<1;}
            public void release(){enhancer.release();}
        });
    }
    static SpeechBoost create(boolean enabled,int session,Factory factory){return new SpeechBoost(enabled,session,factory);}
    Bundle parameters(){return new Bundle(parameters);}
    String state(){return state;}
    @Override public void close(){
        if(effect!=null){Effect previous=effect;effect=null;try{previous.release();}catch(RuntimeException ignored){}}
    }
}
