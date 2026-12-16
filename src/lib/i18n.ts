export type Lang = 'ar' | 'en';

type Entry = { ar: string; en: string };

/**
 * Arabic is the default: the shop is for Egyptian buyers. English exists because
 * developers, reviewers and some customers read it, and because a second language
 * is the cheapest proof that the views never hardcode copy.
 *
 * Validation messages are keys in this same dictionary, so a form error is
 * translated like everything else instead of leaking English to an Arabic page.
 */
const dict: Record<string, Entry> = {
  'brand.name': { ar: 'Store X', en: 'Store X' },
  'brand.tagline': { ar: 'ملابس · أحذية · إلكترونيات', en: 'Clothing, footwear and electronics' },

  'nav.home': { ar: 'الرئيسية', en: 'Home' },
  'nav.shop': { ar: 'المنتجات', en: 'Shop' },
  'nav.track': { ar: 'تتبّع الطلب', en: 'Track order' },
  'nav.admin': { ar: 'لوحة التحكم', en: 'Admin' },
  'nav.cart': { ar: 'السلة', en: 'Cart' },
  'nav.search': { ar: 'بحث', en: 'Search' },
  'nav.searchPlaceholder': { ar: 'ابحث عن منتج…', en: 'Search products…' },
  'nav.language': { ar: 'English', en: 'العربية' },
  'payment.payByCard': { ar: 'الدفع بالبطاقة', en: 'Pay by card' },
  'payment.sandbox': { ar: 'هذا حساب تجريبي: لا يتم خصم أموال حقيقية من البطاقة.', en: 'This is a sandbox: no real money is charged.' },
  'payment.payNow': { ar: 'متابعة الدفع', en: 'Continue to payment' },
  'payment.notConfigured': { ar: 'الدفع بالبطاقة غير متاح في هذه النسخة. استخدم الدفع عند الاستلام.', en: 'Card payment is not set up on this copy. Use cash on delivery.' },
  'payment.startFailed': { ar: 'تعذّر بدء عملية الدفع. حاول مرة أخرى أو اختر الدفع عند الاستلام.', en: 'We could not start the payment. Try again, or choose cash on delivery.' },
  'payment.confirmed': { ar: 'تم تأكيد الدفع.', en: 'Payment confirmed.' },
  'payment.pending': { ar: 'لم يتم تأكيد الدفع بعد. إذا تم خصم أي مبلغ منك، يرجى التواصل معنا.', en: 'The payment is not confirmed yet. If you were charged, contact us.' },

  'review.title': { ar: 'تقييمات العملاء', en: 'Customer reviews' },
  'review.count': { ar: '{{count}} تقييم', en: '{{count}} reviews' },
  'review.none': { ar: 'لا توجد تقييمات حتى الآن. إذا اشتريت هذا المنتج، شاركنا رأيك.', en: 'No reviews yet. If you have bought this, say what you think.' },
  'review.write': { ar: 'اكتب تقييمًا', en: 'Write a review' },
  'review.name': { ar: 'الاسم', en: 'Your name' },
  'review.rating': { ar: 'التقييم من ٥', en: 'Rating out of 5' },
  'review.body': { ar: 'رأيك', en: 'Your review' },
  'review.submit': { ar: 'إرسال التقييم', en: 'Send review' },
  'review.thanks': { ar: 'تم استلام تقييمك، وسيُنشر بعد المراجعة.', en: 'Thank you. Your review is published after moderation.' },
  'review.pendingNote': { ar: 'تُراجع التقييمات قبل نشرها.', en: 'Reviews are moderated before they appear.' },

  'admin.reviews': { ar: 'التقييمات', en: 'Reviews' },
  'admin.reviewModerated': { ar: 'تم حفظ قرار التقييم', en: 'Review decision saved' },
  'admin.approve': { ar: 'نشر', en: 'Approve' },
  'admin.reject': { ar: 'رفض', en: 'Reject' },
  'admin.pendingReviews': { ar: 'بانتظار المراجعة', en: 'Awaiting moderation' },

  'validation.rating': { ar: 'اختر تقييمًا من ١ إلى ٥', en: 'Choose a rating from 1 to 5' },
  'validation.reviewShort': { ar: 'اكتب رأيك في سطرين على الأقل', en: 'Write at least a couple of lines' },
  'validation.reviewLong': { ar: 'التقييم طويل جدًا', en: 'That review is too long' },

  'nav.wishlist': { ar: 'المفضلة', en: 'Wish list' },

  'wishlist.title': { ar: 'قائمة المفضلة', en: 'Wish list' },
  'wishlist.intro': { ar: 'ما حفظته لوقت لاحق. لا يتم حجز أي شيء، ويُعاد التحقق من المخزون عند نقله إلى السلة.', en: 'What you saved for later. Nothing is reserved, and stock is checked again when you move it.' },
  'wishlist.empty': { ar: 'قائمة المفضلة فارغة', en: 'Your wish list is empty' },
  'wishlist.emptyBody': { ar: 'اضغط على النجمة في أي منتج للرجوع إليه لاحقًا.', en: 'Tap the star on any product to keep it here for later.' },
  'wishlist.moveToCart': { ar: 'نقله إلى السلة', en: 'Move to cart' },
  'wishlist.remove': { ar: 'إزالة من المفضلة', en: 'Remove' },
  'wishlist.added': { ar: 'تم الحفظ في المفضلة', en: 'Saved to your wish list' },
  'wishlist.save': { ar: 'حفظ', en: 'Save' },
  'wishlist.saved': { ar: 'محفوظ', en: 'Saved' },

  'flash.wishlistAdded': { ar: 'تم الحفظ في المفضلة', en: 'Saved to your wish list' },
  'flash.wishlistRemoved': { ar: 'تمت الإزالة من المفضلة', en: 'Removed from your wish list' },
  'flash.movedToCart': { ar: 'تم النقل إلى السلة', en: 'Moved to your cart' },

  'common.addToCart': { ar: 'أضفه إلى السلة', en: 'Add to cart' },
  'common.outOfStock': { ar: 'غير متوفر', en: 'Out of stock' },
  'common.inStock': { ar: 'متوفر', en: 'In stock' },
  'common.stockLeft': { ar: 'متبقي {{count}} فقط', en: 'Only {{count}} left' },
  'common.qty': { ar: 'الكمية', en: 'Quantity' },
  'common.price': { ar: 'السعر', en: 'Price' },
  'common.total': { ar: 'الإجمالي', en: 'Total' },
  'common.subtotal': { ar: 'المجموع الفرعي', en: 'Subtotal' },
  'common.shipping': { ar: 'الشحن', en: 'Shipping' },
  'common.free': { ar: 'مجاني', en: 'Free' },
  'common.continueShopping': { ar: 'متابعة التسوق', en: 'Continue shopping' },
  'common.viewAll': { ar: 'عرض الكل', en: 'View all' },
  'common.viewProduct': { ar: 'عرض المنتج', en: 'View product' },
  'common.back': { ar: 'رجوع', en: 'Back' },
  'common.save': { ar: 'حفظ', en: 'Save' },
  'common.cancel': { ar: 'إلغاء', en: 'Cancel' },
  'common.delete': { ar: 'حذف', en: 'Delete' },
  'common.edit': { ar: 'تعديل', en: 'Edit' },
  'common.update': { ar: 'تحديث', en: 'Update' },
  'common.actions': { ar: 'إجراءات', en: 'Actions' },
  'common.status': { ar: 'الحالة', en: 'Status' },
  'common.date': { ar: 'التاريخ', en: 'Date' },
  'common.customer': { ar: 'العميل', en: 'Customer' },
  'common.phone': { ar: 'رقم الهاتف', en: 'Phone' },
  'common.city': { ar: 'المدينة / المركز', en: 'City' },
  'common.address': { ar: 'العنوان', en: 'Address' },
  'common.notes': { ar: 'ملاحظات', en: 'Notes' },
  'common.none': { ar: '—', en: '—' },
  'common.page': { ar: 'صفحة', en: 'Page' },
  'common.results': { ar: '{{count}} منتج', en: '{{count}} products' },
  'common.sortBy': { ar: 'ترتيب حسب', en: 'Sort by' },
  'common.sort.newest': { ar: 'الأحدث', en: 'Newest' },
  'common.sort.priceAsc': { ar: 'السعر: من الأقل إلى الأعلى', en: 'Price: low to high' },
  'common.sort.priceDesc': { ar: 'السعر: من الأعلى إلى الأقل', en: 'Price: high to low' },
  'common.sort.popular': { ar: 'الأكثر مبيعًا', en: 'Best selling' },
  'common.empty': { ar: 'لا يوجد شيء هنا', en: 'Nothing here yet' },
  'common.all': { ar: 'الكل', en: 'All' },
  'common.search': { ar: 'بحث', en: 'Search' },
  'common.apply': { ar: 'تطبيق', en: 'Apply' },
  'common.previous': { ar: 'السابق', en: 'Previous' },
  'common.next': { ar: 'التالي', en: 'Next' },

  'home.heroTitle': { ar: 'ملابس وأحذية وإلكترونيات بأسعار السوق', en: 'Clothing, shoes and electronics at market prices' },
  'home.heroSubtitle': {
    ar: 'قطع مختارة بكميات محدودة من كل مقاس، مع التوصيل إلى جميع محافظات مصر. الدفع نقدًا عند استلام الطلب.',
    en: 'Picked pieces in limited quantities per size, delivered to every governorate. Pay cash when it arrives.',
  },
  'home.heroCta': { ar: 'تصفح المنتجات', en: 'Browse the shop' },
  'home.categories': { ar: 'أقسام Store X', en: 'Shop by category' },
  'home.bestSellers': { ar: 'الأكثر مبيعًا', en: 'Best sellers' },
  'home.newIn': { ar: 'وصل حديثًا', en: 'New in' },
  'home.whyTitle': { ar: 'لماذا تشتري من Store X', en: 'Why buy from Store X' },
  'home.whyCodTitle': { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' },
  'home.whyCodBody': {
    ar: 'تستلم الطلب وتتفقده، ثم تدفع للمندوب. بدون بطاقة أو تحويل مسبق.',
    en: 'Inspect the order at your door, then pay the courier. No card, no transfer up front.',
  },
  'home.whyShipTitle': { ar: 'توصيل إلى جميع المحافظات', en: 'Delivery nationwide' },
  'home.whyShipBody': {
    ar: '٢٧ محافظة، وتظهر تكلفة الشحن بدقة قبل تأكيد الطلب.',
    en: 'All 27 governorates, with the exact shipping cost shown before you confirm.',
  },
  'home.whyReturnTitle': { ar: 'استبدال المقاس خلال ١٤ يومًا', en: '14-day size exchange' },
  'home.whyReturnBody': {
    ar: 'إذا لم يكن المقاس مناسبًا، اتصل بنا على الرقم نفسه خلال ١٤ يومًا ونستبدله.',
    en: 'If the size is wrong, call the same number within 14 days and we swap it.',
  },

  'product.description': { ar: 'التفاصيل', en: 'Details' },
  'product.variants': { ar: 'الاختيارات المتاحة', en: 'Available options' },
  'product.sku': { ar: 'رمز المنتج', en: 'SKU' },
  'product.added': { ar: 'تمت إضافة المنتج إلى السلة', en: 'Added to your cart' },
  'product.notFound': { ar: 'المنتج غير موجود', en: 'Product not found' },
  'product.shipNote': { ar: 'يُحسب الشحن في صفحة الدفع حسب المحافظة.', en: 'Shipping is calculated at checkout by governorate.' },

  'cart.title': { ar: 'سلة المشتريات', en: 'Your cart' },
  'cart.empty': { ar: 'سلة المشتريات فارغة', en: 'Your cart is empty' },
  'cart.emptyBody': { ar: 'ابدأ من المنتجات ثم عد إلى هنا.', en: 'Start from the shop and come back here.' },
  'cart.remove': { ar: 'إزالة', en: 'Remove' },
  'cart.update': { ar: 'تحديث الكمية', en: 'Update quantity' },
  'cart.summary': { ar: 'ملخص الطلب', en: 'Order summary' },
  'cart.checkout': { ar: 'إتمام الطلب', en: 'Checkout' },
  'cart.itemsCount': { ar: '{{count}} منتج', en: '{{count}} items' },

  'checkout.title': { ar: 'إتمام الطلب', en: 'Checkout' },
  'checkout.contact': { ar: 'بيانات التوصيل', en: 'Delivery details' },
  'checkout.fullName': { ar: 'الاسم الكامل', en: 'Full name' },
  'checkout.phone': { ar: 'رقم الهاتف المحمول', en: 'Mobile number' },
  'checkout.phoneHint': { ar: 'سيتصل بك المندوب على هذا الرقم، لذا اكتبه بشكل صحيح.', en: 'The courier will call this number, so get it right.' },
  'checkout.governorate': { ar: 'المحافظة', en: 'Governorate' },
  'checkout.selectGovernorate': { ar: 'اختر المحافظة', en: 'Choose a governorate' },
  'checkout.city': { ar: 'المدينة أو المركز', en: 'City or district' },
  'checkout.address': { ar: 'العنوان بالتفصيل', en: 'Street address' },
  'checkout.notes': { ar: 'ملاحظات للمندوب (اختياري)', en: 'Notes for the courier (optional)' },
  'checkout.notesHint': { ar: 'مثال: الدور الرابع، العمارة المجاورة للصيدلية.', en: 'e.g. fourth floor, the building next to the pharmacy.' },
  'checkout.payment': { ar: 'طريقة الدفع', en: 'Payment method' },
  'checkout.cod': { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' },
  'checkout.codHint': { ar: 'تدفع {{amount}} للمندوب عند وصول الطلب.', en: 'You pay {{amount}} to the courier on arrival.' },
  'checkout.instapay': { ar: 'تحويل إنستاباي', en: 'InstaPay transfer' },
  'checkout.instapayHint': { ar: 'حوّل المبلغ إلى حساب Store X، ثم أدخل رقم عملية التحويل.', en: 'Send the transfer, then paste the reference number here.' },
  'checkout.instapayRef': { ar: 'رقم عملية التحويل', en: 'Transfer reference' },
  'checkout.instapayRefHint': { ar: 'لا يتم تأكيد الطلب إلا بعد التحقق من التحويل.', en: 'The order is only confirmed once the transfer is checked.' },
  'checkout.placeOrder': { ar: 'تأكيد الطلب', en: 'Place order' },
  'checkout.summary': { ar: 'الطلب', en: 'Your order' },
  'checkout.shippingNote': { ar: 'الشحن إلى {{governorate}}: {{amount}}', en: 'Shipping to {{governorate}}: {{amount}}' },
  'checkout.freeShippingNote': { ar: 'الشحن مجاني للطلبات فوق {{amount}}', en: 'Free shipping over {{amount}}' },

  'order.confirmed': { ar: 'تم تسجيل الطلب، شكرًا {{name}}', en: 'Order placed, thank you {{name}}' },
  'order.confirmedBody': {
    ar: 'سنتصل بك على {{phone}} خلال ساعات العمل لتأكيد الطلب، ثم يخرج للشحن.',
    en: 'We will call {{phone}} during working hours to confirm, then it goes out for delivery.',
  },
  'order.number': { ar: 'رقم الطلب', en: 'Order number' },
  'order.codDue': { ar: 'المطلوب دفعه عند الاستلام', en: 'Cash due on delivery' },
  'order.next': { ar: 'الخطوة التالية', en: 'What happens next' },
  'order.trackTitle': { ar: 'تتبّع طلبك', en: 'Track your order' },
  'order.trackBody': {
    ar: 'أدخل رقم الطلب ورقم الهاتف الذي طلبت به.',
    en: 'Enter your order number and the mobile number you ordered with.',
  },
  'order.trackCta': { ar: 'عرض الطلب', en: 'Find my order' },
  'order.notFound': { ar: 'لا يوجد طلب بهذه البيانات', en: 'No order matches those details' },
  'order.items': { ar: 'المنتجات', en: 'Items' },
  'order.details': { ar: 'تفاصيل التوصيل', en: 'Delivery details' },
  'order.placedAt': { ar: 'وقت الطلب', en: 'Placed at' },
  'order.instapayNote': {
    ar: 'طلبك بانتظار تأكيد التحويل. إذا لم تكن قد حوّلت بعد، فحوّل إلى حساب Store X واتصل بنا برقم العملية.',
    en: 'This order waits on the transfer. If you have not sent it yet, send it and call us with the reference.',
  },
  'order.paymentMethod': { ar: 'طريقة الدفع', en: 'Payment method' },

  'status.pending': { ar: 'قيد المراجعة', en: 'Pending' },
  'status.confirmed': { ar: 'تم التأكيد', en: 'Confirmed' },
  'status.shipped': { ar: 'تم الشحن', en: 'Shipped' },
  'status.delivered': { ar: 'تم التسليم', en: 'Delivered' },
  'status.cancelled': { ar: 'ملغى', en: 'Cancelled' },
  'status.returned': { ar: 'مرتجع', en: 'Returned' },

  'payment.unpaid': { ar: 'لم يُدفع', en: 'Unpaid' },
  'payment.paid': { ar: 'مدفوع', en: 'Paid' },
  'payment.refunded': { ar: 'مسترد', en: 'Refunded' },

  'errors.404Title': { ar: 'الصفحة غير موجودة', en: 'Page not found' },
  'errors.404Body': { ar: 'قد يكون الرابط قديمًا أو تمت إزالة المنتج.', en: 'The link may be old, or the product is gone.' },
  'errors.500Title': { ar: 'حدث خطأ من جانبنا', en: 'Something broke on our side' },
  'errors.500Body': { ar: 'حاول مرة أخرى بعد قليل. إذا تكرر الأمر، يرجى التواصل معنا.', en: 'Try again in a moment. If it keeps happening, call us.' },
  'errors.403Title': { ar: 'غير مسموح', en: 'Not allowed' },
  'errors.403Body': { ar: 'انتهت صلاحية هذا النموذج. حدّث الصفحة وحاول مرة أخرى.', en: 'This form expired. Refresh the page and try again.' },
  'errors.forbidden': { ar: 'غير مسموح', en: 'Not allowed' },
  'errors.forbiddenBody': { ar: 'هذا الحساب غير مخوّل بإجراء هذا التغيير.', en: 'This account is not allowed to make that change.' },
  'errors.goHome': { ar: 'الرئيسية', en: 'Go home' },

  'admin.brand': { ar: 'Store X — الإدارة', en: 'Store X admin' },
  'admin.dashboard': { ar: 'نظرة عامة', en: 'Overview' },
  'admin.orders': { ar: 'الطلبات', en: 'Orders' },
  'admin.products': { ar: 'المنتجات', en: 'Products' },
  'admin.logout': { ar: 'تسجيل الخروج', en: 'Sign out' },
  'admin.viewStore': { ar: 'عرض المتجر', en: 'View store' },
  'admin.loginTitle': { ar: 'تسجيل دخول الإدارة', en: 'Admin sign in' },
  'admin.email': { ar: 'البريد الإلكتروني', en: 'Email' },
  'admin.password': { ar: 'كلمة المرور', en: 'Password' },
  'admin.signIn': { ar: 'تسجيل الدخول', en: 'Sign in' },
  'admin.invalidCredentials': { ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة', en: 'Wrong email or password' },
  'admin.tooManyAttempts': { ar: 'محاولات كثيرة. انتظر ١٥ دقيقة.', en: 'Too many attempts. Wait 15 minutes.' },
  'admin.stats.todayOrders': { ar: 'طلبات اليوم', en: 'Orders today' },
  'admin.stats.revenue': { ar: 'الإيراد المحصّل', en: 'Collected revenue' },
  'admin.stats.pending': { ar: 'بانتظار التأكيد', en: 'Awaiting confirmation' },
  'admin.stats.lowStock': { ar: 'مخزون منخفض', en: 'Low stock' },
  'admin.recentOrders': { ar: 'آخر الطلبات', en: 'Recent orders' },
  'admin.lowStockTitle': { ar: 'منتجات تحتاج إعادة تعبئة', en: 'Needs restocking' },
  'admin.topProducts': { ar: 'الأكثر بيعًا', en: 'Best sellers' },
  'admin.noData': { ar: 'لا توجد بيانات بعد', en: 'No data yet' },
  'admin.orderNumber': { ar: 'رقم الطلب', en: 'Order' },
  'admin.filterStatus': { ar: 'تصفية حسب الحالة', en: 'Filter by status' },
  'admin.allStatuses': { ar: 'جميع الحالات', en: 'All statuses' },
  'admin.searchPlaceholder': { ar: 'رقم الطلب أو الهاتف', en: 'Order number or phone' },
  'admin.view': { ar: 'عرض', en: 'View' },
  'admin.customerInfo': { ar: 'بيانات العميل', en: 'Customer' },
  'admin.items': { ar: 'المنتجات', en: 'Items' },
  'admin.timeline': { ar: 'سجل الحالة', en: 'Status history' },
  'admin.changeStatus': { ar: 'تغيير الحالة', en: 'Change status' },
  'admin.statusNote': { ar: 'ملاحظة (اختياري)', en: 'Note (optional)' },
  'admin.updateStatus': { ar: 'تحديث الحالة', en: 'Update status' },
  'admin.noOrders': { ar: 'لا توجد طلبات مطابقة', en: 'No matching orders' },
  'admin.newProduct': { ar: 'منتج جديد', en: 'New product' },
  'admin.editProduct': { ar: 'تعديل منتج', en: 'Edit product' },
  'admin.slug': { ar: 'الرابط (slug)', en: 'Slug' },
  'admin.nameAr': { ar: 'الاسم بالعربية', en: 'Name (Arabic)' },
  'admin.nameEn': { ar: 'الاسم بالإنجليزية', en: 'Name (English)' },
  'admin.shortAr': { ar: 'وصف قصير بالعربية', en: 'Short description (Arabic)' },
  'admin.shortEn': { ar: 'وصف قصير بالإنجليزية', en: 'Short description (English)' },
  'admin.descAr': { ar: 'الوصف الكامل بالعربية', en: 'Full description (Arabic)' },
  'admin.descEn': { ar: 'الوصف الكامل بالإنجليزية', en: 'Full description (English)' },
  'admin.category': { ar: 'القسم', en: 'Category' },
  'admin.imagePath': { ar: 'مسار الصورة', en: 'Image path' },
  'admin.featured': { ar: 'إظهار ضمن المنتجات المميزة', en: 'Show in featured' },
  'admin.active': { ar: 'متاح للبيع', en: 'Active' },
  'admin.variants': { ar: 'الاختيارات والمخزون', en: 'Variants and stock' },
  'admin.addVariant': { ar: 'إضافة خيار', en: 'Add variant' },
  'admin.variantLabelAr': { ar: 'اسم الخيار بالعربية', en: 'Variant label (Arabic)' },
  'admin.variantLabelEn': { ar: 'اسم الخيار بالإنجليزية', en: 'Variant label (English)' },
  'admin.priceEgp': { ar: 'السعر (ج.م)', en: 'Price (EGP)' },
  'admin.stock': { ar: 'المخزون', en: 'Stock' },
  'admin.saveProduct': { ar: 'حفظ المنتج', en: 'Save product' },
  'admin.productSaved': { ar: 'تم حفظ المنتج', en: 'Product saved' },
  'admin.stockUpdated': { ar: 'تم تحديث المخزون', en: 'Stock updated' },
  'admin.variantAdded': { ar: 'تمت إضافة الخيار', en: 'Variant added' },
  'admin.statusUpdated': { ar: 'تم تحديث حالة الطلب', en: 'Order status updated' },
  'admin.noVariants': { ar: 'أضف خيارًا واحدًا على الأقل حتى يمكن بيع المنتج', en: 'Add at least one variant so it can be sold' },
  'admin.activate': { ar: 'تفعيل', en: 'Activate' },
  'admin.inactive': { ar: 'موقوف', en: 'Inactive' },
  'admin.deactivate': { ar: 'إيقاف', en: 'Deactivate' },
  'admin.saveVariant': { ar: 'حفظ', en: 'Save' },
  'admin.priceHint': { ar: 'السعر بالجنيه، مثال: 1299.50', en: 'Price in EGP, e.g. 1299.50' },

  'validation.required': { ar: 'هذا الحقل مطلوب', en: 'This field is required' },
  'validation.nameShort': { ar: 'الاسم قصير جدًا', en: 'That name is too short' },
  'validation.nameLong': { ar: 'الاسم طويل جدًا', en: 'That name is too long' },
  'validation.phone': { ar: 'أدخل رقم هاتف محمول مصري صحيح، مثال: 01012345678', en: 'Enter a valid Egyptian mobile, e.g. 01012345678' },
  'validation.cityShort': { ar: 'أدخل المدينة أو المركز', en: 'Enter the city or district' },
  'validation.addressShort': { ar: 'أضف مزيدًا من التفاصيل إلى العنوان', en: 'Add more detail to the address' },
  'validation.notesLong': { ar: 'الملاحظات طويلة جدًا', en: 'Those notes are too long' },
  'validation.qty': { ar: 'يجب أن تكون الكمية بين ١ و{{max}}', en: 'Quantity must be between 1 and {{max}}' },
  'validation.governorate': { ar: 'اختر محافظة من القائمة', en: 'Choose a governorate from the list' },
  'validation.paymentRef': { ar: 'أدخل رقم عملية التحويل', en: 'Enter the transfer reference' },
  'validation.email': { ar: 'بريد إلكتروني غير صحيح', en: 'Not a valid email' },
  'validation.password': { ar: 'كلمة المرور ٨ أحرف على الأقل', en: 'Password must be at least 8 characters' },
  'validation.slug': { ar: 'يُسمح في الرابط بالحروف الإنجليزية الصغيرة والأرقام والشرطات فقط', en: 'Slug may only use lowercase letters, digits and dashes' },
  'validation.price': { ar: 'أدخل سعرًا صحيحًا بالجنيه', en: 'Enter a valid price in EGP' },
  'validation.stock': { ar: 'يجب أن يكون المخزون رقمًا صحيحًا من صفر فأكثر', en: 'Stock must be a whole number, zero or more' },
  'validation.category': { ar: 'اختر قسمًا', en: 'Choose a category' },
  'validation.sku': { ar: 'يجب أن يتكون الرمز من حروف وأرقام وشرطات فقط', en: 'SKU may only use letters, digits and dashes' },

  'flash.addedToCart': { ar: 'تمت الإضافة إلى السلة', en: 'Added to your cart' },
  'flash.removedFromCart': { ar: 'تمت الإزالة من السلة', en: 'Removed from your cart' },
  'flash.cartUpdated': { ar: 'تم تحديث السلة', en: 'Cart updated' },
  'flash.orderPlaced': { ar: 'تم تسجيل الطلب', en: 'Order placed' },
  'flash.stockIssue': { ar: 'تغيرت كميات بعض المنتجات، يرجى مراجعة السلة', en: 'Some quantities changed, check your cart' },
  'flash.loginRequired': { ar: 'يرجى تسجيل الدخول أولًا', en: 'Sign in first' },

  'ship.freeOver': { ar: 'شحن مجاني فوق {{amount}}', en: 'Free shipping over {{amount}}' },
  'ship.estimated': { ar: 'التوصيل خلال ٢ إلى ٤ أيام عمل', en: 'Delivery in 2-4 working days' },
};

export const LANGS: Lang[] = ['ar', 'en'];

export function isLang(value: unknown): value is Lang {
  return value === 'ar' || value === 'en';
}

export function dirOf(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export type Translator = (key: string, vars?: Record<string, string | number>) => string;

export function createTranslator(lang: Lang): Translator {
  return (key, vars) => {
    const entry = dict[key];
    // A missing key returns the key itself: it is obvious in a screenshot and in
    // the test suite, instead of silently rendering an empty string.
    const raw = entry ? entry[lang] : key;
    if (!vars) return raw;
    return raw.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
      vars[name] === undefined ? `{{${name}}}` : String(vars[name]),
    );
  };
}

export const TRANSLATION_KEYS = Object.keys(dict);
