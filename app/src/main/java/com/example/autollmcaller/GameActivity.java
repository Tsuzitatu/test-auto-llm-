package com.example.autollmcaller;

import android.os.Bundle;
import android.view.WindowManager;

import androidx.appcompat.app.AppCompatActivity;

public class GameActivity extends AppCompatActivity {

	private GameView gameView;

	@Override
	protected void onCreate(Bundle savedInstanceState) {
		super.onCreate(savedInstanceState);
		getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
		gameView = new GameView(this);
		setContentView(gameView);
	}

	@Override
	protected void onPause() {
		super.onPause();
		if (gameView != null) {
			gameView.pauseGame();
		}
	}

	@Override
	protected void onResume() {
		super.onResume();
		if (gameView != null) {
			gameView.resumeGame();
		}
	}
}

