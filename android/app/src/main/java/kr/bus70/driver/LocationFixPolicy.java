package kr.bus70.driver;

/** Pure acceptance rules, independently testable without a phone. */
final class LocationFixPolicy {
    static boolean accept(long ageMs,long timestamp,long lastTimestamp,boolean gps,long sinceGpsMs,float accuracy) {
        return ageMs>=-1000&&ageMs<=10000&&timestamp>lastTimestamp&&accuracy>=0&&accuracy<=60&&(gps||sinceGpsMs>6000);
    }
    static boolean timelyWallClock(long now, long fix) {
        return fix > 0 && fix <= now + 5000L && now - fix <= 10000L;
    }

    // Time since the last attempt uses a monotonic clock. Never advance
    // observedAt when a request fails or a cached fix is returned.
    static boolean uploadDue(long now, long lastAttempt, long minimum, boolean active, boolean nearby) {
        if (lastAttempt == 0) return true;
        long interval = Math.max(15000L, minimum);
        // The driver display uses a 45-second limit for other phones.
        if (nearby) interval = Math.max(interval, active ? 30000L : 60000L);
        return now - lastAttempt >= interval;
    }

    static boolean retainReference(String error, boolean available, long fetched, long now) {
        return "GBIS_REFRESH_PENDING".equals(error) && available && fetched > 0
                && now >= fetched && now - fetched <= 60000L;
    }

    static float speed(boolean gps,boolean hasSpeed,float speed,boolean hasAccuracy,float accuracy) {
        return gps&&hasSpeed&&speed>=0&&speed<=55&&(!hasAccuracy||accuracy<=2.5f)?speed:-1;
    }
}
