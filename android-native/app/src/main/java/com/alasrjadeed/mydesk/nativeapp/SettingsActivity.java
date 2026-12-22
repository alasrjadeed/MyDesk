package com.alasrjadeed.mydeskapp;

import android.os.Bundle;
import android.view.KeyEvent;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

public class SettingsActivity extends AppCompatActivity {

    private boolean tvMode = true;
    private boolean darkMode = false;
    private String displayProfile = "TV 1080p";
    private String language = "English";

    private Button btnAbout;
    private Button btnBack;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_settings);

        TextView btnTvMode = (TextView) findViewById(R.id.btnTvMode);
        TextView btnDisplayProfile = (TextView) findViewById(R.id.btnDisplayProfile);
        TextView btnDarkMode = (TextView) findViewById(R.id.btnDarkMode);
        TextView btnLanguage = (TextView) findViewById(R.id.btnLanguage);
        btnAbout = (Button) findViewById(R.id.btnAbout);
        btnBack = (Button) findViewById(R.id.btnBack);

        updateSettingsDisplay(btnTvMode, btnDisplayProfile, btnDarkMode, btnLanguage);

        btnTvMode.setOnClickListener(v -> {
            tvMode = !tvMode;
            updateSettingsDisplay(btnTvMode, btnDisplayProfile, btnDarkMode, btnLanguage);
        });

        btnDisplayProfile.setOnClickListener(v -> {
            if (displayProfile.equals("TV 1080p")) {
                displayProfile = "TV 4K";
            } else {
                displayProfile = "TV 1080p";
            }
            updateSettingsDisplay(btnTvMode, btnDisplayProfile, btnDarkMode, btnLanguage);
        });

        btnDarkMode.setOnClickListener(v -> {
            darkMode = !darkMode;
            updateSettingsDisplay(btnTvMode, btnDisplayProfile, btnDarkMode, btnLanguage);
        });

        btnLanguage.setOnClickListener(v -> {
            if (language.equals("English")) {
                language = "Urdu";
            } else if (language.equals("Urdu")) {
                language = "Arabic";
            } else {
                language = "English";
            }
            updateSettingsDisplay(btnTvMode, btnDisplayProfile, btnDarkMode, btnLanguage);
        });

        btnAbout.setOnClickListener(v -> {
            new android.app.AlertDialog.Builder(this)
                    .setTitle("About MyDesk")
                    .setMessage("MyDesk Native v1.0\n\nA personal desktop companion for Android TV boxes and tablets.\n\nFeatures:\n- Clock\n- Calendar\n- Prayer Times\n- Weather\n- Notes\n- Settings\n\nWorks without WebView - compatible with all Android TV boxes.")
                    .setPositiveButton("OK", null)
                    .show();
        });

        btnBack.setOnClickListener(v -> finish());
    }

    private void updateSettingsDisplay(TextView btnTvMode, TextView btnDisplayProfile,
                                       TextView btnDarkMode, TextView btnLanguage) {
        btnTvMode.setText("TV Mode: " + (tvMode ? "ON" : "OFF"));
        btnDisplayProfile.setText("Profile: " + displayProfile);
        btnDarkMode.setText("Dark Mode: " + (darkMode ? "ON" : "OFF"));
        btnLanguage.setText("Language: " + language);

        int bgColor = darkMode ? getColor(R.color.dark_canvas) : getColor(R.color.ink_canvas);
        int textColor = darkMode ? getColor(R.color.dark_text) : getColor(R.color.ink_text);

        findViewById(android.R.id.content).setBackgroundColor(bgColor);
        btnTvMode.setTextColor(textColor);
        btnDisplayProfile.setTextColor(textColor);
        btnDarkMode.setTextColor(textColor);
        btnLanguage.setTextColor(textColor);
        btnAbout.setTextColor(textColor);
        btnBack.setTextColor(textColor);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            finish();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
