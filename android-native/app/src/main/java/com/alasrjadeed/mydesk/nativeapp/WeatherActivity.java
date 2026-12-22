package com.alasrjadeed.mydeskapp;

import android.os.Bundle;
import android.view.KeyEvent;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

public class WeatherActivity extends AppCompatActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_weather);

        TextView tvLocation = findViewById(R.id.tvLocation);
        TextView tvTemperature = findViewById(R.id.tvTemperature);
        TextView tvCondition = findViewById(R.id.tvCondition);
        TextView tvDetails = findViewById(R.id.tvDetails);
        Button btnRefresh = findViewById(R.id.btnRefresh);
        Button btnBack = findViewById(R.id.btnBack);

        tvLocation.setText("Location: Default City");
        tvTemperature.setText("24\u00b0C");
        tvCondition.setText("Partly Cloudy");
        tvDetails.setText("Humidity: 65%\nWind: 12 km/h\nPressure: 1013 hPa");

        btnRefresh.setOnClickListener(v -> {
            tvTemperature.setText("26\u00b0C");
            tvCondition.setText("Sunny");
        });

        btnBack.setOnClickListener(v -> finish());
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
