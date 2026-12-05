ANDROID BACKGROUND LOCATION NOTES

This app uses the Flutter `location` package and calls enableBackgroundMode(true) after the user enables sharing inside the app.

Review the current plugin documentation and Android platform requirements before release. Ensure the merged AndroidManifest.xml includes the permissions required by the installed plugin version, including foreground location and location foreground-service permissions. Add the following under the <manifest> element if the plugin/merged manifest does not already supply them:

<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

Do not blindly duplicate permissions; inspect the merged manifest in Android Studio. Android 10+ supports a separate background location permission. On Android 11+, the user may need to open App info > Permissions > Location and select Allow all the time. Android 13+ may request notification permission.

Start location sharing only after the user explicitly turns on the switch while the app is visible. Keep the foreground-service notification visible. The operating system can delay updates due to battery optimization. Force-stop, force-quit, revoked permissions, or process termination can stop tracking. Do not claim guaranteed continuous or second-by-second tracking.
