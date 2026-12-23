# Supabase Edge Functions

This directory contains Supabase Edge Functions for the Noor Stations project.

## Functions

### send-notification
Sends push notifications to users via Firebase Cloud Messaging (FCM) using Firebase Admin SDK.

**Endpoint**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-notification`

**Method**: POST

**Authentication**: Requires Bearer token (admin user only)

**Request Body**:
```json
{
  "notification": {
    "title": "Notification Title",
    "body": "Notification body text",
    "imageUrl": "https://example.com/image.jpg",
    "linkUrl": "/"
  }
}
```

**Response**:
```json
{
  "success": true,
  "sentCount": 150,
  "failedCount": 5,
  "totalTokens": 155
}
```

## Setup

See [EDGE_FUNCTIONS_SETUP.md](./EDGE_FUNCTIONS_SETUP.md) for detailed setup instructions.

## Development

### Local Testing
```bash
supabase functions serve send-notification
```

### Deploy
```bash
supabase functions deploy send-notification
```

### View Logs
```bash
supabase functions logs send-notification
```

## Environment Variables

Required secrets (set via Supabase Dashboard or CLI):
- `FIREBASE_SERVICE_ACCOUNT` - Firebase service account JSON

Auto-injected by Supabase:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
