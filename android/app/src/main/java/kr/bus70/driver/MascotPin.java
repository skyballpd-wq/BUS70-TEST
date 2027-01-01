package kr.bus70.driver;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.Toast;

/** Ask the launcher once. A declined request must never become a prompt on every update. */
final class MascotPin {
    private static final String HANDLED = "home_widget_offered";
    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("bus70_appearance", Context.MODE_PRIVATE);
    }

    static void handled(Context context) {
        preferences(context).edit().putBoolean(HANDLED, true).apply();
    }

    static boolean launcherIntent(Intent intent) {
        return intent != null && Intent.ACTION_MAIN.equals(intent.getAction())
                && intent.hasCategory(Intent.CATEGORY_LAUNCHER);
    }

    static void offer(Activity activity) {
        if (activity.isFinishing() || activity.isDestroyed() || !activity.hasWindowFocus()
                || preferences(activity).getBoolean(HANDLED, false)
                || !launcherIntent(activity.getIntent())) return;
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(activity);
            if (manager == null) return;
            ComponentName provider = new ComponentName(activity, MascotWidget.class);
            int[] ids = manager.getAppWidgetIds(provider);
            if (ids == null) return;
            MascotPinPolicy.Choice choice = MascotPinPolicy.decide(false, ids.length > 0,
                    launcherIntent(activity.getIntent()), activity.hasWindowFocus(),
                    DriverLocationService.running || new NativeStore(activity).locationTracking(),
                    ValueAnimator.areAnimatorsEnabled(), manager.isRequestPinAppWidgetSupported());
            switch (choice) {
                case REMEMBER:
                    handled(activity);
                    return;
                case REQUEST:
                    // A true return means the launcher accepted the request, not that
                    // the user accepted placement. Android gives no cancellation callback.
                    boolean requested = manager.requestPinAppWidget(provider, null, null);
                    handled(activity);
                    if (!requested) guide(activity);
                    return;
                case GUIDE:
                    handled(activity);
                    guide(activity);
                    return;
                default:
                    return;
            }
        } catch (IllegalStateException transientState) {
            // Screen locked or foreground lost. Wait until a fresh, explicit launch.
        } catch (RuntimeException unavailable) {
            // Optional launcher features must never interrupt the driver activity.
        }
    }

    private static void guide(Activity activity) {
        Toast.makeText(activity, "움직이는 버스는 홈 화면을 길게 누른 뒤 위젯에서 ‘"
                + activity.getString(R.string.mascot_name) + "’을 추가하세요.", Toast.LENGTH_LONG).show();
    }

    private MascotPin() {}
}
