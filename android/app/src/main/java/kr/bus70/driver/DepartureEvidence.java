package kr.bus70.driver;

import org.json.JSONObject;

/** Bounded per-trip proof. An earlier vehicle match is identity, never live position. */
final class DepartureEvidence {
    static boolean identityFresh(long at,long now){return at>0&&now>=at&&now-at<=20*3600000L;}
    static JSONObject update(JSONObject state,JSONObject trip,JSONObject nav,JSONObject hint,long identityAt,long planned,long time,double lat,double lng,double accuracy,double speed)throws Exception {
        JSONObject start=trip.optJSONObject("startLocation"),course=trip.optJSONObject("course");
        int turn=course==null?-1:course.optInt("turnIndex",-1);
        double fraction=nav==null?Double.NaN:nav.optDouble("fraction",Double.NaN);
        JSONObject late=state.optJSONObject("pendingDeparture");
        if(late!=null){
            JSONObject fix=late.getJSONObject("fix");
            if(!state.optBoolean("seenStart")||start==null||RouteMatcher.distance(lat,lng,start)<=start.optDouble("radiusM",80)+30||late.optLong("planned")!=planned||time<late.optLong("at")||
               time-fix.optLong("time")>600000L||hint!=null&&"DIFFERENT".equals(hint.optString("status"))||
               nav!=null&&nav.optBoolean("returnConfirmed")||!trip.optString("actualTurn").isEmpty()||!trip.optString("actualEnd").isEmpty()){
                state.remove("pendingDeparture");
            }else if(identityAt>=late.optLong("at")&&identityFresh(identityAt,time)&&nav!=null&&nav.optBoolean("configured")&&
                     nav.optLong("timestamp")==time&&fraction>=late.optDouble("fraction")&&course!=null&&
                     fraction<(turn>0?turn:course.getJSONArray("stops").length()-1)&&accuracy>=0&&accuracy<=25){
                state.remove("pendingDeparture");
                return fix;
            }
        }
        if(!state.optBoolean("seenStart")||planned<=0||time<planned||time>planned+7200000||start==null||nav==null||!nav.optBoolean("configured")||nav.optBoolean("returnConfirmed")||nav.optLong("timestamp")!=time||course==null||!Double.isFinite(fraction)||fraction<.2||fraction>=Math.min(8,turn>0?turn:8)||!Double.isFinite(accuracy)||!Double.isFinite(speed)||!Double.isFinite(lat)||!Double.isFinite(lng)||accuracy<0||accuracy>25||speed<0||speed>25||hint!=null&&"DIFFERENT".equals(hint.optString("status"))||RouteMatcher.distance(lat,lng,start)<=start.optDouble("radiusM",80)+Math.max(30,accuracy)){
            state.remove("gpsDeparture");return null;
        }
        JSONObject proof=state.optJSONObject("gpsDeparture");
        if(proof!=null){double dt=(time-proof.optLong("lastAt"))/1000.0,travel=RouteMatcher.distance(lat,lng,proof.getJSONObject("last"));if(dt<=0)return null;
            if(dt>15||fraction<proof.optDouble("lastFraction")-.1||travel>dt*30+2*accuracy||time-proof.getJSONObject("first").optLong("time")>600000)proof=null;
            else if(speed>=2.8&&travel/dt>=2.8)proof.put("movingSamples",proof.optInt("movingSamples")+1).put("movingSeconds",proof.optDouble("movingSeconds",0)+dt).put("movingMeters",proof.optDouble("movingMeters",0)+travel);
        }
        if(proof==null&&speed<2.8)return null;
        if(proof==null)proof=new JSONObject().put("first",new JSONObject().put("latitude",lat).put("longitude",lng).put("accuracy",accuracy).put("time",time)).put("firstFraction",fraction).put("samples",0);
        proof.put("last",new JSONObject().put("lat",lat).put("lng",lng)).put("lastAt",time).put("lastFraction",fraction).put("samples",proof.optInt("samples")+1);state.put("gpsDeparture",proof);
        JSONObject first=proof.getJSONObject("first");double meters=RouteMatcher.distance(lat,lng,new JSONObject().put("lat",first.optDouble("latitude")).put("lng",first.optDouble("longitude")));
        boolean ready=proof.optInt("movingSamples")>=5&&proof.optDouble("movingSeconds",0)>=20&&proof.optDouble("movingMeters",0)>=180&&meters>=180&&fraction-proof.optDouble("firstFraction")>=.75;proof.put("ready",ready);
        if(ready&&!identityFresh(identityAt,time)&&!state.has("pendingDeparture"))
            state.put("pendingDeparture",new JSONObject().put("planned",planned).put("at",time).put("fraction",fraction).put("fix",DepartureOnset.first(state,first)));
        return ready&&identityFresh(identityAt,time)?first:null;
    }
}
