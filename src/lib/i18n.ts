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
  'brand.tagline': { ar: 'هدوم · أحذية · إلكترونيات', en: 'Clothing, footwear and electronics' },

  'nav.home': { ar: 'الرئيسية', en: 'Home' },
  'nav.shop': { ar: 'المنتجات', en: 'Shop' },
  'nav.track': { ar: 'تتبّع الطلب', en: 'Track order' },
  'nav.admin': { ar: 'لوحة التحكم', en: 'Admin' },
  'nav.cart': { ar: 'السلة', en: 'Cart' },
  'nav.search': { ar: 'بحث', en: 'Search' },
  'nav.searchPlaceholder': { ar: 'دوّر على منتج…', en: 'Search products…' },
  'nav.language': { ar: 'English', en: 'العربية' },
  'payment.payByCard': { ar: 'ادفع بالكارت', en: 'Pay by card' },
  'payment.sandbox': { ar: 'ده حساب تجريبي: الكارت مش بيتحاسب عليه فلوس حقيقية.', en: 'This is a sandbox: no real money is charged.' },
  'payment.payNow': { ar: 'كمّل الدفع', en: 'Continue to payment' },
  'payment.notConfigured': { ar: 'الدفع بالكارت مش متاح على النسخة دي. استخدم الدفع عند الاستلام.', en: 'Card payment is not set up on this copy. Use cash on delivery.' },
  'payment.startFailed': { ar: 'مش قادرين نبدأ عملية الدفع. جرّب تاني أو اختار الدفع عند الاستلام.', en: 'We could not start the payment. Try again, or choose cash on delivery.' },
  'payment.confirmed': { ar: 'اتأكد الدفع.', en: 'Payment confirmed.' },
  'payment.pending': { ar: 'الدفع لسه ما اتأكدش. لو اتخصم منك حاجة كلّمنا.', en: 'The payment is not confirmed yet. If you were charged, contact us.' },

  'review.title': { ar: 'تقييمات العملاء', en: 'Customer reviews' },
  'review.count': { ar: '{{count}} تقييم', en: '{{count}} reviews' },
  'review.none': { ar: 'مفيش تقييمات لسه. لو اشتريت الحاجة دي قولنا رأيك.', en: 'No reviews yet. If you have bought this, say what you think.' },
  'review.write': { ar: 'اكتب تقييم', en: 'Write a review' },
  'review.name': { ar: 'اسمك', en: 'Your name' },
  'review.rating': { ar: 'التقييم من ٥', en: 'Rating out of 5' },
  'review.body': { ar: 'رأيك', en: 'Your review' },
  'review.submit': { ar: 'ابعت التقييم', en: 'Send review' },
  'review.thanks': { ar: 'وصلنا تقييمك، وبينشر بعد المراجعة.', en: 'Thank you. Your review is published after moderation.' },
  'review.pendingNote': { ar: 'التقييمات بتتراجع قبل ما تظهر.', en: 'Reviews are moderated before they appear.' },

  'admin.reviews': { ar: 'التقييمات', en: 'Reviews' },
  'admin.reviewModerated': { ar: 'اتحفظ قرار التقييم', en: 'Review decision saved' },
  'admin.approve': { ar: 'انشر', en: 'Approve' },
  'admin.reject': { ar: 'ارفض', en: 'Reject' },
  'admin.pendingReviews': { ar: 'مستنية المراجعة', en: 'Awaiting moderation' },

  'validation.rating': { ar: 'اختار تقييم من ١ لـ ٥', en: 'Choose a rating from 1 to 5' },
  'validation.reviewShort': { ar: 'اكتب رأيك في سطرين على الأقل', en: 'Write at least a couple of lines' },
  'validation.reviewLong': { ar: 'التقييم طويل زيادة', en: 'That review is too long' },

  'nav.wishlist': { ar: 'المفضلة', en: 'Wish list' },

  'wishlist.title': { ar: 'قائمة المفضلة', en: 'Wish list' },
  'wishlist.intro': { ar: 'اللي حفظته للبس. لسه ما اتحجزش، والمخزون بيتحدّث لوحده.', en: 'What you saved for later. Nothing is reserved, and stock is checked again when you move it.' },
  'wishlist.empty': { ar: 'المفضلة فاضية', en: 'Your wish list is empty' },
  'wishlist.emptyBody': { ar: 'اضغط على النجمة على أي منتج عشان ترجع له بعدين.', en: 'Tap the star on any product to keep it here for later.' },
  'wishlist.moveToCart': { ar: 'انقله للسلة', en: 'Move to cart' },
  'wishlist.remove': { ar: 'شيله من المفضلة', en: 'Remove' },
  'wishlist.added': { ar: 'اتحفظ في المفضلة', en: 'Saved to your wish list' },
  'wishlist.save': { ar: 'احفظ', en: 'Save' },
  'wishlist.saved': { ar: 'محفوظ', en: 'Saved' },

  'flash.wishlistAdded': { ar: 'اتحفظ في المفضلة', en: 'Saved to your wish list' },
  'flash.wishlistRemoved': { ar: 'اتشال من المفضلة', en: 'Removed from your wish list' },
  'flash.movedToCart': { ar: 'اتنقل للسلة', en: 'Moved to your cart' },

  'common.addToCart': { ar: 'أضف للسلة', en: 'Add to cart' },
  'common.outOfStock': { ar: 'خلص من المخزن', en: 'Out of stock' },
  'common.inStock': { ar: 'متوفر', en: 'In stock' },
  'common.stockLeft': { ar: 'فاضل {{count}} بس', en: 'Only {{count}} left' },
  'common.qty': { ar: 'الكمية', en: 'Quantity' },
  'common.price': { ar: 'السعر', en: 'Price' },
  'common.total': { ar: 'الإجمالي', en: 'Total' },
  'common.subtotal': { ar: 'المجموع الفرعي', en: 'Subtotal' },
  'common.shipping': { ar: 'الشحن', en: 'Shipping' },
  'common.free': { ar: 'مجاني', en: 'Free' },
  'common.continueShopping': { ar: 'كمّل تسوق', en: 'Continue shopping' },
  'common.viewAll': { ar: 'شوف الكل', en: 'View all' },
  'common.viewProduct': { ar: 'شوف المنتج', en: 'View product' },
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
  'common.phone': { ar: 'الموبايل', en: 'Phone' },
  'common.city': { ar: 'المدينة / المركز', en: 'City' },
  'common.address': { ar: 'العنوان', en: 'Address' },
  'common.notes': { ar: 'ملاحظات', en: 'Notes' },
  'common.none': { ar: '—', en: '—' },
  'common.page': { ar: 'صفحة', en: 'Page' },
  'common.results': { ar: '{{count}} منتج', en: '{{count}} products' },
  'common.sortBy': { ar: 'ترتيب حسب', en: 'Sort by' },
  'common.sort.newest': { ar: 'الأحدث', en: 'Newest' },
  'common.sort.priceAsc': { ar: 'السعر: من الأقل', en: 'Price: low to high' },
  'common.sort.priceDesc': { ar: 'السعر: من الأعلى', en: 'Price: high to low' },
  'common.sort.popular': { ar: 'الأكثر مبيعًا', en: 'Best selling' },
  'common.empty': { ar: 'مفيش حاجة هنا', en: 'Nothing here yet' },
  'common.all': { ar: 'الكل', en: 'All' },
  'common.search': { ar: 'بحث', en: 'Search' },
  'common.apply': { ar: 'تطبيق', en: 'Apply' },
  'common.previous': { ar: 'السابق', en: 'Previous' },
  'common.next': { ar: 'التالي', en: 'Next' },

  'home.heroTitle': { ar: 'هدوم وشوز وإلكترونيات بأسعار السوق', en: 'Clothing, shoes and electronics at market prices' },
  'home.heroSubtitle': {
    ar: 'قطع مختارة بعدد محدود من كل مقاس، وتوصيل لكل محافظات مصر. تدفع كاش لما الطلب يوصلك.',
    en: 'Picked pieces in limited quantities per size, delivered to every governorate. Pay cash when it arrives.',
  },
  'home.heroCta': { ar: 'اتفرج على المنتجات', en: 'Browse the shop' },
  'home.categories': { ar: 'أقسام Store X', en: 'Shop by category' },
  'home.bestSellers': { ar: 'الأكثر مبيعًا', en: 'Best sellers' },
  'home.newIn': { ar: 'وصل حديثًا', en: 'New in' },
  'home.whyTitle': { ar: 'ليه تشتري من Store X', en: 'Why buy from Store X' },
  'home.whyCodTitle': { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' },
  'home.whyCodBody': {
    ar: 'تستلم الطلب، تتفرج عليه، وبعدين تدفع للطيار. من غير كارت ولا تحويل مقدم.',
    en: 'Inspect the order at your door, then pay the courier. No card, no transfer up front.',
  },
  'home.whyShipTitle': { ar: 'توصيل لكل المحافظات', en: 'Delivery nationwide' },
  'home.whyShipBody': {
    ar: '٢٧ محافظة، والشحن بيظهر بالظبط قبل ما تأكد الطلب.',
    en: 'All 27 governorates, with the exact shipping cost shown before you confirm.',
  },
  'home.whyReturnTitle': { ar: 'استبدال المقاس ١٤ يوم', en: '14-day size exchange' },
  'home.whyReturnBody': {
    ar: 'لو المقاس مش مظبوط، كلّمنا على نفس الرقم خلال ١٤ يوم ونستبدله.',
    en: 'If the size is wrong, call the same number within 14 days and we swap it.',
  },

  'product.description': { ar: 'التفاصيل', en: 'Details' },
  'product.variants': { ar: 'الاختيارات المتاحة', en: 'Available options' },
  'product.sku': { ar: 'كود المنتج', en: 'SKU' },
  'product.added': { ar: 'المنتج اتضاف للسلة', en: 'Added to your cart' },
  'product.notFound': { ar: 'المنتج مش موجود', en: 'Product not found' },
  'product.shipNote': { ar: 'الشحن بيتحسب في صفحة الدفع حسب المحافظة.', en: 'Shipping is calculated at checkout by governorate.' },

  'cart.title': { ar: 'سلة المشتريات', en: 'Your cart' },
  'cart.empty': { ar: 'السلة فاضية', en: 'Your cart is empty' },
  'cart.emptyBody': { ar: 'ابدأ من المنتجات وارجع هنا.', en: 'Start from the shop and come back here.' },
  'cart.remove': { ar: 'شيل', en: 'Remove' },
  'cart.update': { ar: 'حدّث الكمية', en: 'Update quantity' },
  'cart.summary': { ar: 'ملخص الطلب', en: 'Order summary' },
  'cart.checkout': { ar: 'كمّل الطلب', en: 'Checkout' },
  'cart.itemsCount': { ar: '{{count}} منتج', en: '{{count}} items' },

  'checkout.title': { ar: 'إتمام الطلب', en: 'Checkout' },
  'checkout.contact': { ar: 'بيانات التوصيل', en: 'Delivery details' },
  'checkout.fullName': { ar: 'الاسم بالكامل', en: 'Full name' },
  'checkout.phone': { ar: 'رقم الموبايل', en: 'Mobile number' },
  'checkout.phoneHint': { ar: 'الطيار هيكلمك على الرقم ده، اكتبه صح.', en: 'The courier will call this number, so get it right.' },
  'checkout.governorate': { ar: 'المحافظة', en: 'Governorate' },
  'checkout.selectGovernorate': { ar: 'اختار المحافظة', en: 'Choose a governorate' },
  'checkout.city': { ar: 'المدينة أو المركز', en: 'City or district' },
  'checkout.address': { ar: 'العنوان بالتفصيل', en: 'Street address' },
  'checkout.notes': { ar: 'ملاحظات للطيار (اختياري)', en: 'Notes for the courier (optional)' },
  'checkout.notesHint': { ar: 'مثال: الدور الرابع، العمارة اللي جنب الصيدلية.', en: 'e.g. fourth floor, the building next to the pharmacy.' },
  'checkout.payment': { ar: 'طريقة الدفع', en: 'Payment method' },
  'checkout.cod': { ar: 'كاش عند الاستلام', en: 'Cash on delivery' },
  'checkout.codHint': { ar: 'هتدفع {{amount}} للطيار لما يوصلك الطلب.', en: 'You pay {{amount}} to the courier on arrival.' },
  'checkout.instapay': { ar: 'تحويل إنستاباي', en: 'InstaPay transfer' },
  'checkout.instapayHint': { ar: 'حوّل على حساب Store X، وبعدها اكتب رقم عملية التحويل.', en: 'Send the transfer, then paste the reference number here.' },
  'checkout.instapayRef': { ar: 'رقم عملية التحويل', en: 'Transfer reference' },
  'checkout.instapayRefHint': { ar: 'الطلب مش هيتأكد غير لما نشوف التحويل.', en: 'The order is only confirmed once the transfer is checked.' },
  'checkout.placeOrder': { ar: 'أكد الطلب', en: 'Place order' },
  'checkout.summary': { ar: 'الطلب', en: 'Your order' },
  'checkout.shippingNote': { ar: 'الشحن لـ{{governorate}}: {{amount}}', en: 'Shipping to {{governorate}}: {{amount}}' },
  'checkout.freeShippingNote': { ar: 'الشحن مجاني للطلبات فوق {{amount}}', en: 'Free shipping over {{amount}}' },

  'order.confirmed': { ar: 'الطلب اتسجل، شكرًا يا {{name}}', en: 'Order placed, thank you {{name}}' },
  'order.confirmedBody': {
    ar: 'هنكلمك على {{phone}} خلال ساعات العمل عشان نأكد الطلب، وبعدها يطلع للشحن.',
    en: 'We will call {{phone}} during working hours to confirm, then it goes out for delivery.',
  },
  'order.number': { ar: 'رقم الطلب', en: 'Order number' },
  'order.codDue': { ar: 'المطلوب دفعه عند الاستلام', en: 'Cash due on delivery' },
  'order.next': { ar: 'الخطوة اللي بعدها', en: 'What happens next' },
  'order.trackTitle': { ar: 'تتبّع طلبك', en: 'Track your order' },
  'order.trackBody': {
    ar: 'اكتب رقم الطلب ورقم الموبايل اللي طلبت بيه.',
    en: 'Enter your order number and the mobile number you ordered with.',
  },
  'order.trackCta': { ar: 'اعرض الطلب', en: 'Find my order' },
  'order.notFound': { ar: 'مفيش طلب بالبيانات دي', en: 'No order matches those details' },
  'order.items': { ar: 'المنتجات', en: 'Items' },
  'order.details': { ar: 'تفاصيل التوصيل', en: 'Delivery details' },
  'order.placedAt': { ar: 'وقت الطلب', en: 'Placed at' },
  'order.instapayNote': {
    ar: 'طلبك محتاج تأكيد التحويل. لو لسه محوّلتش، حوّل على حساب Store X وكلّمنا برقم العملية.',
    en: 'This order waits on the transfer. If you have not sent it yet, send it and call us with the reference.',
  },
  'order.paymentMethod': { ar: 'طريقة الدفع', en: 'Payment method' },

  'status.pending': { ar: 'قيد المراجعة', en: 'Pending' },
  'status.confirmed': { ar: 'تم التأكيد', en: 'Confirmed' },
  'status.shipped': { ar: 'في الطريق', en: 'Shipped' },
  'status.delivered': { ar: 'تم التسليم', en: 'Delivered' },
  'status.cancelled': { ar: 'ملغي', en: 'Cancelled' },
  'status.returned': { ar: 'مرتجع', en: 'Returned' },

  'payment.unpaid': { ar: 'لم يُدفع', en: 'Unpaid' },
  'payment.paid': { ar: 'مدفوع', en: 'Paid' },
  'payment.refunded': { ar: 'مسترد', en: 'Refunded' },

  'errors.404Title': { ar: 'الصفحة مش موجودة', en: 'Page not found' },
  'errors.404Body': { ar: 'يمكن اللينك قديم أو المنتج اتشال.', en: 'The link may be old, or the product is gone.' },
  'errors.500Title': { ar: 'حصلت مشكلة عندنا', en: 'Something broke on our side' },
  'errors.500Body': { ar: 'جرّب تاني بعد شوية. لو الموضوع اتكرر كلّمنا.', en: 'Try again in a moment. If it keeps happening, call us.' },
  'errors.403Title': { ar: 'مش مسموح', en: 'Not allowed' },
  'errors.403Body': { ar: 'الفورم ده انتهت صلاحيته. حدّث الصفحة وجرّب تاني.', en: 'This form expired. Refresh the page and try again.' },
  'errors.forbidden': { ar: 'مش مسموح', en: 'Not allowed' },
  'errors.forbiddenBody': { ar: 'الحساب ده مش من حقه يعمل التغيير ده.', en: 'This account is not allowed to make that change.' },
  'errors.goHome': { ar: 'الرئيسية', en: 'Go home' },

  'admin.brand': { ar: 'Store X — الإدارة', en: 'Store X admin' },
  'admin.dashboard': { ar: 'نظرة عامة', en: 'Overview' },
  'admin.orders': { ar: 'الطلبات', en: 'Orders' },
  'admin.products': { ar: 'المنتجات', en: 'Products' },
  'admin.logout': { ar: 'خروج', en: 'Sign out' },
  'admin.viewStore': { ar: 'شوف المتجر', en: 'View store' },
  'admin.loginTitle': { ar: 'دخول الإدارة', en: 'Admin sign in' },
  'admin.email': { ar: 'الإيميل', en: 'Email' },
  'admin.password': { ar: 'كلمة السر', en: 'Password' },
  'admin.signIn': { ar: 'دخول', en: 'Sign in' },
  'admin.invalidCredentials': { ar: 'الإيميل أو كلمة السر غلط', en: 'Wrong email or password' },
  'admin.tooManyAttempts': { ar: 'محاولات كتير. استنى ربع ساعة.', en: 'Too many attempts. Wait 15 minutes.' },
  'admin.stats.todayOrders': { ar: 'طلبات النهاردة', en: 'Orders today' },
  'admin.stats.revenue': { ar: 'إيراد المحصّل', en: 'Collected revenue' },
  'admin.stats.pending': { ar: 'مستنية تأكيد', en: 'Awaiting confirmation' },
  'admin.stats.lowStock': { ar: 'مخزون قرب يخلص', en: 'Low stock' },
  'admin.recentOrders': { ar: 'آخر الطلبات', en: 'Recent orders' },
  'admin.lowStockTitle': { ar: 'منتجات محتاجة تزويد', en: 'Needs restocking' },
  'admin.topProducts': { ar: 'الأكثر بيعًا', en: 'Best sellers' },
  'admin.noData': { ar: 'مفيش بيانات لسه', en: 'No data yet' },
  'admin.orderNumber': { ar: 'رقم الطلب', en: 'Order' },
  'admin.filterStatus': { ar: 'فلتر الحالة', en: 'Filter by status' },
  'admin.allStatuses': { ar: 'كل الحالات', en: 'All statuses' },
  'admin.searchPlaceholder': { ar: 'رقم طلب أو موبايل', en: 'Order number or phone' },
  'admin.view': { ar: 'عرض', en: 'View' },
  'admin.customerInfo': { ar: 'بيانات العميل', en: 'Customer' },
  'admin.items': { ar: 'المنتجات', en: 'Items' },
  'admin.timeline': { ar: 'سجل الحالة', en: 'Status history' },
  'admin.changeStatus': { ar: 'تغيير الحالة', en: 'Change status' },
  'admin.statusNote': { ar: 'ملاحظة (اختياري)', en: 'Note (optional)' },
  'admin.updateStatus': { ar: 'حدّث الحالة', en: 'Update status' },
  'admin.noOrders': { ar: 'مفيش طلبات مطابقة', en: 'No matching orders' },
  'admin.newProduct': { ar: 'منتج جديد', en: 'New product' },
  'admin.editProduct': { ar: 'تعديل منتج', en: 'Edit product' },
  'admin.slug': { ar: 'اللينك (slug)', en: 'Slug' },
  'admin.nameAr': { ar: 'الاسم بالعربي', en: 'Name (Arabic)' },
  'admin.nameEn': { ar: 'الاسم بالإنجليزي', en: 'Name (English)' },
  'admin.shortAr': { ar: 'وصف قصير بالعربي', en: 'Short description (Arabic)' },
  'admin.shortEn': { ar: 'وصف قصير بالإنجليزي', en: 'Short description (English)' },
  'admin.descAr': { ar: 'الوصف الكامل بالعربي', en: 'Full description (Arabic)' },
  'admin.descEn': { ar: 'الوصف الكامل بالإنجليزي', en: 'Full description (English)' },
  'admin.category': { ar: 'القسم', en: 'Category' },
  'admin.imagePath': { ar: 'مسار الصورة', en: 'Image path' },
  'admin.featured': { ar: 'يظهر في الأكثر طلبًا', en: 'Show in featured' },
  'admin.active': { ar: 'متاح للبيع', en: 'Active' },
  'admin.variants': { ar: 'الاختيارات والمخزون', en: 'Variants and stock' },
  'admin.addVariant': { ar: 'أضف اختيار', en: 'Add variant' },
  'admin.variantLabelAr': { ar: 'اسم الاختيار بالعربي', en: 'Variant label (Arabic)' },
  'admin.variantLabelEn': { ar: 'اسم الاختيار بالإنجليزي', en: 'Variant label (English)' },
  'admin.priceEgp': { ar: 'السعر (ج.م)', en: 'Price (EGP)' },
  'admin.stock': { ar: 'المخزون', en: 'Stock' },
  'admin.saveProduct': { ar: 'حفظ المنتج', en: 'Save product' },
  'admin.productSaved': { ar: 'المنتج اتحفظ', en: 'Product saved' },
  'admin.stockUpdated': { ar: 'المخزون اتحدّث', en: 'Stock updated' },
  'admin.variantAdded': { ar: 'الاختيار اتضاف', en: 'Variant added' },
  'admin.statusUpdated': { ar: 'حالة الطلب اتحدّثت', en: 'Order status updated' },
  'admin.noVariants': { ar: 'ضيف اختيار واحد على الأقل عشان المنتج يتباع', en: 'Add at least one variant so it can be sold' },
  'admin.activate': { ar: 'إتاحة', en: 'Activate' },
  'admin.inactive': { ar: 'موقوف', en: 'Inactive' },
  'admin.deactivate': { ar: 'إيقاف', en: 'Deactivate' },
  'admin.saveVariant': { ar: 'حفظ', en: 'Save' },
  'admin.priceHint': { ar: 'السعر بالجنيه، مثال: 1299.50', en: 'Price in EGP, e.g. 1299.50' },

  'validation.required': { ar: 'الحقل ده مطلوب', en: 'This field is required' },
  'validation.nameShort': { ar: 'الاسم قصير أوي', en: 'That name is too short' },
  'validation.nameLong': { ar: 'الاسم طويل أوي', en: 'That name is too long' },
  'validation.phone': { ar: 'اكتب رقم موبايل مصري صحيح، مثال: 01012345678', en: 'Enter a valid Egyptian mobile, e.g. 01012345678' },
  'validation.cityShort': { ar: 'اكتب المدينة أو المركز', en: 'Enter the city or district' },
  'validation.addressShort': { ar: 'اكتب العنوان بتفصيل أكتر', en: 'Add more detail to the address' },
  'validation.notesLong': { ar: 'الملاحظات طويلة أوي', en: 'Those notes are too long' },
  'validation.qty': { ar: 'الكمية لازم تكون من ١ لـ {{max}}', en: 'Quantity must be between 1 and {{max}}' },
  'validation.governorate': { ar: 'اختار محافظة من القائمة', en: 'Choose a governorate from the list' },
  'validation.paymentRef': { ar: 'اكتب رقم عملية التحويل', en: 'Enter the transfer reference' },
  'validation.email': { ar: 'إيميل غير صحيح', en: 'Not a valid email' },
  'validation.password': { ar: 'كلمة السر ٨ حروف على الأقل', en: 'Password must be at least 8 characters' },
  'validation.slug': { ar: 'اللينك بحروف إنجليزي صغيرة وأرقام وشرطات بس', en: 'Slug may only use lowercase letters, digits and dashes' },
  'validation.price': { ar: 'اكتب سعر صحيح بالجنيه', en: 'Enter a valid price in EGP' },
  'validation.stock': { ar: 'المخزون رقم صحيح من صفر وأكثر', en: 'Stock must be a whole number, zero or more' },
  'validation.category': { ar: 'اختار قسم', en: 'Choose a category' },
  'validation.sku': { ar: 'الكود لازم يكون حروف وأرقام وشرطات', en: 'SKU may only use letters, digits and dashes' },

  'flash.addedToCart': { ar: 'اتضاف للسلة', en: 'Added to your cart' },
  'flash.removedFromCart': { ar: 'اتشال من السلة', en: 'Removed from your cart' },
  'flash.cartUpdated': { ar: 'السلة اتحدّثت', en: 'Cart updated' },
  'flash.orderPlaced': { ar: 'الطلب اتسجل', en: 'Order placed' },
  'flash.stockIssue': { ar: 'فيه منتجات كميتها اتغيرت، راجع السلة', en: 'Some quantities changed, check your cart' },
  'flash.loginRequired': { ar: 'سجّل دخول الأول', en: 'Sign in first' },

  'ship.freeOver': { ar: 'شحن مجاني فوق {{amount}}', en: 'Free shipping over {{amount}}' },
  'ship.estimated': { ar: 'التوصيل من ٢ لـ ٤ أيام عمل', en: 'Delivery in 2-4 working days' },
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
