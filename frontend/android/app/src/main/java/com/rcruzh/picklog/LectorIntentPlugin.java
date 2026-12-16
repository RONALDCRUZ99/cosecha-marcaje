package com.rcruzh.picklog;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lecturas de PDAs con escáner integrado que entregan el código como intent de difusión
 * (DataWedge y los equivalentes de otras marcas). La ACCIÓN del intent y la CLAVE del dato
 * se configuran en la app («Lector de este equipo»): nada está codificado por marca.
 *
 * Cada lectura se entrega a la web con el evento «lectura» ({ texto }); la web la pasa al
 * mismo motor que el escáner tipo teclado y la cámara.
 */
@CapacitorPlugin(name = "LectorIntent")
public class LectorIntentPlugin extends Plugin {

    private BroadcastReceiver receptor;
    private String clave = "data";

    @PluginMethod
    public void configurar(PluginCall call) {
        boolean activo = Boolean.TRUE.equals(call.getBoolean("activo", false));
        String accion = call.getString("accion", "");
        String extra = call.getString("extra", "data");

        detener();
        if (activo && accion != null && !accion.trim().isEmpty()) {
            clave = (extra == null || extra.trim().isEmpty()) ? "data" : extra.trim();
            receptor = new BroadcastReceiver() {
                @Override
                public void onReceive(Context contexto, Intent intent) {
                    String texto = leerTexto(intent);
                    if (texto != null && !texto.trim().isEmpty()) {
                        JSObject dato = new JSObject();
                        dato.put("texto", texto.trim());
                        notifyListeners("lectura", dato);
                    }
                }
            };
            IntentFilter filtro = new IntentFilter(accion.trim());
            filtro.addCategory(Intent.CATEGORY_DEFAULT);
            Context contexto = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                // Los escáneres son otras apps del sistema: el receptor debe ser exportado.
                contexto.registerReceiver(receptor, filtro, Context.RECEIVER_EXPORTED);
            } else {
                contexto.registerReceiver(receptor, filtro);
            }
        }

        JSObject respuesta = new JSObject();
        respuesta.put("activo", receptor != null);
        call.resolve(respuesta);
    }

    /** El dato puede venir como texto o como bytes según la marca: se aceptan ambos. */
    private String leerTexto(Intent intent) {
        Bundle extras = intent.getExtras();
        if (extras == null) return null;
        Object valor = extras.get(clave);
        if (valor instanceof String) return (String) valor;
        if (valor instanceof byte[]) return new String((byte[]) valor);
        if (valor instanceof CharSequence) return valor.toString();
        return null;
    }

    private void detener() {
        if (receptor != null) {
            try {
                getContext().unregisterReceiver(receptor);
            } catch (IllegalArgumentException ignorado) {
                // Ya no estaba registrado.
            }
            receptor = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        detener();
    }
}
