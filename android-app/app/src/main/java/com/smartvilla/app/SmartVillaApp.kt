package com.smartvilla.app

import android.app.Application
import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions

class SmartVillaApp : Application() {
    override fun onCreate() {
        super.onCreate()
        try {
            if (FirebaseApp.getApps(this).isEmpty()) {
                val options = FirebaseOptions.Builder()
                    .setDatabaseUrl(AppConfig.FIREBASE_DATABASE_URL)
                    .setProjectId(AppConfig.FIREBASE_PROJECT_ID)
                    .setApplicationId(AppConfig.FIREBASE_APP_ID)
                    .setApiKey(AppConfig.FIREBASE_API_KEY)
                    .build()
                FirebaseApp.initializeApp(this, options)
            }
        } catch (e: Exception) {
            Log.w("SmartVillaApp", "Firebase init failed: ${e.message}", e)
        }
    }
}
