package com.example.autollmcaller;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.SurfaceView;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Random;

public class GameView extends SurfaceView implements SurfaceHolder.Callback {

	private static final int TARGET_FPS = 60;
	private static final long FRAME_TIME_NANOS = 1_000_000_000L / TARGET_FPS;

	private final SurfaceHolder surfaceHolder;
	private final Paint paint;
	private final Random random;

	private GameThread gameThread;

	// Player properties
	private float playerX;
	private float playerY;
	private float playerRadius;
	private int playerColor = Color.parseColor("#4285F4");

	// Coins
	private static class Coin {
		float x;
		float y;
		float radius;
		float speedY;
		int color;
	}

	private final List<Coin> coins = new ArrayList<>();
	private long lastSpawnTimeMs = 0L;
	private long spawnIntervalMs = 700L;
	private float baseCoinSpeed = 350f; // dp/s-like in pixels per second (approx)

	// Score
	private int score = 0;
	private int highScore = 0;
	private static final String PREFS_NAME = "mini_game_prefs";
	private static final String KEY_HIGH_SCORE = "high_score";

	// Lives and game over
	private int lives = 3;
	private boolean isGameOver = false;

	// Control flags
	private volatile boolean isPaused = false;

	public GameView(Context context) {
		super(context);
		surfaceHolder = getHolder();
		surfaceHolder.addCallback(this);
		paint = new Paint(Paint.ANTI_ALIAS_FLAG);
		random = new Random();
		loadHighScore();
	}

	private void initGame(int width, int height) {
		playerRadius = Math.max(32, Math.min(width, height) / 18f);
		playerX = width / 2f;
		playerY = height - (playerRadius * 2.2f);
		coins.clear();
		score = 0;
		lives = 3;
		isGameOver = false;
		lastSpawnTimeMs = 0L;
		spawnIntervalMs = 700L;
		baseCoinSpeed = Math.max(280f, Math.min(width, height) / 2.5f);
	}

	@Override
	public boolean onTouchEvent(MotionEvent event) {
		if (event.getAction() == MotionEvent.ACTION_DOWN || event.getAction() == MotionEvent.ACTION_MOVE) {
			if (isGameOver && event.getAction() == MotionEvent.ACTION_DOWN) {
				// Restart game on tap
				Canvas c = null;
				try {
					c = surfaceHolder.lockCanvas();
					if (c != null) {
						initGame(c.getWidth(), c.getHeight());
					}
				} finally {
					if (c != null) {
						surfaceHolder.unlockCanvasAndPost(c);
					}
				}
				return true;
			}
			playerX = event.getX();
			return true;
		}
		return super.onTouchEvent(event);
	}

	@Override
	public void surfaceCreated(SurfaceHolder holder) {
		// Initialize game with current surface size
		Canvas canvas = null;
		try {
			canvas = holder.lockCanvas();
			if (canvas != null) {
				initGame(canvas.getWidth(), canvas.getHeight());
			}
		} finally {
			if (canvas != null) {
				holder.unlockCanvasAndPost(canvas);
			}
		}

		gameThread = new GameThread();
		gameThread.setRunning(true);
		gameThread.start();
	}

