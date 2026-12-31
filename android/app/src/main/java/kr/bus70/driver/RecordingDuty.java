package kr.bus70.driver;

import java.time.Instant;
import java.time.ZoneId;
import org.json.JSONArray;
import org.json.JSONObject;

/** Local guard only. Server authorization is required for every upload. */
final class RecordingDuty {
    private RecordingDuty() {}

    static boolean available(JSONObject plan, long now) {
        if (plan == null || !Boolean.TRUE.equals(plan.opt("recordingEligible"))
                || plan.optInt("sequence") <= 0) return false;
        for (String key : new String[]{"driverId","dispatchId","vehicleId","route","apiUrl","token"})
            if (plan.isNull(key) || plan.optString(key).trim().isEmpty()) return false;
        String date = Instant.ofEpochMilli(now).atZone(ZoneId.of("Asia/Seoul"))
                .minusMinutes(210).toLocalDate().toString();
        return date.equals(plan.optString("date")) && !finished(plan);
    }

    // Trips may begin at 2 and do not need consecutive numbers. Neither the
    // timetable clock nor a pending upload determines duty completion.
    static boolean finished(JSONObject plan) {
        JSONArray trips = plan.optJSONArray("trips");
        if (trips == null || trips.length() == 0) return true;
        JSONObject last = null;
        for (int i = 0; i < trips.length(); i++) {
            JSONObject t = trips.optJSONObject(i);
            if (t == null || t.optInt("trip") < 1 || t.optString("startTime").isEmpty()
                    || recorded(t, "shiftEndedAt")) return true;
            if (last == null || t.optInt("trip") > last.optInt("trip")) last = t;
        }
        return last == null || recorded(last, "actualEnd")
                && (!needsReturn(last, plan.optJSONObject("completionGuidance"))
                    || recorded(last, "deadheadReturnedAt"));
    }

    static boolean needsReturn(JSONObject trip, JSONObject finish) {
        String dest = trip.optString("deadheadDestination");
        String end = trip.optString("serviceEndPlace");
        if (finish != null) {
            if (dest.isEmpty()) dest = finish.optString("deadheadDestination");
            if (end.isEmpty()) end = finish.optString("serviceEndPlace");
        }
        if (end.isEmpty()) end = trip.optString("endPlace");
        return !dest.isEmpty() && !dest.equals(end);
    }

    private static boolean recorded(JSONObject trip, String field) {
        return !trip.isNull(field) && !trip.optString(field).trim().isEmpty();
    }
}
