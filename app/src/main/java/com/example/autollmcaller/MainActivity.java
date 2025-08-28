package com.example.autollmcaller;

import android.os.Bundle;
import android.content.Intent;
import android.view.View;
import android.widget.Button;
import android.util.Log;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {

    private EditText systemPromptEditText;
    private EditText rssFeedUrlEditText;
    private Button saveSettingsButton;
    private Button triggerLlmCallButton;
    private TextView llmResultTextView;
    private Button playMiniGameButton;

    private static final String TAG = "MainActivity";
    private ResultStorage resultStorage;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        resultStorage = new ResultStorage(getApplicationContext());

        // Get references to UI elements
        systemPromptEditText = findViewById(R.id.systemPromptEditText);
        rssFeedUrlEditText = findViewById(R.id.rssFeedUrlEditText);
        saveSettingsButton = findViewById(R.id.saveSettingsButton);
        triggerLlmCallButton = findViewById(R.id.triggerLlmCallButton);
        llmResultTextView = findViewById(R.id.llmResultTextView);
        playMiniGameButton = findViewById(R.id.playMiniGameButton);

        // Set placeholder onClick listeners
        saveSettingsButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String systemPrompt = systemPromptEditText.getText().toString();
                String rssFeedUrl = rssFeedUrlEditText.getText().toString();

                Log.i(TAG, "Save Settings button clicked.");
                Log.i(TAG, "System Prompt: " + systemPrompt);
                Log.i(TAG, "RSS Feed URL: " + rssFeedUrl);

                // Placeholder for saving settings
                // In a real app, these settings would be saved to SharedPreferences or a database.
                // Example:
                // SharedPreferences sharedPref = getSharedPreferences("AppPreferences", Context.MODE_PRIVATE);
                // SharedPreferences.Editor editor = sharedPref.edit();
                // editor.putString("systemPrompt", systemPrompt);
                // editor.putString("rssFeedUrl", rssFeedUrl);
                // editor.apply();

                Toast.makeText(MainActivity.this, "Settings saved (Placeholder)", Toast.LENGTH_SHORT).show();

                LlmScheduler scheduler = new LlmScheduler();
                scheduler.scheduleLlmCalls("daily"); // Dummy interval, potentially based on saved settings
            }
        });

        triggerLlmCallButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String systemPrompt = systemPromptEditText.getText().toString();
                String result = callLlmApi(systemPrompt);
                llmResultTextView.setText(result);
                Toast.makeText(MainActivity.this, "LLM Call Triggered", Toast.LENGTH_SHORT).show();
            }
        });

        playMiniGameButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Intent intent = new Intent(MainActivity.this, GameActivity.class);
                startActivity(intent);
            }
        });
    }

    private String callLlmApi(String prompt) {
        // Simulate API call
        Log.i(TAG, "LLM API called with prompt: " + prompt);
        // In a real app, you would make a network request here.
        String dummyResult = "LLM called successfully with prompt: " + prompt;
        resultStorage.saveResult(dummyResult, resultStorage.getCurrentTimestamp());
        return dummyResult;
    }
}
