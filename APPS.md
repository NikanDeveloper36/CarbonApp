# کربن | Carbon — اپ موبایل و دسکتاپ

فرانت داخل اپ بسته‌بندی شده است (WebView به سایت نیست). آدرس API قابل تنظیم است:
داخل اپ از فوتر «تنظیم سرور» را بزنید؛ پیش‌فرض `https://carbon.nikancraft33.workers.dev` است.
اگر دامنه سرور عوض شود، بدون نصب دوباره اپ می‌توان آدرس جدید را وارد کرد.
توجه: تا وقتی سرور روی workers.dev است، در ایران ممکن است بدون VPN سخت وصل شود؛
خود اپ و رابط کاربری بدون VPN باز می‌شود، ولی گرفتن مقاله/ویس به دسترسی به سرور بستگی دارد.

## معماری
- موبایل: Capacitor 7 (Android + iOS)، فرانت در `dist` با `npm run build:app`
- دسکتاپ: Electron 35 (Windows + macOS + Linux)
- باینری‌ها (آیکون/فونت/عکس) در گیت نیستند؛ `scripts/prepare-assets.py` آن‌ها را در CI تولید می‌کند.

## ماتریس پشتیبانی
| سیستم‌عامل | معماری | حداقل نسخه | وضعیت |
|---|---|---|---|
| Android | arm64-v8a, armeabi-v7a, x86, x86_64 (یک APK) | Android 6 (API 23) | APK دیباگ محلی + CI |
| iOS | arm64 | iOS 14 | CI روی macOS؛ IPA بدون امضا، نصب روی آیفون واقعی نیازمند امضای Apple Developer است |
| Windows | x64, ia32 (32-bit), arm64 | Windows 10 | zip محلی هر سه معماری؛ نصاب NSIS در CI ویندوز |
| Windows قدیمی | x64, ia32 | Windows 7/8 | Electron جدید پشتیبانی نمی‌کند؛ نسخه legacy جداگانه بررسی می‌شود |
| macOS | Intel x64, Apple Silicon arm64, universal | macOS 11 | CI روی macOS، بدون امضا/نوتارایز؛ اولین اجرا راست‌کلیک ← Open |
| Linux | x64 | glibc مدرن (Ubuntu 20.04+) | AppImage + deb محلی |
| Linux | arm64, armv7l | — | CI |
| Linux | ia32 (32-bit) | — | Electron جدید بیلد 32بیتی لینوکس ندارد؛ ممکن نیست |

محدودیت‌های واقعی: macOS و iOS نسخه 32بیتی روی سیستم‌های مدرن وجود ندارند
(اپل از macOS 10.15 و iOS 11 به بعد فقط 64بیتی است). Electron 35 ویندوز 7/8 و
macOS قدیمی‌تر از 11 را پشتیبانی نمی‌کند.

## بیلد محلی
```bash
npm ci
python3 scripts/prepare-assets.py
npm run build:app        # فرانت اپ
npm run app:linux        # AppImage + deb
npm run app:windows      # نصاب ویندوز (روی لینوکس نیازمند wine؛ zip بدون آن هم ساخته می‌شود)
npm run app:mac          # فقط روی macOS
npm run cap:sync         # همگام‌سازی Android/iOS
cd android && ./gradlew assembleDebug
```
