package com.wordwise.hskvocabulary;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

public class WordWidgetProvider extends AppWidgetProvider {
    private static final String TAG = "WordWidgetProvider";
    private static final String ACTION_NEXT_WORD = "com.wordwise.hskvocabulary.NEXT_WORD";
    private static final String PREFERENCES_NAME = "word_widget";
    private static final String LAST_WORD_KEY = "last_word";
    private static final List<String> VOCABULARY_FILES = Arrays.asList(
            "hsk_vocab_level_1.csv",
            "hsk_vocab_level_2.csv",
            "hsk_vocab_level_3.csv",
            "hsk_vocab_level_4.csv",
            "hsk_vocab_level_5.csv",
            "hsk_vocab_level_6.csv",
            "hsk_vocab_level_7-9.csv");

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_NEXT_WORD.equals(intent.getAction())) {
            int appWidgetId = intent.getIntExtra(
                    AppWidgetManager.EXTRA_APPWIDGET_ID,
                    AppWidgetManager.INVALID_APPWIDGET_ID);
            if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                updateWidgets(
                        context,
                        AppWidgetManager.getInstance(context),
                        new int[]{appWidgetId});
            }
            return;
        }
        super.onReceive(context, intent);
    }

    private void updateWidgets(
            Context context,
            AppWidgetManager appWidgetManager,
            int[] appWidgetIds) {
        VocabularyWord word = chooseNextWord(context);
        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.word_widget);
            if (word == null) {
                views.setTextViewText(R.id.widget_level, "");
                views.setTextViewText(R.id.widget_word, "Vocabulary unavailable");
                views.setTextViewText(R.id.widget_pinyin, "");
                views.setTextViewText(R.id.widget_meaning, "");
                views.setViewVisibility(R.id.widget_next, View.GONE);
            } else {
                views.setTextViewText(R.id.widget_level, "HSK " + word.level);
                views.setTextViewText(R.id.widget_word, word.word);
                views.setTextViewText(R.id.widget_pinyin, word.pinyin);
                views.setTextViewText(R.id.widget_meaning, word.meaning);
                views.setViewVisibility(R.id.widget_next, View.VISIBLE);

                Intent nextIntent = new Intent(context, WordWidgetProvider.class);
                nextIntent.setAction(ACTION_NEXT_WORD);
                nextIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
                PendingIntent nextPendingIntent = PendingIntent.getBroadcast(
                        context,
                        appWidgetId,
                        nextIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                views.setOnClickPendingIntent(R.id.widget_next, nextPendingIntent);

                Intent openAppIntent = new Intent(context, MainActivity.class);
                openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent openAppPendingIntent = PendingIntent.getActivity(
                        context,
                        appWidgetId,
                        openAppIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                views.setOnClickPendingIntent(R.id.widget_container, openAppPendingIntent);
            }
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }

    private VocabularyWord chooseNextWord(Context context) {
        List<VocabularyWord> words = new ArrayList<>();
        try {
            for (String fileName : VOCABULARY_FILES) {
                readVocabularyFile(context, fileName, words);
            }
        } catch (IOException exception) {
            Log.e(TAG, "Could not read bundled HSK vocabulary.", exception);
            return null;
        }

        if (words.isEmpty()) {
            Log.e(TAG, "The bundled HSK vocabulary contains no words.");
            return null;
        }

        SharedPreferences preferences = context.getSharedPreferences(
                PREFERENCES_NAME,
                Context.MODE_PRIVATE);
        String previousWord = preferences.getString(LAST_WORD_KEY, "");
        List<VocabularyWord> candidates = new ArrayList<>();
        for (VocabularyWord word : words) {
            if (!word.word.equals(previousWord)) {
                candidates.add(word);
            }
        }
        if (candidates.isEmpty()) {
            candidates = words;
        }

        VocabularyWord selected = candidates.get(new Random().nextInt(candidates.size()));
        preferences.edit().putString(LAST_WORD_KEY, selected.word).apply();
        return selected;
    }

    private void readVocabularyFile(
            Context context,
            String fileName,
            List<VocabularyWord> words) throws IOException {
        String assetPath = "public/" + fileName;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                context.getAssets().open(assetPath),
                StandardCharsets.UTF_8))) {
            String line;
            boolean header = true;
            while ((line = reader.readLine()) != null) {
                if (header) {
                    header = false;
                    continue;
                }
                List<String> fields = parseCsvLine(line);
                if (fields.size() < 4) {
                    throw new IOException("Invalid vocabulary row in " + fileName);
                }
                words.add(new VocabularyWord(
                        fields.get(0).trim(),
                        fields.get(1).trim(),
                        fields.get(2).trim(),
                        fields.get(3).trim()));
            }
        }
    }

    private List<String> parseCsvLine(String line) throws IOException {
        List<String> fields = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean inQuotes = false;
        for (int index = 0; index < line.length(); index++) {
            char character = line.charAt(index);
            if (character == '"') {
                if (inQuotes && index + 1 < line.length() && line.charAt(index + 1) == '"') {
                    field.append('"');
                    index++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (character == ',' && !inQuotes) {
                fields.add(field.toString());
                field.setLength(0);
            } else {
                field.append(character);
            }
        }
        if (inQuotes) {
            throw new IOException("Unclosed quoted field in bundled vocabulary.");
        }
        fields.add(field.toString());
        return fields;
    }

    private static final class VocabularyWord {
        final String level;
        final String word;
        final String pinyin;
        final String meaning;

        VocabularyWord(String level, String word, String pinyin, String meaning) {
            this.level = level;
            this.word = word;
            this.pinyin = pinyin;
            this.meaning = meaning;
        }
    }
}
