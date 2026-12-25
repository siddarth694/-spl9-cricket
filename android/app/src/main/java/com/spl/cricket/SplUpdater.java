package com.spl.cricket;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="SplUpdater")
public class SplUpdater extends Plugin {
 @PluginMethod public void openRelease(PluginCall call) {
  String url=call.getString("url", "");
  if (!url.matches("https://github\\.com/siddarth694/-spl9-cricket/releases/download/spl-v[0-9]+(\\.[0-9]+){1,3}/SPL\\.apk")) {call.reject("Invalid release URL");return;}
  getActivity().runOnUiThread(()->{try {getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));call.resolve();}catch(Exception e){call.reject("Cannot open browser");}});
 }
}
