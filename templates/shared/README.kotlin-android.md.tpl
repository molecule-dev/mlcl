For Android, install the Android SDK with platform 35 and set `ANDROID_HOME` to its location. Replace the sample URL with the HTTPS Molecule API address reachable from the device, including the `/api` path.

```bash
cd app
./gradlew -p android assembleDebug -PapiBase=https://example.com/api
```
