package app.petcare.companion;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PetCareVetLinks")
public final class PetCareVetLinksPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "");
        switch (url) {
            case "https://petstory.ru/televet/":
            case "https://petstory.ru/pet-insurance/":
            case "https://petstory.ru/test-checker/":
            case "https://petstory.ru/emergency-care-course/":
                break;
            default:
                call.reject("Unsupported Petstory link");
                return;
        }
        Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE);
        Intent intent = call.getBoolean("choose", false) ? Intent.createChooser(view, null) : view;
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(intent);
                call.resolve();
            } catch (ActivityNotFoundException | SecurityException error) {
                call.reject("Cannot open Petstory", error);
            }
        });
    }
}
