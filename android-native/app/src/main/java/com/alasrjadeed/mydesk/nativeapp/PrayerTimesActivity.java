package com.alasrjadeed.mydeskapp;

import android.os.Bundle;
import android.view.KeyEvent;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import java.util.Calendar;

public class PrayerTimesActivity extends AppCompatActivity {

    private LinearLayout prayerTimesContainer;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_prayer_times);

        prayerTimesContainer = findViewById(R.id.prayerTimesContainer);
        Button btnBack = findViewById(R.id.btnBack);

        btnBack.setOnClickListener(v -> finish());

        loadPrayerTimes();
    }

    private void loadPrayerTimes() {
        TextView tvLocation = findViewById(R.id.tvLocation);
        TextView tvNextPrayer = findViewById(R.id.tvNextPrayer);

        tvLocation.setText("Location: Default City");
        tvNextPrayer.setText("Next Prayer: Calculating\u2026");

        String[] prayers = {"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"};
        String[] times = {"05:12", "12:34", "15:45", "18:56", "20:12"};

        Calendar now = Calendar.getInstance();
        int currentHour = now.get(Calendar.HOUR_OF_DAY);
        int currentMinute = now.get(Calendar.MINUTE);
        int currentTime = currentHour * 60 + currentMinute;
        String nextPrayer = "Next Prayer: Fajr (tomorrow)";

        for (int i = 0; i < prayers.length; i++) {
            String[] timeParts = times[i].split(":");
            int prayerTime = Integer.parseInt(timeParts[0]) * 60 + Integer.parseInt(timeParts[1]);

            if (prayerTime > currentTime) {
                nextPrayer = "Next Prayer: " + prayers[i] + " at " + times[i];
                break;
            }
        }

        tvNextPrayer.setText(nextPrayer);

        for (int i = 0; i < prayers.length; i++) {
            TextView prayerView = new TextView(this);
            prayerView.setText(prayers[i] + "   " + times[i]);
            prayerView.setTextSize(24f);
            prayerView.setTextColor(getColor(R.color.ink_text));
            prayerView.setPadding(16, 16, 16, 16);
            prayerView.setBackgroundColor(getColor(R.color.ink_surface));
            prayerView.setFocusable(true);
            prayerView.setFocusableInTouchMode(true);
            prayerView.setOnFocusChangeListener((v, hasFocus) -> {
                TextView tv = (TextView) v;
                tv.setBackgroundColor(hasFocus ? getColor(R.color.ink_bar_bg) : getColor(R.color.ink_surface));
                tv.setTextColor(hasFocus ? getColor(R.color.ink_bar_text) : getColor(R.color.ink_text));
            });

            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            params.setMargins(0, 0, 0, 8);
            prayerView.setLayoutParams(params);

            prayerTimesContainer.addView(prayerView);
        }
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
