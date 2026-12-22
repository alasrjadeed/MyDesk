package com.alasrjadeed.mydeskapp;

import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import java.util.ArrayList;
import java.util.List;

public class NotesActivity extends AppCompatActivity {

    private LinearLayout notesContainer;
    private List<String> notes = new ArrayList<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_notes);

        notesContainer = findViewById(R.id.notesContainer);
        Button btnAddNote = findViewById(R.id.btnAddNote);
        Button btnBack = findViewById(R.id.btnBack);

        btnAddNote.setOnClickListener(v -> addNoteDialog());
        btnBack.setOnClickListener(v -> finish());

        refreshNotes();
    }

    private void addNoteDialog() {
        EditText input = new EditText(this);
        input.setHint("Enter note");
        input.setTextSize(20f);
        input.setPadding(24, 24, 24, 24);
        input.setBackgroundColor(getColor(R.color.ink_surface));
        input.setTextColor(getColor(R.color.ink_text));

        new android.app.AlertDialog.Builder(this)
                .setTitle("Add Note")
                .setView(input)
                .setPositiveButton("Save", (dialog, which) -> {
                    String text = input.getText().toString().trim();
                    if (!text.isEmpty()) {
                        notes.add(text);
                        refreshNotes();
                    }
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void refreshNotes() {
        notesContainer.removeAllViews();

        if (notes.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No notes yet. Add one using the button above.");
            empty.setTextSize(20f);
            empty.setTextColor(getColor(R.color.ink_muted));
            empty.setPadding(16, 16, 16, 16);
            notesContainer.addView(empty);
            return;
        }

        for (int i = 0; i < notes.size(); i++) {
            final int index = i;
            LinearLayout itemLayout = new LinearLayout(this);
            itemLayout.setOrientation(LinearLayout.HORIZONTAL);
            itemLayout.setPadding(16, 16, 16, 16);
            itemLayout.setBackgroundColor(getColor(R.color.ink_surface));

            TextView noteView = new TextView(this);
            noteView.setText(notes.get(i));
            noteView.setTextSize(20f);
            noteView.setTextColor(getColor(R.color.ink_text));
            noteView.setFocusable(true);
            noteView.setFocusableInTouchMode(true);

            Button btnDelete = new Button(this);
            btnDelete.setText(getString(R.string.delete_note));
            btnDelete.setTextSize(16f);
            btnDelete.setTextColor(getColor(R.color.white));
            btnDelete.setBackgroundColor(getColor(R.color.accent));
            btnDelete.setFocusable(true);
            btnDelete.setOnClickListener(v -> {
                notes.remove(index);
                refreshNotes();
            });

            LinearLayout.LayoutParams noteParams = new LinearLayout.LayoutParams(
                    0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            noteParams.setMargins(0, 0, 16, 0);
            noteView.setLayoutParams(noteParams);

            LinearLayout.LayoutParams btnParams = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT);

            itemLayout.addView(noteView);
            itemLayout.addView(btnDelete);

            LinearLayout.LayoutParams itemParams = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT);
            itemParams.setMargins(0, 0, 0, 12);
            itemLayout.setLayoutParams(itemParams);

            notesContainer.addView(itemLayout);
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
