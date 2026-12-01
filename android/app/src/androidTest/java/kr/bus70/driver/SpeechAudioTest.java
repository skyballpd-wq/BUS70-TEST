package kr.bus70.driver;

import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class SpeechAudioTest {
    @Test public void spokenMessagesFollowMediaButtonsRatherThanAlarmSlider(){
        AudioAttributes attributes=SpeechAudio.attributes();
        assertEquals(AudioManager.STREAM_MUSIC,attributes.getVolumeControlStream());
        assertEquals(AudioAttributes.CONTENT_TYPE_SPEECH,attributes.getContentType());
        assertEquals(AudioManager.STREAM_MUSIC,SpeechAudio.parameters().getInt(TextToSpeech.Engine.KEY_PARAM_STREAM,-1));
        assertEquals(1f,SpeechAudio.parameters().getFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME),0f);
    }
    @Test public void focusMatchesPlaybackAndRequestsPauseInsteadOfMixing(){
        android.media.AudioFocusRequest focus=SpeechAudio.focus(change->{},new Handler(Looper.getMainLooper()));
        assertEquals(SpeechAudio.attributes(),focus.getAudioAttributes());
        assertEquals(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT,focus.getFocusGain());
        assertTrue(focus.willPauseWhenDucked());
    }
}
