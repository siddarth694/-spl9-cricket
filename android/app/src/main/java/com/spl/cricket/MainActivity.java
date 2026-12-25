package com.spl.cricket;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 @Override public void onCreate(Bundle state) {
  registerPlugin(SplUpdater.class);
  super.onCreate(state);
 }
}
