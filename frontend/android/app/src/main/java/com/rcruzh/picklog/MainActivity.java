package com.rcruzh.picklog;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propio (vive en este proyecto): lecturas de PDAs por intent configurable.
        registerPlugin(LectorIntentPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