	@Override
	public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
		initGame(width, height);
	}

	@Override
	public void surfaceDestroyed(SurfaceHolder holder) {
		if (gameThread != null) {
			gameThread.setRunning(false);
			try {
				gameThread.join();
			} catch (InterruptedException ignored) {
			}
		}
	}

	public void pauseGame() {
		isPaused = true;
	}

	public void resumeGame() {
		isPaused = false;
	}

	private void updateGame(float deltaSeconds, int width, int height) {
		if (isPaused || isGameOver) return;

		// Clamp player inside the screen
		playerX = Math.max(playerRadius, Math.min(width - playerRadius, playerX));

		// Spawn coins
		long nowMs = System.currentTimeMillis();
		if (lastSpawnTimeMs == 0L) {
			lastSpawnTimeMs = nowMs;
		}
		if (nowMs - lastSpawnTimeMs >= spawnIntervalMs) {
			spawnCoin(width);
			lastSpawnTimeMs = nowMs;
			// Gradually increase difficulty
			if (spawnIntervalMs > 220) {
				spawnIntervalMs -= 10;
			}
			baseCoinSpeed *= 1.01f;
		}

		// Move coins and check collisions
		Iterator<Coin> iterator = coins.iterator();
		while (iterator.hasNext()) {
			Coin c = iterator.next();
			c.y += c.speedY * deltaSeconds;
			if (c.y - c.radius > height) {
				iterator.remove();
				lives -= 1;
				if (lives <= 0) {
					isGameOver = true;
				}
				continue;
			}
			float dx = c.x - playerX;
			float dy = c.y - playerY;
			float rSum = c.radius + playerRadius;
			if ((dx * dx + dy * dy) <= (rSum * rSum)) {
				iterator.remove();
				score += 1;
				if (score > highScore) {
					highScore = score;
					saveHighScore();
				}
			}
		}
	}

	private void spawnCoin(int width) {
		Coin c = new Coin();
		c.radius = Math.max(14, playerRadius * 0.5f + random.nextFloat() * playerRadius * 0.25f);
		c.x = c.radius + random.nextFloat() * (width - 2 * c.radius);
		c.y = -c.radius;
		c.speedY = baseCoinSpeed * (0.75f + random.nextFloat() * 0.6f);
		c.color = Color.parseColor(random.nextBoolean() ? "#FBBC05" : "#34A853");
		coins.add(c);
	}

	private void render(Canvas canvas) {
		// Background
		canvas.drawColor(Color.parseColor("#121212"));

		// Player
		paint.setColor(playerColor);
		canvas.drawCircle(playerX, playerY, playerRadius, paint);

		// Coins
		for (Coin c : coins) {
			paint.setColor(c.color);
			canvas.drawCircle(c.x, c.y, c.radius, paint);
		}

		// HUD
		paint.setColor(Color.WHITE);
		paint.setTextSize(Math.max(36, playerRadius * 0.9f));
		paint.setTextAlign(Paint.Align.LEFT);
		canvas.drawText("Score: " + score, playerRadius * 0.6f, playerRadius * 1.4f, paint);
		canvas.drawText("Best: " + highScore, playerRadius * 0.6f, playerRadius * 2.3f, paint);

		paint.setTextAlign(Paint.Align.RIGHT);
		canvas.drawText("Lives: " + lives, canvas.getWidth() - playerRadius * 0.6f, playerRadius * 1.4f, paint);

		// Game Over overlay
		if (isGameOver) {
			paint.setColor(Color.argb(200, 0, 0, 0));
			canvas.drawRect(0, 0, canvas.getWidth(), canvas.getHeight(), paint);
			paint.setColor(Color.WHITE);
			paint.setTextAlign(Paint.Align.CENTER);
			paint.setTextSize(Math.max(48, playerRadius * 1.2f));
			canvas.drawText("Game Over", canvas.getWidth() / 2f, canvas.getHeight() / 2f - playerRadius, paint);
			paint.setTextSize(Math.max(36, playerRadius));
			canvas.drawText("Score: " + score + "  Best: " + highScore, canvas.getWidth() / 2f, canvas.getHeight() / 2f + playerRadius * 0.5f, paint);

			paint.setTextSize(Math.max(28, playerRadius * 0.8f));
			canvas.drawText("Tap to restart", canvas.getWidth() / 2f, canvas.getHeight() / 2f + playerRadius * 2.0f, paint);
		}
	}

	private void loadHighScore() {
		SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
		highScore = prefs.getInt(KEY_HIGH_SCORE, 0);
	}

	private void saveHighScore() {
		SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
		prefs.edit().putInt(KEY_HIGH_SCORE, highScore).apply();
	}

	private class GameThread extends Thread {
		private volatile boolean running;

		void setRunning(boolean running) {
			this.running = running;
		}

		@Override
		public void run() {
			long previous = System.nanoTime();
			while (running) {
				long start = System.nanoTime();
				long elapsed = start - previous;
				previous = start;

				float deltaSeconds = Math.min(0.05f, elapsed / 1_000_000_000f);

				Canvas canvas = null;
				try {
					canvas = surfaceHolder.lockCanvas();
					if (canvas != null) {
						updateGame(deltaSeconds, canvas.getWidth(), canvas.getHeight());
						render(canvas);
					}
				} finally {
					if (canvas != null) {
						surfaceHolder.unlockCanvasAndPost(canvas);
					}
				}

				// Frame pacing
				long frameNanos = System.nanoTime() - start;
				long sleepNanos = FRAME_TIME_NANOS - frameNanos;
				if (sleepNanos > 0) {
					try {
						Thread.sleep(sleepNanos / 1_000_000L, (int) (sleepNanos % 1_000_000L));
					} catch (InterruptedException ignored) {
					}
				}
			}
		}
	}
}

