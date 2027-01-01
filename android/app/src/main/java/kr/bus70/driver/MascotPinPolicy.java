package kr.bus70.driver;

/** Only direct foreground launches are candidates. No account or trip identifiers. */
final class MascotPinPolicy {
    enum Choice { SKIP, DEFER, REMEMBER, GUIDE, REQUEST }

    static Choice decide(boolean handled, boolean installed, boolean directLaunch,
                         boolean focused, boolean recording, boolean motion, boolean supported) {
        if (handled) return Choice.SKIP;
        if (installed) return Choice.REMEMBER;
        if (!directLaunch || !focused || recording || !motion) return Choice.DEFER;
        return supported ? Choice.REQUEST : Choice.GUIDE;
    }

    private MascotPinPolicy() {}
}
