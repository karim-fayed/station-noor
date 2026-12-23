# Supabase Edge Functions Setup Guide

## Prerequisites
- Supabase CLI installed
- Firebase Service Account JSON file

## Installation Steps

### 1. Install Supabase CLI
```bash
# Windows (PowerShell)
scoop install supabase

# Or download from: https://github.com/supabase/cli/releases
```

### 2. Login to Supabase
```bash
supabase login
```

### 3. Link Your Project
```bash
cd "f:\station-noor-new\new\web-craft-arabia-pro - Copy (3)"
supabase link --project-ref YOUR_PROJECT_REF
```

To find your project ref:
- Go to Supabase Dashboard
- Settings → General → Reference ID

### 4. Set Firebase Service Account Secret

**Option A: Via Supabase Dashboard (Recommended)**
1. Go to Supabase Dashboard
2. Settings → Edge Functions → Secrets
3. Add new secret:
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Value: Paste entire contents of your Firebase service account JSON file

**Option B: Via CLI**
```bash
# Create a file with your service account JSON
# Then run:
supabase secrets set FIREBASE_SERVICE_ACCOUNT="$(cat path/to/serviceAccount.json)"
```

### 5. Deploy Edge Function
```bash
supabase functions deploy send-notification
```

### 6. Verify Deployment
```bash
supabase functions list
```

You should see `send-notification` in the list.

## Testing

### Test via curl
```bash
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-notification \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "notification": {
      "title": "Test Notification",
      "body": "This is a test",
      "linkUrl": "/"
    }
  }'
```

### Test via Admin Panel
1. Navigate to `/admin/notifications`
2. Fill in title and body
3. Click "إرسال الإشعار"
4. Check browser console for response

## Troubleshooting

### Function not found
```bash
# Redeploy
supabase functions deploy send-notification --no-verify-jwt
```

### Secret not set
```bash
# Verify secrets
supabase secrets list

# Set again if needed
supabase secrets set FIREBASE_SERVICE_ACCOUNT="$(cat serviceAccount.json)"
```

### CORS errors
The function includes CORS headers. If you still see errors:
1. Check Supabase Dashboard → Edge Functions → Configuration
2. Ensure your domain is allowed

## Environment Variables

The Edge Function automatically has access to:
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key (auto-injected)
- `FIREBASE_SERVICE_ACCOUNT` - Your Firebase service account (you set this)

## Security Notes

✅ Service account JSON is stored as encrypted secret
✅ Only admin users can send notifications (verified in function)
✅ Function uses service role key for database access
✅ OAuth2 tokens are generated on-demand and expire after 1 hour
✅ No sensitive credentials exposed to client

## Cost Considerations

- Edge Functions: Free tier includes 500K invocations/month
- Each notification send = 1 invocation
- Batch processing minimizes function execution time
- Typical execution time: 2-5 seconds for 100 notifications

## Next Steps

1. ✅ Deploy Edge Function
2. ✅ Set Firebase Service Account secret
3. ✅ Test notification sending
4. Run database migration (if not done)
5. Test on real devices
