package kr.bus70.driver;

import java.time.Instant;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class RecordingDutyTest {
    private static final long NOW = Instant.parse("2099-04-07T04:00:00Z").toEpochMilli();

    private JSONObject trip(int number) throws Exception {
        return new JSONObject().put("trip",number).put("startTime","08:00");
    }

    private JSONObject plan() throws Exception {
        return new JSONObject().put("recordingEligible",true).put("enabled",false)
            .put("driverId","test-driver").put("dispatchId","test-duty").put("vehicleId","test-bus")
            .put("route","test").put("sequence",1).put("date","2099-04-07")
            .put("apiUrl","https://example.invalid/").put("token","test")
            .put("trips",new JSONArray().put(trip(2)).put(trip(7)));
    }

    @Test public void onlyExplicitlyEligibleDutyStartsRegardlessOfAlarms() throws Exception {
        assertTrue(RecordingDuty.available(plan(),NOW));
        assertFalse(RecordingDuty.available(plan().put("recordingEligible",false).put("enabled",true),NOW));
        assertFalse(RecordingDuty.available(plan().put("recordingEligible","true"),NOW));
        JSONObject legacy = plan();
        legacy.remove("recordingEligible");
        assertFalse(RecordingDuty.available(legacy,NOW));
    }

    @Test public void partialOrInvalidDispatchCannotStart() throws Exception {
        for (String key : new String[]{"token","dispatchId","apiUrl","driverId","vehicleId","route","date"})
            assertFalse(RecordingDuty.available(plan().put(key,""),NOW));
        assertFalse(RecordingDuty.available(plan().put("sequence",0),NOW));
        assertFalse(RecordingDuty.available(plan().put("trips",new JSONArray()),NOW));
        assertFalse(RecordingDuty.available(plan().put("trips",new JSONArray().put(trip(0))),NOW));
    }

    @Test public void serviceDayExpiresAtSeoul0330EvenWithoutAFix() throws Exception {
        long boundary = Instant.parse("2099-04-07T18:30:00Z").toEpochMilli();
        assertTrue(RecordingDuty.available(plan(),boundary-1));
        assertFalse(RecordingDuty.available(plan(),boundary));
        assertFalse(RecordingDuty.available(plan().put("date","2099-04-08"),NOW));
    }

    @Test public void actualLastArrivalClosesEvenWhenOffline() throws Exception {
        JSONObject last = trip(7);
        JSONObject p = plan().put("trips",new JSONArray().put(last).put(trip(2).put("actualEnd","10:00")));
        assertTrue(RecordingDuty.available(p,NOW));
        last.put("actualEnd","21:00");
        assertFalse(RecordingDuty.available(p,NOW));
    }

    @Test public void depotReturnUsesServiceEndRatherThanDisplayedGarage() throws Exception {
        JSONObject last = trip(7).put("endPlace","garage").put("actualEnd","23:50");
        JSONObject p = plan().put("trips",new JSONArray().put(last))
            .put("completionGuidance",new JSONObject().put("serviceEndPlace","terminal")
                .put("deadheadDestination","garage"));
        assertTrue(RecordingDuty.available(p,NOW));
        last.put("deadheadReturnedAt","00:15");
        assertFalse(RecordingDuty.available(p,NOW));
    }

    @Test public void explicitCloseAlwaysEndsDuty() throws Exception {
        JSONObject closed = trip(2).put("shiftEndedAt","09:00");
        assertFalse(RecordingDuty.available(plan().put("trips",new JSONArray().put(closed).put(trip(7))),NOW));
        JSONObject same = trip(2).put("actualEnd","12:00").put("serviceEndPlace","terminal")
            .put("deadheadDestination","terminal");
        assertFalse(RecordingDuty.available(plan().put("trips",new JSONArray().put(same)),NOW));
    }
}
