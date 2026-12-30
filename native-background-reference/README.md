# Native Background Voice Guard Reference

Web apps and PWAs cannot secretly keep the microphone open once the user completely closes the browser app/tab (for OS privacy and battery reasons).

Inside the web prototype, the **Closed-App Lock-Screen Simulator** lets you demonstrate the exact wake-up flow live in VS Code.

If you later convert this prototype into a real Android APK (for example with **Capacitor** or **Android Studio**):
1. Copy `AndroidVoiceGuardService.kt` into your Android project source package.
2. Declare permissions in `AndroidManifest.xml`:
   - `RECORD_AUDIO`
   - `CAMERA`
   - `ACCESS_FINE_LOCATION`
   - `FOREGROUND_SERVICE`
   - `FOREGROUND_SERVICE_MICROPHONE`
   - `POST_NOTIFICATIONS`
3. Register the service with `android:foregroundServiceType="microphone"`.
4. **Do NOT connect 100, 112, or official emergency numbers** while testing. Keep alerts routed strictly to your saved family & friends test numbers.
5. Pass `sosTriggeredByVoice` / `matchedPhrase` extras into your app screen so it immediately starts GPS capture + rear/front brightness check + 1-minute video/audio recording.
