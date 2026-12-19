package app.petcare.companion;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PetCareNotificationSoundPlugin.class);
        registerPlugin(PetCareVetLinksPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
