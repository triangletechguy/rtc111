# Funint Live Deployment Notes

These files describe the production Caddy routing for `funint.online`.

The SDK upload flow needs both the updated backend and a Caddy route for:

```text
/admin/sdk-downloads*
```

That route must be proxied to the backend before the generic `/admin/*`
frontend route. Otherwise SDK upload requests return `index.html`.

## Publish The Android AAR

After deploying the backend and Caddy config, upload the rebuilt AAR with:

```bash
curl -X PUT https://funint.online/admin/sdk-downloads/android \
  -H "Authorization: Bearer <admin-session-or-RTC_ADMIN_KEY>" \
  -H "Content-Type: application/vnd.android.package-archive" \
  -H "X-SDK-File-Name: android-sdk-4.2.1.aar" \
  --data-binary @web/public/sdk/android-sdk-4.2.1.aar
```

Verify the public download:

```bash
curl -fsS https://funint.online/sdk-downloads
curl -fsS https://funint.online/sdk-downloads/android -o /tmp/android-sdk-4.2.1.aar
sha256sum /tmp/android-sdk-4.2.1.aar web/public/sdk/android-sdk-4.2.1.aar
```
