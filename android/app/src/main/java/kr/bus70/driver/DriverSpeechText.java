package kr.bus70.driver;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Korean pronunciation for generated driving alerts only. Keep labels and policy data intact. */
final class DriverSpeechText {
    private static final Pattern SPEED = Pattern.compile("제한속도 ([1-9][0-9]{1,2})킬로미터");
    private static final String[] DIGITS = {"", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"};

    private DriverSpeechText() {}

    static String guidance(String message) {
        if (message == null) return null;
        // Avoid a mobile TTS word boundary inside "분 이상". Keep the inclusive threshold.
        String spoken = message.replace("예정 시각보다 10분 이상 일찍", "예정 시각보다 최소 십 분 일찍")
                .replace("앞차와 1정류장", "앞차와 한 정류장")
                .replace("앞차와 2정류장", "앞차와 두 정류장")
                .replace("뒷차가 1정류장", "뒷차가 한 정류장")
                .replace("뒷차가 2정류장", "뒷차가 두 정류장");
        Matcher speed = SPEED.matcher(spoken);
        if (!speed.find()) return spoken;
        int limit = Integer.parseInt(speed.group(1));
        if (limit > 120) return spoken;
        int tens = limit / 10 % 10;
        String number = (limit >= 100 ? "백" : "")
                + (tens == 0 ? "" : (tens == 1 ? "" : DIGITS[tens]) + "십")
                + DIGITS[limit % 10];
        return speed.replaceFirst("제한속도 " + number + " 킬로미터");
    }
}
