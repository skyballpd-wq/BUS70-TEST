package kr.bus70.driver;

import org.junit.Test;
import static kr.bus70.driver.MascotPinPolicy.Choice.*;
import static kr.bus70.driver.MascotPinPolicy.decide;
import static org.junit.Assert.assertEquals;

public class MascotPinPolicyTest {
    @Test public void newInstallAndUpgradeWithoutWidgetCanAskExactlyOnce() {
        assertEquals(REQUEST, decide(false,false,true,true,false,true,true));
        assertEquals(SKIP, decide(true,false,true,true,false,true,true));
        assertEquals(REMEMBER, decide(false,true,true,true,false,true,true));
        assertEquals(REMEMBER, decide(false,true,true,true,false,true,false));
        assertEquals(GUIDE, decide(false,false,true,true,false,true,false));
    }

    @Test public void noPromptsDuringRecordingFromNotificationsOrOnAnInactiveWindow() {
        for (int bits = 0; bits < 128; bits++) {
            boolean seen=(bits&1)!=0, installed=(bits&2)!=0, direct=(bits&4)!=0;
            boolean focus=(bits&8)!=0, recording=(bits&16)!=0, motion=(bits&32)!=0, pin=(bits&64)!=0;
            MascotPinPolicy.Choice result=decide(seen,installed,direct,focus,recording,motion,pin);
            boolean eligible=!seen && !installed && direct && focus && !recording && motion;
            assertEquals("request "+bits, eligible && pin, result==REQUEST);
            assertEquals("guide "+bits, eligible && !pin, result==GUIDE);
        }
    }
}
