package kr.bus70.driver;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class DriverSpeechTextTest {
    @Test public void earlyWarningKeepsTenMinutesInclusive() {
        assertEquals("차고지에 예정 시각보다 최소 십 분 일찍 도착할 것으로 예상됩니다. 배차 시간을 확인하고 안전하게 운행하세요.",
                DriverSpeechText.guidance(EarlyArrivalPolicy.MESSAGE));
    }

    @Test public void speaksCountersForBothSides() {
        assertEquals("앞차와 한 정류장 간격입니다.", DriverSpeechText.guidance("앞차와 1정류장 간격입니다."));
        assertEquals("앞차와 두 정류장 간격입니다.", DriverSpeechText.guidance("앞차와 2정류장 간격입니다."));
        assertEquals("뒷차가 한 정류장 이내입니다.", DriverSpeechText.guidance("뒷차가 1정류장 이내입니다."));
        assertEquals("뒷차가 두 정류장 이내입니다.", DriverSpeechText.guidance("뒷차가 2정류장 이내입니다."));
    }

    @Test public void readsSpeedLimitsWithoutChangingTheValue() {
        String[] expected = {"십", "삼십", "사십오", "구십구", "백", "백일", "백십", "백이십"};
        int[] values = {10, 30, 45, 99, 100, 101, 110, 120};
        for (int i = 0; i < values.length; i++) {
            String message = "전방 어린이보호구역입니다. 제한속도 " + values[i] + "킬로미터입니다.";
            assertEquals("전방 어린이보호구역입니다. 제한속도 " + expected[i] + " 킬로미터입니다.",
                    DriverSpeechText.guidance(message));
        }
    }

    @Test public void preservesOtherTextAndDoesNotDoubleConvert() {
        for (String s : new String[]{"예정 시각보다 110분 이상 일찍", "제한속도 121킬로미터입니다.",
                "70번 11정류장", "앞차와 12정류장", "앞차와 두 정류장 간격입니다.",
                "차고지에 예정 시각보다 최소 십 분 일찍 도착할 것으로 예상됩니다."}) {
            assertEquals(s, DriverSpeechText.guidance(s));
        }
    }
}
