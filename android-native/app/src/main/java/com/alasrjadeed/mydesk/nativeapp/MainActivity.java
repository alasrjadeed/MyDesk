package com.alasrjadeed.mydeskapp;

import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.gridlayout.widget.GridLayout;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends AppCompatActivity {

    private static final int FOCUS_ANIMATION_DURATION = 150;

    private GridLayout gridApps;
    private List<Button> focusableButtons = new ArrayList<>();
    private int currentFocusIndex = -1;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        gridApps = findViewById(R.id.gridApps);
        setupHomeTiles();
        setupTvNavigation();
    }

    private void setupHomeTiles() {
        String[] labels = {
                getString(R.string.nav_clock),
                getString(R.string.nav_calendar),
                getString(R.string.nav_prayer),
                getString(R.string.nav_weather),
                getString(R.string.nav_notes),
                getString(R.string.nav_settings)
        };

        Class<?>[] activities = {
                ClockActivity.class,
                CalendarActivity.class,
                PrayerTimesActivity.class,
                WeatherActivity.class,
                NotesActivity.class,
                SettingsActivity.class
        };

        int columns = 3;
        gridApps.setColumnCount(columns);
        gridApps.setRowCount((labels.length + columns - 1) / columns);

        int index = 0;
        for (int row = 0; row < gridApps.getRowCount(); row++) {
            for (int col = 0; col < columns; col++) {
                if (index >= labels.length) break;

                Button btn = new Button(this);
                btn.setText(labels[index]);
                btn.setTextSize(24f);
                btn.setTextColor(Color.BLACK);
                btn.setBackgroundColor(Color.parseColor("#f7f4ec"));
                btn.setPadding(40, 40, 40, 40);
                btn.setFocusable(true);
                btn.setFocusableInTouchMode(true);

                final Class<?> targetActivity = activities[index];
                btn.setOnClickListener(v -> {
                    Intent intent = new Intent(MainActivity.this, targetActivity);
                    startActivity(intent);
                });

                GridLayout.LayoutParams params = new GridLayout.LayoutParams();
                params.rowSpec = GridLayout.spec(row);
                params.columnSpec = GridLayout.spec(col);
                params.setGravity(Gravity.FILL);
                params.setMargins(12, 12, 12, 12);
                btn.setLayoutParams(params);

                gridApps.addView(btn);
                focusableButtons.add(btn);
                index++;
            }
        }

        if (!focusableButtons.isEmpty()) {
            currentFocusIndex = 0;
            focusableButtons.get(0).requestFocus();
            applyFocusStyle(focusableButtons.get(0), true);
        }
    }

    private void setupTvNavigation() {
        View.OnKeyListener keyListener = new View.OnKeyListener() {
            @Override
            public boolean onKey(View v, int keyCode, KeyEvent event) {
                if (event.getAction() != KeyEvent.ACTION_DOWN) return false;

                switch (keyCode) {
                    case KeyEvent.KEYCODE_DPAD_UP:
                    case KeyEvent.KEYCODE_DPAD_DOWN:
                    case KeyEvent.KEYCODE_DPAD_LEFT:
                    case KeyEvent.KEYCODE_DPAD_RIGHT:
                        return handleDpad(keyCode);

                    case KeyEvent.KEYCODE_DPAD_CENTER:
                    case KeyEvent.KEYCODE_ENTER:
                        if (currentFocusIndex >= 0 && currentFocusIndex < focusableButtons.size()) {
                            focusableButtons.get(currentFocusIndex).performClick();
                        }
                        return true;

                    default:
                        return false;
                }
            }
        };

        for (Button btn : focusableButtons) {
            btn.setOnKeyListener(keyListener);
        }
    }

    private boolean handleDpad(int keyCode) {
        if (focusableButtons.isEmpty()) return false;

        int nextIndex = currentFocusIndex;
        switch (keyCode) {
            case KeyEvent.KEYCODE_DPAD_RIGHT:
                nextIndex = (currentFocusIndex + 1) % focusableButtons.size();
                break;
            case KeyEvent.KEYCODE_DPAD_LEFT:
                nextIndex = (currentFocusIndex - 1 + focusableButtons.size()) % focusableButtons.size();
                break;
            case KeyEvent.KEYCODE_DPAD_DOWN:
                nextIndex = Math.min(currentFocusIndex + 3, focusableButtons.size() - 1);
                break;
            case KeyEvent.KEYCODE_DPAD_UP:
                nextIndex = Math.max(currentFocusIndex - 3, 0);
                break;
        }

        if (nextIndex != currentFocusIndex) {
            applyFocusStyle(focusableButtons.get(currentFocusIndex), false);
            currentFocusIndex = nextIndex;
            applyFocusStyle(focusableButtons.get(nextIndex), true);
            focusableButtons.get(nextIndex).requestFocus();
            return true;
        }

        return false;
    }

    private void applyFocusStyle(Button btn, boolean focused) {
        if (focused) {
            btn.setBackgroundColor(Color.parseColor("#181614"));
            btn.setTextColor(Color.WHITE);
            btn.setOutlineAmbientShadowColor(Color.BLACK);
            btn.setOutlineSpotShadowColor(Color.BLACK);
        } else {
            btn.setBackgroundColor(Color.parseColor("#f7f4ec"));
            btn.setTextColor(Color.BLACK);
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            moveTaskToBack(true);
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
