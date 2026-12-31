# گزارش بیلد اپ‌های کربن | Carbon 1.0.0 — 2026-12-31

معماری: Capacitor 7 (موبایل) + Electron 35 (دسکتاپ)، فرانت داخل اپ،
آدرس API قابل تنظیم از داخل اپ (پیش‌فرض https://carbon.nikancraft33.workers.dev).
نام اپ: «کربن | Carbon» — شناسه: app.carbon.media — مجوز میکروفون در همه پلتفرم‌ها.

## خروجی‌های واقعی ساخته‌شده محلی
| سیستم‌عامل | معماری | حداقل نسخه | فایل | حجم | تست |
|---|---|---|---|---|---|
| Android | arm64-v8a/armeabi-v7a/x86/x86_64 | Android 6 (API 23) | Carbon-1.0.0-android.apk | 8.1MB | aapt: نام/شناسه/مجوز میکروفون تأیید شد |
| Android | همه ABI | Android 6 | Carbon-1.0.0-android.aab | 7.0MB | bundleRelease موفق |
| Windows | x64 | Windows 10 | Carbon-1.0.0-win-x64.zip | 120MB | بیلد موفق؛ اجرا روی ویندوز واقعی تست نشده |
| Windows | ia32 (32-bit) | Windows 10 | Carbon-1.0.0-win-ia32.zip | 112MB | بیلد موفق |
| Windows | arm64 | Windows 10 | Carbon-1.0.0-win-arm64.zip | 120MB | بیلد موفق |
| Windows Legacy | x64 | Windows 7/8 | Carbon-Legacy-Win7-8-1.0.0-x64.zip | 98MB | Electron 22؛ روی ویندوز 7 واقعی تست نشده |
| Windows Legacy | ia32 | Windows 7/8 | Carbon-Legacy-Win7-8-1.0.0-ia32.zip | 92MB | Electron 22 |
| Linux | x64 | Ubuntu 20.04+ | AppImage + deb | 116MB / 91MB | اجرا + اسکرین‌شات + API از داخل اپ تأیید شد |
| Linux | arm64 | — | AppImage + deb | 116MB / 86MB | بیلد موفق |
| Linux | armv7l | — | AppImage + deb | 105MB / 83MB | بیلد موفق |

## در انتظار CI گیت‌هاب (بعد از push)
| سیستم‌عامل | معماری | حداقل نسخه | خروجی |
|---|---|---|---|
| Windows | x64/ia32/arm64 | Windows 10 | ستاپ NSIS (شورتکات دسکتاپ/استارت‌منو) + Portable |
| macOS | Intel x64 / Apple Silicon arm64 / Universal | macOS 11 | DMG + Zip (بدون امضا/نوتارایز) |
| iOS | arm64 | iOS 14 | IPA بدون امضا؛ نصب روی آیفون نیازمند Apple Developer |

ستاپ NSIS محلی روی لینوکس با wine هم در این محیط اجرا نشد (wine در sandbox
اجرا نمی‌شود)؛ در CI ویندوز ساخته می‌شود. فایل‌های ناقص حذف شدند و ارائه نشده‌اند.

## محدودیت‌های واقعی
- macOS/iOS سی‌ودوبیتی روی سیستم‌های مدرن وجود ندارد.
- Linux ia32 در Electron جدید نیست.
- Electron 35: ویندوز 7/8 و macOS زیر 11 پشتیبانی نمی‌شود (برای ویندوز قدیمی نسخه Legacy جدا ساخته شد).
- سرور روی workers.dev است؛ اپ بدون VPN باز می‌شود ولی اتصال API در ایران ممکن است VPN بخواهد.
  آدرس سرور از فوتر اپ («تنظیم سرور») قابل تغییر است.
- محتوای زنده هنگام بیلد: 0 مقاله، 2 گروه ویس (چیزی حذف/برگردانده نشد).

## وضعیت ریپو
NikanDeveloper36/CarbonApp عمومی و خالی است. Push با خطای
403 Resource not accessible by integration رد شد: ریپو هنوز در انتخاب
ریپوهای اپ گیت‌هاب Muse نیست. به محض اضافه‌شدن، کد + README + workflow
push می‌شود و بیلدهای CI خودکار شروع می‌شوند. اسکن سکرت انجام شد؛ سکرتی در کد نیست.
