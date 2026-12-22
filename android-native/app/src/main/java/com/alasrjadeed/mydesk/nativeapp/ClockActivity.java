package com.alasrjadeed.mydeskapp;

import android.os.Bundle;
import android.os.Handler;
import android.view.KeyEvent;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class ClockActivity extends AppCompatActivity {

    private TextView tvTime, tvSeconds, tvDate, tvDay;
    private Handler timeHandler;
    private Runnable timeRunnable;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_clock);

        tvTime = findViewById(R.id.tvTime);
        tvSeconds = findViewById(R.id.tvSeconds);
        tvDate = findViewById(R.id.tvDate);
        tvDay = findViewById(R.id.tvDay);
        Button btnBack = findViewById(R.id.btnBack);

        btnBack.setOnFocusChangeListener((v, hasFocus) -> {
            Button btn = (Button) v;
            btn.setBackgroundColor(hasFocus ? getColor(R.color.ink_bar_bg) : getColor(R.color.ink_bar_bg));
            btn.setTextColor(hasFocus ? getColor(R.color.ink_bar_text) : getColor(R.color.ink_bar_text));
        });

        btnBack.setOnClickListener(v -> finish());

        startClock();
    }

    private void startClock() {
        timeHandler = new Handler();
        timeRunnable = new Runnable() {
            @Override
            public void run() {
                updateTime();
                timeHandler.postDelayed(this, 1000);
            }
        };
        timeHandler.post(timeRunnable);
    }

    private void updateTime() {
        Date now = new Date();
        SimpleDateFormat timeFormat = new SimpleDateFormat("hh:mm", Locale.getDefault());
        SimpleDateFormat secondsFormat = new SimpleDateFormat("ss", Locale.getDefault());
        SimpleDateFormat dateFormat = new SimpleDateFormat("EEEE, MMMM dd, yyyy", Locale.getDefault());
        SimpleDateFormat dayFormat = new SimpleDateFormat("dd", Locale.getDefault());

        tvTime.setText(timeFormat.format(now));
        tvSeconds.setText(secondsFormat.format(now));
        tvDate.setText(dateFormat.format(now));
        tvDay.setText("Day " + dayFormat.format(now));
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (timeHandler != null && timeRunnable != null) {
            timeHandler.removeCallbacks(timeRunnable);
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
