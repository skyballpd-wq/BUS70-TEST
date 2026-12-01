package kr.bus70.driver;

import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.speech.tts.TextToSpeech;

/** Every spoken message uses the same user-controlled media volume as its test. */
final class SpeechAudio {
    private SpeechAudio() {}
    static AudioAttributes attributes() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }
    static Bundle parameters() {
        Bundle params=new Bundle();
        params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM,AudioManager.STREAM_MUSIC);
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,1f);
        return params;
    }
    static AudioFocusRequest focus(AudioManager.OnAudioFocusChangeListener listener,Handler handler) {
        // Ask other media to pause during speech instead of mixing competing audio.
        return new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(attributes()).setWillPauseWhenDucked(true)
            .setOnAudioFocusChangeListener(listener,handler).build();
    }
}
