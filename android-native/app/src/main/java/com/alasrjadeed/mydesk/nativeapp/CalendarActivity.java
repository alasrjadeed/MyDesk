package com.alasrjadeed.mydeskapp;

import android.os.Bundle;
import android.view.KeyEvent;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class CalendarActivity extends AppCompatActivity {

    private TextView tvGregorianDate, tvHijriDate;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_calendar);

        tvGregorianDate = findViewById(R.id.tvGregorianDate);
        tvHijriDate = findViewById(R.id.tvHijriDate);
        Button btnBack = findViewById(R.id.btnBack);

        btnBack.setOnClickListener(v -> finish());

        updateCalendar();
    }

    private void updateCalendar() {
        Date now = new Date();
        SimpleDateFormat gregorianFormat = new SimpleDateFormat("EEEE, MMMM dd, yyyy", Locale.getDefault());
        SimpleDateFormat hijriFormat = new SimpleDateFormat("dd MMMM yyyy", new Locale("ar", "SA"));

        tvGregorianDate.setText("Gregorian: " + gregorianFormat.format(now));
        tvHijriDate.setText("Hijri: " + hijriFormat.format(now));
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
