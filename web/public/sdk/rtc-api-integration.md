# RTC API Integration

Use this guide when a client backend needs to create users, rooms, sessions, and short-lived RTC tokens for the Flutter SDK voice service.

## Base URL

Production:

```text
https://funint.online
```

## Authentication

Client API endpoints use the per-project server secret:

```http
Authorization: Bearer <CLIENT_API_KEY>
```

Keep this secret on the client backend only. Do not ship it inside a Flutter app or any distributed client.

## Common Flow

1. Create or select an RTC project in the admin dashboard.
2. Copy the project App ID, App Key, and server secret.
3. Sync the app user with `/client/users/sync`.
4. Create or update the room with `/client/rooms`.
5. Issue a short-lived RTC token with `/client/rtc/token`.
6. Send only the short-lived token to the Flutter app.

Supported primary voice modes:

- `voice` for a standard voice room.
- `voice_call` for a private 1:1 voice call.
- `group_voice` for a group voice room.
- `youtube` for a voice-only room that syncs the selected YouTube video state.

Use audio permissions only for these modes. The Flutter SDK enables voice noise
cancellation for its voice room helpers.

## Issue An RTC Token

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "app_id": "your-app-id",
    "app_key": "app_...",
    "external_user_id": "user-123",
    "room_id": "support-room-1",
    "role": "publisher",
    "rtc_mode": "group_voice",
    "permissions": ["join", "publish_audio", "chat", "signal"]
  }'
```

Return the response `access_token` to the Flutter app and use it with the Flutter SDK room helpers.

## Create A YouTube Voice Room

The RTC media stays voice-only. Store the selected YouTube video id or URL in
room metadata, or let the Flutter SDK publish it through the room signaling
events after join.

```bash
curl -X POST https://funint.online/client/rooms \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "room_id": "watch-room-1",
    "name": "Watch Room 1",
    "room_type": "youtube",
    "max_participants": 12,
    "metadata": {
      "youtube_video": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    }
  }'
```

Issue the token with `rtc_mode: "youtube"` and audio permissions:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "user-123",
    "room_id": "watch-room-1",
    "role": "publisher",
    "rtc_mode": "youtube",
    "permissions": ["join", "publish_audio", "chat", "signal"]
  }'
```

The Flutter app renders the YouTube player locally and uses SDK events such as
`youtubeStateChanged` to keep participants in sync.
