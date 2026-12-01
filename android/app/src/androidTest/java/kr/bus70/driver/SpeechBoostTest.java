package kr.bus70.driver;

import android.media.AudioManager;
import android.speech.tts.TextToSpeech;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class SpeechBoostTest {
    static class Effect implements SpeechBoost.Effect {
        int released;boolean enabled;
        public void enable(){enabled=true;}
        public boolean enabled(){return enabled;}
        public void release(){released++;}
    }
    @Test public void sessionIsSharedWithSpeechAndReleasedExactlyOnce(){
        Effect effect=new Effect();
        SpeechBoost boost=SpeechBoost.create(true,123,id->{assertEquals(123,id);return effect;});
        assertEquals("ready",boost.state());assertTrue(effect.enabled);
        assertEquals(123,boost.parameters().getInt(TextToSpeech.Engine.KEY_PARAM_SESSION_ID));
        assertEquals(AudioManager.STREAM_MUSIC,boost.parameters().getInt(TextToSpeech.Engine.KEY_PARAM_STREAM));
        assertEquals(1f,boost.parameters().getFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME),0f);
        boost.close();boost.close();assertEquals(1,effect.released);
    }
    @Test public void unsupportedEffectFallsBackWithoutMutingOrLeavingResources(){
        Effect rejected=new Effect(){@Override public void enable(){throw new UnsupportedOperationException();}};
        try(SpeechBoost boost=SpeechBoost.create(true,124,id->rejected)){
            assertEquals("unsupported",boost.state());assertFalse(boost.parameters().containsKey(TextToSpeech.Engine.KEY_PARAM_SESSION_ID));
            assertEquals(1f,boost.parameters().getFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME),0f);
        }
        assertEquals(1,rejected.released);
        try(SpeechBoost off=SpeechBoost.create(false,0,id->{throw new AssertionError("disabled must not create an effect");})){
            assertEquals("off",off.state());assertFalse(off.parameters().containsKey(TextToSpeech.Engine.KEY_PARAM_SESSION_ID));
        }
    }
    @Test public void realPlatformSessionDoesNotChangeDeviceVolume(){
        AudioManager audio=InstrumentationRegistry.getInstrumentation().getTargetContext().getSystemService(AudioManager.class);
        int media=audio.getStreamVolume(AudioManager.STREAM_MUSIC),alarm=audio.getStreamVolume(AudioManager.STREAM_ALARM);
        try(SpeechBoost boost=SpeechBoost.open(audio,true)){
            assertTrue(boost.state().equals("ready")||boost.state().equals("unsupported"));
            if(boost.state().equals("ready"))assertTrue(boost.parameters().getInt(TextToSpeech.Engine.KEY_PARAM_SESSION_ID)>0);
            assertEquals(media,audio.getStreamVolume(AudioManager.STREAM_MUSIC));assertEquals(alarm,audio.getStreamVolume(AudioManager.STREAM_ALARM));
        }
    }
}
