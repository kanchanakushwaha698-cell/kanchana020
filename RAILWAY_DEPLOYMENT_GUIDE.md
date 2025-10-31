# 🚂 Railway.app पर Backend Deploy करने का Complete Guide

## ✅ Prerequisites
- Railway CLI installed ✅ (Done)
- GitHub account (optional, but recommended)
- Credit card for verification (free $5 credit milta hai)

## 📋 Step-by-Step Deployment

### Step 1: Railway में Login करें

```powershell
# Browser में Railway login page खुलेगा
railway login
```

**Browser में:**
1. Railway.app account create करें (GitHub से login करना easiest है)
2. Email verify करें
3. Credit card add करें (charged नहीं होगा, sirf verification)
4. $5 free credit automatically mil jayega

### Step 2: Railway Project Create करें

```powershell
cd "c:\Users\91799\Desktop\web\PRODUCT\final product\full website\server"

# New project initialize करें
railway init

# Project name enter करें: kanchana020-backend
```

### Step 3: MySQL Database Add करें

```powershell
# MySQL service add करें
railway add --mysql

# Database connection details देखें
railway variables
```

### Step 4: Environment Variables Set करें

Railway dashboard में जाकर या CLI से:

```powershell
# Production environment variables
railway variables set NODE_ENV=production
railway variables set PORT=4001
railway variables set FRONTEND_URL=https://kanchana020-c90e5.web.app
railway variables set JWT_SECRET=your-super-secret-key-here-change-this
railway variables set JWT_EXPIRES_IN=7d

# Email configuration (optional - for OTP)
railway variables set EMAIL_USER=your-email@gmail.com
railway variables set EMAIL_PASSWORD=your-app-password
```

**JWT_SECRET generate करें:**
```powershell
# Random secure string
-join ((65..90) + (97..122) + (48..57) | Get-Random -Count 48 | % {[char]$_})
```

### Step 5: Database Connection String Set करें

Railway automatically `DATABASE_URL` environment variable create kar deta hai MySQL ke saath.

Verify करें:
```powershell
railway variables | Select-String "DATABASE_URL"
```

### Step 6: Code Deploy करें

```powershell
# First deployment
railway up

# Ya specific folder se deploy
railway up --detach
```

### Step 7: Domain & URL Check करें

```powershell
# Generated URL देखें
railway status

# Public URL enable करें (agar disabled ho)
railway domain
```

Railway automatically ek URL provide karega:
```
https://kanchana020-backend-production.up.railway.app
```

### Step 8: Logs Check करें

```powershell
# Live logs देखें
railway logs

# Ya Railway dashboard में जाएं
railway open
```

---

## 🔧 Important Configuration Files

### server/package.json (already correct)
```json
{
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### Database Configuration (already done)
File: `server/src/config/database.js`
- `DATABASE_URL` automatically detect hota hai
- MySQL connection with SSL enabled

---

## 🎯 Deployment Commands Summary

```powershell
# Complete deployment ek saath
cd "c:\Users\91799\Desktop\web\PRODUCT\final product\full website\server"
railway login
railway init
railway add --mysql
railway variables set NODE_ENV=production
railway variables set PORT=4001
railway variables set FRONTEND_URL=https://kanchana020-c90e5.web.app
railway variables set JWT_SECRET=$((-join ((65..90) + (97..122) + (48..57) | Get-Random -Count 48 | % {[char]$_})))
railway variables set JWT_EXPIRES_IN=7d
railway up
railway domain
```

---

## 🔐 Admin User Production में Create करना

Deploy hone ke baad:

```powershell
# Railway shell में jaen
railway shell

# Admin user create करें
node createAdminUser.js

# Exit
exit
```

---

## 📊 Monitoring & Maintenance

```powershell
# Status check
railway status

# Logs देखें
railway logs --tail

# Variables list
railway variables

# Service restart
railway restart

# Dashboard open करें
railway open
```

---

## 🚀 Frontend को Backend से Connect करना

Backend deploy hone ke baad, frontend में backend URL update करें:

**File:** `frontend/src/config/api.js` या environment variable

```javascript
const API_URL = process.env.VITE_API_URL || 'https://your-backend-url.up.railway.app';
```

Frontend redeploy करें:
```powershell
cd frontend
npm run build
cd ..
firebase deploy --only hosting
```

---

## 💰 Cost & Limits

**Railway Free Tier ($5 credit):**
- $5 free credit har month
- Pay-as-you-go pricing
- Approximately 500-1000 hours usage
- MySQL database included

**Estimated Monthly Cost:**
- Small traffic: $3-5/month
- Medium traffic: $7-10/month
- $5 credit se 1-2 months free

---

## ⚠️ Troubleshooting

### Build Failed
```powershell
# Logs check करें
railway logs

# Local test करें
npm start
```

### Database Connection Error
```powershell
# DATABASE_URL check करें
railway variables | Select-String "DATABASE"

# Railway dashboard में database status check करें
railway open
```

### Port Issues
Railway automatically `PORT` environment variable provide karta hai.
Make sure server `process.env.PORT` use kar raha hai.

---

## 📝 Next Steps After Deployment

1. ✅ Backend URL note कर लें
2. ✅ Frontend में backend URL update करें
3. ✅ Admin user create करें production database में
4. ✅ Test करें सभी APIs
5. ✅ Monitoring setup करें

---

**Ready to deploy? Let's do it! 🚀**

Run karo:
```powershell
cd "c:\Users\91799\Desktop\web\PRODUCT\final product\full website\server"
railway login
```
