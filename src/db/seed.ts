import { pool, withTransaction, type Tx } from './pool.js';

type Runner = Tx | typeof pool;
import { env } from '../config/env.js';
import { hashPassword } from '../services/auth.service.js';
import { logger } from '../lib/logger.js';

interface SeedVariant {
  sku: string;
  labelAr: string;
  labelEn: string;
  pricePiastres: number;
  stockQty: number;
}

interface SeedProduct {
  slug: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  category: string;
  image: string;
  featured?: boolean;
  variants: SeedVariant[];
}

const CATEGORIES: Array<{ slug: string; nameAr: string; nameEn: string; sortOrder: number }> = [
  { slug: 'clothing', nameAr: 'ملابس', nameEn: 'Clothing', sortOrder: 1 },
  { slug: 'footwear', nameAr: 'أحذية', nameEn: 'Footwear', sortOrder: 2 },
  { slug: 'electronics', nameAr: 'إلكترونيات', nameEn: 'Electronics', sortOrder: 3 },
];

const PRODUCTS: SeedProduct[] = [
  {
    slug: 'mens-cotton-tee',
    nameAr: 'تيشيرت قطن رجالي',
    nameEn: "Men's cotton t-shirt",
    shortAr: 'قطن ١٠٠٪، قصة عادية، ٥ مقاسات',
    shortEn: '100% cotton, regular fit, five sizes',
    descriptionAr:
      'تيشيرت قطن ١٠٠٪ بوزن قماش ١٨٠ جرام، غير شفاف ولا يتلبّد بعد الغسيل. القصة عادية غير ضيقة، والرقبة المضلعة لا تتمدد. المقاسات من S إلى XXL، وإذا كنت بين مقاسين فاختر الأكبر.',
    descriptionEn:
      '180gsm 100% cotton, opaque and holds its shape in the wash. Regular fit, ribbed neck that does not stretch out. Sizes S to XXL; between two sizes, take the larger.',
    category: 'clothing',
    image: '/img/products/mens-cotton-tee.jpg',
    featured: true,
    variants: [
      { sku: 'SX-TSH-S', labelAr: 'S', labelEn: 'S', pricePiastres: 32000, stockQty: 18 },
      { sku: 'SX-TSH-M', labelAr: 'M', labelEn: 'M', pricePiastres: 32000, stockQty: 24 },
      { sku: 'SX-TSH-L', labelAr: 'L', labelEn: 'L', pricePiastres: 32000, stockQty: 20 },
      { sku: 'SX-TSH-XL', labelAr: 'XL', labelEn: 'XL', pricePiastres: 32000, stockQty: 14 },
      { sku: 'SX-TSH-XXL', labelAr: 'XXL', labelEn: 'XXL', pricePiastres: 32000, stockQty: 8 },
    ],
  },
  {
    slug: 'heavyweight-hoodie',
    nameAr: 'هودي قطن ثقيل',
    nameEn: 'Heavyweight cotton hoodie',
    shortAr: 'قطن ٤٠٠ جرام، ٤ مقاسات',
    shortEn: '400 gsm cotton, four sizes',
    descriptionAr:
      'هودي قطن ٤٠٠ جرام، ثقيل ويحافظ على قوامه دون أن يضيق. الكابوشة بطبقتين والجيوب الأمامية عادية. الغسيل على ٣٠ درجة والعصر على دورة هادئة حتى تبقى البطانة الموبّرة كما هي.',
    descriptionEn:
      'A 400gsm cotton hoodie that holds its shape without feeling tight. Two-layer hood, plain front pockets. Wash at 30 degrees and spin gently so the brushed inside keeps its loft.',
    category: 'clothing',
    image: '/img/products/heavyweight-hoodie.jpg',
    featured: true,
    variants: [
      { sku: 'SX-HOD-M', labelAr: 'M', labelEn: 'M', pricePiastres: 85000, stockQty: 9 },
      { sku: 'SX-HOD-L', labelAr: 'L', labelEn: 'L', pricePiastres: 85000, stockQty: 14 },
      { sku: 'SX-HOD-XL', labelAr: 'XL', labelEn: 'XL', pricePiastres: 85000, stockQty: 11 },
      { sku: 'SX-HOD-XXL', labelAr: 'XXL', labelEn: 'XXL', pricePiastres: 89000, stockQty: 5 },
    ],
  },
  {
    slug: 'denim-jacket',
    nameAr: 'جاكيت جينز',
    nameEn: 'Denim jacket',
    shortAr: 'دنيم ١٢ أونصة، قصة واسعة قليلًا',
    shortEn: '12oz denim, slightly relaxed cut',
    descriptionAr:
      'جاكيت دنيم ١٢ أونصة بلون أزرق غامق، بقصة واسعة قليلًا تتسع لهودي تحته. أزرار معدنية وأربعة جيوب، والياقة تحافظ على قوامها. يلين الدنيم مع الاستخدام، وهذا طبيعي فيه.',
    descriptionEn:
      'A 12oz dark indigo denim jacket with a slightly relaxed cut that fits a hoodie underneath. Metal buttons, four pockets, a collar that holds its shape. The denim softens with wear, which is what it is supposed to do.',
    category: 'clothing',
    image: '/img/products/denim-jacket.jpg',
    variants: [
      { sku: 'SX-JKT-S', labelAr: 'S', labelEn: 'S', pricePiastres: 125000, stockQty: 6 },
      { sku: 'SX-JKT-M', labelAr: 'M', labelEn: 'M', pricePiastres: 125000, stockQty: 9 },
      { sku: 'SX-JKT-L', labelAr: 'L', labelEn: 'L', pricePiastres: 125000, stockQty: 7 },
      { sku: 'SX-JKT-XL', labelAr: 'XL', labelEn: 'XL', pricePiastres: 129000, stockQty: 4 },
    ],
  },
  {
    slug: 'chino-trousers',
    nameAr: 'بنطلون شينو',
    nameEn: 'Chino trousers',
    shortAr: 'قطن تويل، مقاسات من ٣٠ إلى ٣٨',
    shortEn: 'Cotton twill, sizes 30 to 38',
    descriptionAr:
      'بنطلون شينو من قطن تويل، بقصة مستقيمة غير ضيقة على الساق. المقاسات من ٣٠ إلى ٣٨ بوصة، وطول الساق ١٠٤ سنتيمترات في جميع المقاسات. يُكوى عاديًا على حرارة متوسطة.',
    descriptionEn:
      'Cotton twill chinos with a straight leg that does not cling. Waist 30 to 38 inches, inside leg 104cm across all sizes. Presses normally on a medium iron.',
    category: 'clothing',
    image: '/img/products/chino-trousers.jpg',
    variants: [
      { sku: 'SX-CHN-30', labelAr: '٣٠', labelEn: '30', pricePiastres: 69000, stockQty: 7 },
      { sku: 'SX-CHN-32', labelAr: '٣٢', labelEn: '32', pricePiastres: 69000, stockQty: 12 },
      { sku: 'SX-CHN-34', labelAr: '٣٤', labelEn: '34', pricePiastres: 69000, stockQty: 10 },
      { sku: 'SX-CHN-36', labelAr: '٣٦', labelEn: '36', pricePiastres: 69000, stockQty: 6 },
      { sku: 'SX-CHN-38', labelAr: '٣٨', labelEn: '38', pricePiastres: 69000, stockQty: 4 },
    ],
  },
  {
    slug: 'leather-casual-shoes',
    nameAr: 'حذاء جلد كاجوال',
    nameEn: 'Leather casual shoes',
    shortAr: 'جلد طبيعي، مقاسات من ٤١ إلى ٤٥',
    shortEn: 'Full-grain leather, sizes 41 to 45',
    descriptionAr:
      'حذاء من الجلد الطبيعي بلون بني، بنعل مطاطي مخيط على الوجه لا ملصق. يُلبس مع بنطلون قماش أو جينز، ومقاسه مطابق فاختر مقاسك المعتاد. يغمق الجلد قليلًا مع الاستخدام، وهذا مظهره الطبيعي.',
    descriptionEn:
      'A brown full-grain leather shoe on a stitched rubber sole rather than a glued one. Wears with trousers or jeans. Fit is true to size, so take your usual. The leather darkens a little with wear, as it should.',
    category: 'footwear',
    image: '/img/products/leather-casual-shoes.jpg',
    variants: [
      { sku: 'SX-LTH-41', labelAr: '٤١', labelEn: '41', pricePiastres: 165000, stockQty: 3 },
      { sku: 'SX-LTH-42', labelAr: '٤٢', labelEn: '42', pricePiastres: 165000, stockQty: 6 },
      { sku: 'SX-LTH-43', labelAr: '٤٣', labelEn: '43', pricePiastres: 165000, stockQty: 7 },
      { sku: 'SX-LTH-44', labelAr: '٤٤', labelEn: '44', pricePiastres: 165000, stockQty: 5 },
      { sku: 'SX-LTH-45', labelAr: '٤٥', labelEn: '45', pricePiastres: 165000, stockQty: 3 },
    ],
  },
  {
    slug: 'leather-loafers',
    nameAr: 'لوفر جلد',
    nameEn: 'Leather loafers',
    shortAr: 'جلد بني، بدون رباط',
    shortEn: 'Brown leather, slip-on',
    descriptionAr:
      'لوفر من الجلد البني بدون رباط، سهل الارتداء ويناسب البنطلون الرسمي أو الكاجوال. الوجه مرن من أول استخدام ولا يحتاج فترة تليين طويلة. المقاسات من ٤٠ إلى ٤٥.',
    descriptionEn:
      'A brown leather slip-on loafer that goes on fast and works with a suit trouser or jeans. The upper is soft from the first wear, so it does not need a long break-in. Sizes 40 to 45.',
    category: 'footwear',
    image: '/img/products/leather-loafers.jpg',
    featured: true,
    variants: [
      { sku: 'SX-LOF-40', labelAr: '٤٠', labelEn: '40', pricePiastres: 129000, stockQty: 4 },
      { sku: 'SX-LOF-41', labelAr: '٤١', labelEn: '41', pricePiastres: 129000, stockQty: 7 },
      { sku: 'SX-LOF-42', labelAr: '٤٢', labelEn: '42', pricePiastres: 129000, stockQty: 9 },
      { sku: 'SX-LOF-43', labelAr: '٤٣', labelEn: '43', pricePiastres: 129000, stockQty: 6 },
      { sku: 'SX-LOF-44', labelAr: '٤٤', labelEn: '44', pricePiastres: 129000, stockQty: 4 },
      { sku: 'SX-LOF-45', labelAr: '٤٥', labelEn: '45', pricePiastres: 129000, stockQty: 2 },
    ],
  },
  {
    slug: 'leather-derby',
    nameAr: 'حذاء دربي جلد',
    nameEn: 'Leather derby',
    shortAr: 'جلد طبيعي، نعل جلد ومطاط',
    shortEn: 'Full-grain leather, leather and rubber sole',
    descriptionAr:
      'دربي من الجلد الطبيعي بلون بني محروق، الرباط مفتوح من الجانبين فيتيح مساحة أوسع عند مشط القدم العريض. النعل جلد بمقدمة مطاطية. مناسب للعمل والمناسبات، ومقاسه مطابق.',
    descriptionEn:
      'A burnished brown full-grain derby with open lacing, which gives a little room across a wider foot. Leather sole with a rubber toe piece. Office and occasion wear; true to size.',
    category: 'footwear',
    image: '/img/products/leather-derby.jpg',
    variants: [
      { sku: 'SX-DRB-40', labelAr: '٤٠', labelEn: '40', pricePiastres: 149000, stockQty: 3 },
      { sku: 'SX-DRB-41', labelAr: '٤١', labelEn: '41', pricePiastres: 149000, stockQty: 5 },
      { sku: 'SX-DRB-42', labelAr: '٤٢', labelEn: '42', pricePiastres: 149000, stockQty: 6 },
      { sku: 'SX-DRB-43', labelAr: '٤٣', labelEn: '43', pricePiastres: 149000, stockQty: 5 },
      { sku: 'SX-DRB-44', labelAr: '٤٤', labelEn: '44', pricePiastres: 149000, stockQty: 3 },
      { sku: 'SX-DRB-45', labelAr: '٤٥', labelEn: '45', pricePiastres: 149000, stockQty: 2 },
    ],
  },
  {
    slug: 'leather-ankle-boots',
    nameAr: 'حذاء جلد قصير',
    nameEn: 'Leather ankle boots',
    shortAr: 'جلد بني، كعب منخفض',
    shortEn: 'Brown leather, low heel',
    descriptionAr:
      'حذاء جلد قصير بلون بني، يغطي الكعب ويصل إلى ما فوق الكاحل قليلًا. الكعب منخفض والنعل مطاطي بنقشة تمسك في الأرض المبللة. المقاسات من ٤٠ إلى ٤٥، والساق واسعة قليلًا فتتسع لشراب ثقيل.',
    descriptionEn:
      'A brown leather ankle boot that covers the heel and sits just above the ankle. Low heel, rubber sole with a tread that holds on wet ground. Sizes 40 to 45; the leg is a little roomy so it takes a thicker sock.',
    category: 'footwear',
    image: '/img/products/leather-ankle-boots.jpg',
    variants: [
      { sku: 'SX-BTS-40', labelAr: '٤٠', labelEn: '40', pricePiastres: 175000, stockQty: 3 },
      { sku: 'SX-BTS-41', labelAr: '٤١', labelEn: '41', pricePiastres: 175000, stockQty: 4 },
      { sku: 'SX-BTS-42', labelAr: '٤٢', labelEn: '42', pricePiastres: 175000, stockQty: 6 },
      { sku: 'SX-BTS-43', labelAr: '٤٣', labelEn: '43', pricePiastres: 175000, stockQty: 5 },
      { sku: 'SX-BTS-44', labelAr: '٤٤', labelEn: '44', pricePiastres: 175000, stockQty: 3 },
      { sku: 'SX-BTS-45', labelAr: '٤٥', labelEn: '45', pricePiastres: 175000, stockQty: 2 },
    ],
  },
  {
    slug: 'leather-sandals',
    nameAr: 'صندل جلد',
    nameEn: 'Leather sandals',
    shortAr: 'جلد طبيعي، مقاسات من ٤٠ إلى ٤٤',
    shortEn: 'Full-grain leather, sizes 40 to 44',
    descriptionAr:
      'صندل من الجلد الطبيعي بحزامين، أحدهما على مشط القدم والآخر خلف الكعب. النعل مطاطي وخفيف، ويُغلق بمشبك معدني. يُلبس في المنزل والخروج القريب، والمقاس مطابق.',
    descriptionEn:
      'A two-strap leather sandal, one across the foot and one behind the heel, on a light rubber sole with a metal buckle. For the house and short trips out. True to size.',
    category: 'footwear',
    image: '/img/products/leather-sandals.jpg',
    variants: [
      { sku: 'SX-SND-40', labelAr: '٤٠', labelEn: '40', pricePiastres: 38500, stockQty: 6 },
      { sku: 'SX-SND-41', labelAr: '٤١', labelEn: '41', pricePiastres: 38500, stockQty: 9 },
      { sku: 'SX-SND-42', labelAr: '٤٢', labelEn: '42', pricePiastres: 38500, stockQty: 8 },
      { sku: 'SX-SND-43', labelAr: '٤٣', labelEn: '43', pricePiastres: 38500, stockQty: 6 },
      { sku: 'SX-SND-44', labelAr: '٤٤', labelEn: '44', pricePiastres: 38500, stockQty: 3 },
    ],
  },
  {
    slug: 'over-ear-headphones',
    nameAr: 'سماعة رأس بلوتوث',
    nameEn: 'Over-ear headphones',
    shortAr: 'لاسلكية، وسادات قماش، لون كريمي',
    shortEn: 'Wireless, fabric pads, cream',
    descriptionAr:
      'سماعة رأس لاسلكية بوسادات قماشية وإطار معدني رفيع. تدوم البطارية نحو ٣٠ ساعة في الشحنة الواحدة، والشحن عبر USB-C. بها مدخل سلكي ٣.٥ مللي عند نفاد البطارية، وتُطوى وتدخل في حقيبة اليد.',
    descriptionEn:
      'A wireless over-ear headphone with fabric pads and a slim metal frame. Battery runs about 30 hours per charge and charges over USB-C. There is a 3.5mm input for when the battery is flat, and the cups fold flat into a bag.',
    category: 'electronics',
    image: '/img/products/over-ear-headphones.jpg',
    featured: true,
    variants: [
      { sku: 'SX-HPH-CR', labelAr: 'كريمي', labelEn: 'Cream', pricePiastres: 215000, stockQty: 9 },
    ],
  },
  {
    slug: 'smartphone-66',
    nameAr: 'هاتف بشاشة ٦.٦ بوصة',
    nameEn: '6.6-inch smartphone',
    shortAr: '١٢٨ أو ٢٥٦ جيجابايت، شاشة ٦.٦ بوصة',
    shortEn: '128 or 256GB, 6.6-inch screen',
    descriptionAr:
      'هاتف بشاشة ٦.٦ بوصة وكاميرا خلفية مزدوجة. النسختان ١٢٨ و٢٥٦ جيجابايت، والذاكرة العشوائية ٨ جيجابايت في كلتيهما. الشاحن غير مرفق بالعلبة، ويُباع منفصلًا. البصمة على الجانب وتفتح بسرعة.',
    descriptionEn:
      'A 6.6-inch phone with a dual rear camera. 128GB and 256GB versions, both with 8GB of memory. No charger in the box; sold separately. Side fingerprint reader that unlocks quickly.',
    category: 'electronics',
    image: '/img/products/smartphone-66.jpg',
    variants: [
      { sku: 'SX-PHN-128', labelAr: '١٢٨ جيجابايت', labelEn: '128GB', pricePiastres: 899900, stockQty: 7 },
      { sku: 'SX-PHN-256', labelAr: '٢٥٦ جيجابايت', labelEn: '256GB', pricePiastres: 999900, stockQty: 5 },
    ],
  },
  {
    slug: 'wireless-earbuds',
    nameAr: 'سماعات لاسلكية',
    nameEn: 'Wireless earbuds',
    shortAr: 'أبيض، علبة شحن، مقاومة للعرق',
    shortEn: 'White, charging case, sweat resistant',
    descriptionAr:
      'سماعات لاسلكية بيضاء بعلبة شحن توفر ٢٤ ساعة إجمالًا. تتصل تلقائيًا بمجرد فتح العلبة، وبها ميكروفون للمكالمات. مقاومة للعرق والرشاش، لكنها ليست مقاومة للغمر في الماء.',
    descriptionEn:
      'White wireless earbuds with a charging case good for 24 hours in total. They pair as soon as the case opens, and there is a microphone for calls. Resistant to sweat and spray, but not to being submerged.',
    category: 'electronics',
    image: '/img/products/wireless-earbuds.jpg',
    featured: true,
    variants: [
      { sku: 'SX-TWS-WH', labelAr: 'أبيض', labelEn: 'White', pricePiastres: 119900, stockQty: 24 },
    ],
  },
  {
    slug: 'portable-speaker',
    nameAr: 'سبيكر بلوتوث',
    nameEn: 'Portable speaker',
    shortAr: 'بلوتوث، ١٢ ساعة، حزام حمل',
    shortEn: 'Bluetooth, 12 hours, carry strap',
    descriptionAr:
      'سبيكر بلوتوث صغير بحزام حمل، يعمل نحو ١٢ ساعة في الشحنة الواحدة. يخرج الصوت من جانب واحد، وهو كافٍ لغرفة أو جلسة خارجية. الشحن USB-C، وفيه مدخل AUX للأجهزة غير المدعومة بالبلوتوث.',
    descriptionEn:
      'A small Bluetooth speaker with a carry strap that runs about 12 hours per charge. Sound comes out of one side, which is enough for a room or a session outdoors. Charges over USB-C, with an AUX input for devices without Bluetooth.',
    category: 'electronics',
    image: '/img/products/portable-speaker.jpg',
    variants: [
      { sku: 'SX-SPK-BK', labelAr: 'أسود', labelEn: 'Black', pricePiastres: 145000, stockQty: 11 },
    ],
  },
];

/**
 * 27 governorates in four shipping bands. The rates are sample values for a demo
 * store, kept in one place so a real shop can change them without touching code.
 */
export const GOVERNORATES: Array<{ slug: string; nameAr: string; nameEn: string; band: 1 | 2 | 3 | 4 }> = [
  { slug: 'cairo', nameAr: 'القاهرة', nameEn: 'Cairo', band: 1 },
  { slug: 'giza', nameAr: 'الجيزة', nameEn: 'Giza', band: 1 },
  { slug: 'qalyubia', nameAr: 'القليوبية', nameEn: 'Qalyubia', band: 1 },
  { slug: 'alexandria', nameAr: 'الإسكندرية', nameEn: 'Alexandria', band: 1 },
  { slug: 'dakahlia', nameAr: 'الدقهلية', nameEn: 'Dakahlia', band: 2 },
  { slug: 'sharqia', nameAr: 'الشرقية', nameEn: 'Sharqia', band: 2 },
  { slug: 'gharbia', nameAr: 'الغربية', nameEn: 'Gharbia', band: 2 },
  { slug: 'monufia', nameAr: 'المنوفية', nameEn: 'Monufia', band: 2 },
  { slug: 'beheira', nameAr: 'البحيرة', nameEn: 'Beheira', band: 2 },
  { slug: 'kafr-el-sheikh', nameAr: 'كفر الشيخ', nameEn: 'Kafr El Sheikh', band: 2 },
  { slug: 'damietta', nameAr: 'دمياط', nameEn: 'Damietta', band: 2 },
  { slug: 'port-said', nameAr: 'بورسعيد', nameEn: 'Port Said', band: 2 },
  { slug: 'ismailia', nameAr: 'الإسماعيلية', nameEn: 'Ismailia', band: 2 },
  { slug: 'suez', nameAr: 'السويس', nameEn: 'Suez', band: 2 },
  { slug: 'beni-suef', nameAr: 'بني سويف', nameEn: 'Beni Suef', band: 3 },
  { slug: 'fayoum', nameAr: 'الفيوم', nameEn: 'Fayoum', band: 3 },
  { slug: 'minya', nameAr: 'المنيا', nameEn: 'Minya', band: 3 },
  { slug: 'asyut', nameAr: 'أسيوط', nameEn: 'Asyut', band: 3 },
  { slug: 'sohag', nameAr: 'سوهاج', nameEn: 'Sohag', band: 3 },
  { slug: 'qena', nameAr: 'قنا', nameEn: 'Qena', band: 3 },
  { slug: 'luxor', nameAr: 'الأقصر', nameEn: 'Luxor', band: 3 },
  { slug: 'aswan', nameAr: 'أسوان', nameEn: 'Aswan', band: 3 },
  { slug: 'red-sea', nameAr: 'البحر الأحمر', nameEn: 'Red Sea', band: 4 },
  { slug: 'new-valley', nameAr: 'الوادي الجديد', nameEn: 'New Valley', band: 4 },
  { slug: 'matrouh', nameAr: 'مطروح', nameEn: 'Matrouh', band: 4 },
  { slug: 'north-sinai', nameAr: 'شمال سيناء', nameEn: 'North Sinai', band: 4 },
  { slug: 'south-sinai', nameAr: 'جنوب سيناء', nameEn: 'South Sinai', band: 4 },
];

export const BAND_SHIPPING: Record<1 | 2 | 3 | 4, number> = { 1: 4500, 2: 5500, 3: 7000, 4: 9000 };

async function insertCatalog(tx: Tx): Promise<void> {
  const categoryIds = new Map<string, number>();
  for (const category of CATEGORIES) {
    const { rows } = await tx.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en, sort_order) VALUES ($1,$2,$3,$4) RETURNING id`,
      [category.slug, category.nameAr, category.nameEn, category.sortOrder],
    );
    categoryIds.set(category.slug, rows[0]!.id);
  }

  for (const product of PRODUCTS) {
    const { rows } = await tx.query<{ id: number }>(
      `INSERT INTO products
         (category_id, slug, name_ar, name_en, short_ar, short_en, description_ar, description_en,
          image_path, is_active, is_featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10)
       RETURNING id`,
      [
        categoryIds.get(product.category)!,
        product.slug,
        product.nameAr,
        product.nameEn,
        product.shortAr,
        product.shortEn,
        product.descriptionAr,
        product.descriptionEn,
        product.image,
        product.featured ?? false,
      ],
    );
    const productId = rows[0]!.id;

    let order = 0;
    for (const variant of product.variants) {
      order += 1;
      await tx.query(
        `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [productId, variant.sku, variant.labelAr, variant.labelEn, variant.pricePiastres, variant.stockQty, order],
      );
    }
  }

  let sortOrder = 0;
  for (const governorate of GOVERNORATES) {
    sortOrder += 1;
    await tx.query(
      `INSERT INTO governorates (slug, name_ar, name_en, shipping_piastres, cod_available, sort_order)
       VALUES ($1,$2,$3,$4,TRUE,$5)`,
      [governorate.slug, governorate.nameAr, governorate.nameEn, BAND_SHIPPING[governorate.band], sortOrder],
    );
  }
}

interface SeedOrder {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  city: string;
  addressLine: string;
  paymentMethod: 'cod' | 'instapay';
  paymentReference?: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered';
  paymentStatus: 'unpaid' | 'paid';
  daysAgo: number;
  items: Array<{ sku: string; qty: number }>;
  events: Array<{ to: string; actor: string; note: string; hoursAfter: number }>;
}

const SAMPLE_ORDERS: SeedOrder[] = [
  {
    orderNumber: 'SX-261212-8FKQ',
    customerName: 'أحمد سمير',
    customerPhone: '01012345678',
    governorate: 'cairo',
    city: 'مدينة نصر',
    addressLine: '١٢ شارع عباس العقاد، الدور الثالث، شقة ٧',
    paymentMethod: 'cod',
    status: 'delivered',
    paymentStatus: 'paid',
    daysAgo: 4,
    items: [
      { sku: 'SX-LTH-42', qty: 1 },
      { sku: 'SX-TSH-M', qty: 1 },
    ],
    events: [
      { to: 'pending', actor: 'customer', note: 'Order placed, cash on delivery', hoursAfter: 0 },
      { to: 'confirmed', actor: 'admin@store-x.test', note: 'تم التأكيد عبر الهاتف', hoursAfter: 2 },
      { to: 'shipped', actor: 'admin@store-x.test', note: 'تم التسليم عن طريق مندوب المنصورة', hoursAfter: 20 },
      { to: 'delivered', actor: 'admin@store-x.test', note: 'تم تحصيل المبلغ نقدًا', hoursAfter: 44 },
    ],
  },
  {
    orderNumber: 'SX-261215-K7PM',
    customerName: 'منى إبراهيم',
    customerPhone: '01198765432',
    governorate: 'dakahlia',
    city: 'المنصورة',
    addressLine: 'شارع الجيش، عمارة ٤، الدور الثاني',
    paymentMethod: 'cod',
    status: 'pending',
    paymentStatus: 'unpaid',
    daysAgo: 0,
    items: [
      { sku: 'SX-TWS-WH', qty: 1 },
      { sku: 'SX-SPK-BK', qty: 1 },
    ],
    events: [{ to: 'pending', actor: 'customer', note: 'Order placed, cash on delivery', hoursAfter: 0 }],
  },
  {
    orderNumber: 'SX-261214-R2WD',
    customerName: 'كريم فؤاد',
    customerPhone: '01234567890',
    governorate: 'giza',
    city: 'الدقي',
    addressLine: 'شارع التحرير، برج النيل، الدور الخامس',
    paymentMethod: 'instapay',
    paymentReference: 'INS-77120934',
    status: 'confirmed',
    paymentStatus: 'paid',
    daysAgo: 2,
    items: [
      { sku: 'SX-PHN-128', qty: 1 },
    ],
    events: [
      { to: 'pending', actor: 'customer', note: 'Order placed, waiting on transfer check', hoursAfter: 0 },
      { to: 'confirmed', actor: 'admin@store-x.test', note: 'تم تأكيد التحويل', hoursAfter: 3 },
    ],
  },
];

async function insertSampleOrders(tx: Tx): Promise<void> {
  for (const order of SAMPLE_ORDERS) {
    const governorate = await tx.query<{ id: number; shipping_piastres: number }>(
      `SELECT id, shipping_piastres FROM governorates WHERE slug = $1`,
      [order.governorate],
    );
    const governorateId = governorate.rows[0]!.id;

    let subtotal = 0;
    const lines: Array<{ sku: string; qty: number; price: number; nameAr: string; nameEn: string; labelAr: string; labelEn: string; variantId: number; slug: string }> = [];

    for (const item of order.items) {
      const variant = await tx.query<{
        id: number; price_piastres: number; label_ar: string; label_en: string;
        name_ar: string; name_en: string; slug: string;
      }>(
        `SELECT v.id, v.price_piastres, v.label_ar, v.label_en, p.name_ar, p.name_en, p.slug
           FROM product_variants v JOIN products p ON p.id = v.product_id
          WHERE v.sku = $1`,
        [item.sku],
      );
      const row = variant.rows[0]!;
      subtotal += row.price_piastres * item.qty;
      lines.push({
        sku: item.sku,
        qty: item.qty,
        price: row.price_piastres,
        nameAr: row.name_ar,
        nameEn: row.name_en,
        labelAr: row.label_ar,
        labelEn: row.label_en,
        variantId: row.id,
        slug: row.slug,
      });
    }

    const shipping = subtotal >= 150000 ? 0 : governorate.rows[0]!.shipping_piastres;
    const total = subtotal + shipping;

    const inserted = await tx.query<{ id: number }>(
      `INSERT INTO orders
         (order_number, customer_name, customer_phone, governorate_id, city, address_line, notes,
          payment_method, payment_reference, payment_status, status,
          subtotal_piastres, shipping_piastres, total_piastres, placed_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,'',$7,$8,$9,$10,$11,$12,$13,
               now() - ($14 || ' days')::interval, now() - ($14 || ' days')::interval)
       RETURNING id`,
      [
        order.orderNumber, order.customerName, order.customerPhone, governorateId, order.city,
        order.addressLine, order.paymentMethod, order.paymentReference ?? '', order.paymentStatus,
        order.status, subtotal, shipping, total, String(order.daysAgo),
      ],
    );
    const orderId = inserted.rows[0]!.id;

    for (const line of lines) {
      await tx.query(
        `INSERT INTO order_items
           (order_id, variant_id, product_slug, product_name_ar, product_name_en,
            variant_label_ar, variant_label_en, unit_price_piastres, qty, line_total_piastres)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          orderId, line.variantId, line.slug, line.nameAr, line.nameEn,
          line.labelAr, line.labelEn, line.price, line.qty, line.price * line.qty,
        ],
      );
    }

    let previous: string | null = null;
    for (const event of order.events) {
      await tx.query(
        `INSERT INTO order_events (order_id, from_status, to_status, actor, note, created_at)
         VALUES ($1,$2,$3,$4,$5, now() - ($6 || ' days')::interval + ($7 || ' hours')::interval)`,
        [orderId, previous, event.to, event.actor, event.note, String(order.daysAgo), String(event.hoursAfter)],
      );
      previous = event.to;
    }
  }
}

/**
 * Reviews for the demo catalogue. They are approved on seed so the product pages
 * and the catalogue ratings have labelled sample copy to show; anything posted through
 * the site starts as pending and waits for moderation.
 */
const SAMPLE_REVIEWS: Array<{ slug: string; author: string; rating: number; body: string; daysAgo: number }> = [
  { slug: 'mens-cotton-tee', author: 'أحمد س.', rating: 5, body: 'مقاس التيشيرت مطابق، والقيمة مقابل السعر جيدة. غسلته مرتين حتى الآن ولم يتغير.', daysAgo: 12 },
  { slug: 'mens-cotton-tee', author: 'Mostafa H.', rating: 4, body: 'Good cotton, not see-through. I would size up if you like a looser fit.', daysAgo: 5 },
  { slug: 'heavyweight-hoodie', author: 'كريم فؤاد', rating: 5, body: 'الهودي ثقيل فعلًا ودافئ، وليس مثل الهوديز الخفيفة التي تُباع بالسعر نفسه.', daysAgo: 20 },
  { slug: 'heavyweight-hoodie', author: 'منى إ.', rating: 4, body: 'الخامة ممتازة، لكن المقاس جاء واسعًا قليلًا؛ اختاري مقاسًا أصغر إن كنتِ تفضلين القصة الضيقة.', daysAgo: 8 },
  { slug: 'denim-jacket', author: 'يوسف ع.', rating: 5, body: 'الجاكيت من دنيم ثقيل ولونه غامق كما في الصورة. يصلح فوق هودي دون أن يضيق.', daysAgo: 15 },
  { slug: 'chino-trousers', author: 'حسام الدين', rating: 4, body: 'قماش البنطلون جيد والطول مطابق، لكنه يحتاج كيًا بعد الغسيل.', daysAgo: 9 },
  { slug: 'leather-casual-shoes', author: 'شريف م.', rating: 5, body: 'الجلد طبيعي فعلًا ورائحة الجلد واضحة. ارتديته أسبوعًا وهو مريح من أول يوم.', daysAgo: 18 },
  { slug: 'leather-loafers', author: 'طارق س.', rating: 5, body: 'اللوفر مريح جدًا وسهل الارتداء، ويناسب بنطلون القماش أو الجينز.', daysAgo: 11 },
  { slug: 'leather-loafers', author: 'Omar A.', rating: 4, body: 'Comfortable from day one. The colour is a shade darker than the photo.', daysAgo: 3 },
  { slug: 'leather-derby', author: 'محمود ر.', rating: 4, body: 'الدربي مظهره رسمي وأنيق. المقاس مطابق، لكن النعل جلد فيحتاج عناية.', daysAgo: 22 },
  { slug: 'leather-ankle-boots', author: 'إسلام ح.', rating: 5, body: 'الحذاء دافئ ويتحمل المشي، والنعل يمسك في الأرض المبللة.', daysAgo: 7 },
  { slug: 'leather-sandals', author: 'نهى ع.', rating: 4, body: 'الصندل خفيف والجلد طري، لكن الحزام يحتاج ضبطًا من وقت لآخر.', daysAgo: 14 },
  { slug: 'over-ear-headphones', author: 'أمير ن.', rating: 5, body: 'الصوت نقي والبطارية تدوم فعلًا نحو ٣٠ ساعة. الوسادات القماشية مريحة على الأذن.', daysAgo: 6 },
  { slug: 'over-ear-headphones', author: 'Dina M.', rating: 4, body: 'Great battery life. The cups are a bit firm for the first few days.', daysAgo: 2 },
  { slug: 'smartphone-66', author: 'محمد ط.', rating: 4, body: 'الشاشة كبيرة وواضحة والبصمة تفتح بسرعة. لا يوجد شاحن في العلبة، فخذ ذلك في الحسبان.', daysAgo: 10 },
  { slug: 'wireless-earbuds', author: 'سارة م.', rating: 4, body: 'السماعات تتصل بسرعة والعلبة صغيرة تناسب الجيب. الميكروفون جيد في المكالمات.', daysAgo: 4 },
  { slug: 'portable-speaker', author: 'عبدالله ك.', rating: 4, body: 'صوت السبيكر أعلى من حجمه والبطارية معقولة. كافٍ لغرفة أو جلسة في الخارج.', daysAgo: 16 },
];

async function insertSampleReviews(tx: Tx): Promise<void> {
  for (const review of SAMPLE_REVIEWS) {
    await tx.query(
      `INSERT INTO product_reviews (product_id, author_name, rating, body, status, created_at, moderated_at, moderated_by)
       SELECT p.id, $2, $3, $4, 'approved', now() - ($5 || ' days')::interval, now() - ($5 || ' days')::interval, 'seed'
         FROM products p WHERE p.slug = $1`,
      [review.slug, review.author, review.rating, review.body, String(review.daysAgo)],
    );
  }
}

/**
 * Demo trading history for the admin demo. Public best-seller queries exclude
 * SX-DEMO orders, so this history never presents itself as real sales rather than a
 * curated list. The distribution is deliberately uneven: four products lead
 * clearly and the rest trail, which is what a real shop looks like and what
 * makes the row readable. Every order here is marked as demo data by the seed
 * itself; the query only counts confirmed, shipped or delivered orders.
 */
async function insertDemoOrders(tx: Tx): Promise<void> {
  const weights: Array<{ slug: string; weight: number }> = [
    { slug: 'wireless-earbuds', weight: 14 },
    { slug: 'mens-cotton-tee', weight: 12 },
    { slug: 'leather-loafers', weight: 10 },
    { slug: 'over-ear-headphones', weight: 9 },
    { slug: 'heavyweight-hoodie', weight: 7 },
    { slug: 'leather-ankle-boots', weight: 6 },
    { slug: 'portable-speaker', weight: 5 },
    { slug: 'denim-jacket', weight: 4 },
    { slug: 'chino-trousers', weight: 4 },
    { slug: 'leather-derby', weight: 3 },
    { slug: 'leather-sandals', weight: 3 },
    { slug: 'smartphone-66', weight: 2 },
    { slug: 'leather-casual-shoes', weight: 2 },
  ];

  const bag: string[] = [];
  weights.forEach((entry) => {
    for (let i = 0; i < entry.weight; i += 1) bag.push(entry.slug);
  });

  const statuses = ['delivered', 'delivered', 'shipped', 'confirmed', 'pending', 'cancelled'] as const;
  const governorate = await tx.query<{ id: number; shipping_piastres: number }>(
    `SELECT id, shipping_piastres FROM governorates ORDER BY sort_order LIMIT 1`,
  );
  const governorateId = governorate.rows[0]!.id;
  const shipping = governorate.rows[0]!.shipping_piastres;

  const names = ['أحمد س.', 'منى إ.', 'كريم ف.', 'هدى ع.', 'شريف م.', 'سارة ن.', 'محمود ر.', 'نهى ح.'];

  for (let index = 0; index < 70; index += 1) {
    const slug = bag[(index * 7919) % bag.length]!;
    const qty = 1 + ((index * 13) % 2);
    const status = statuses[index % statuses.length]!;
    const daysAgo = (index * 11) % 30;

    const variant = await tx.query<{ id: number; price_piastres: number; label_ar: string; label_en: string; name_ar: string; name_en: string }>(
      `SELECT v.id, v.price_piastres, v.label_ar, v.label_en, p.name_ar, p.name_en
         FROM product_variants v JOIN products p ON p.id = v.product_id
        WHERE p.slug = $1 AND v.is_active
        ORDER BY v.id LIMIT 1`,
      [slug],
    );
    const row = variant.rows[0];
    if (!row) continue;

    const subtotal = row.price_piastres * qty;
    const total = subtotal + (subtotal >= 150000 ? 0 : shipping);

    const inserted = await tx.query<{ id: number }>(
      `INSERT INTO orders
         (order_number, customer_name, customer_phone, governorate_id, city, address_line, notes,
          payment_method, payment_reference, payment_status, status,
          subtotal_piastres, shipping_piastres, total_piastres, placed_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,'','cod','',$7,$8,$9,$10,$11,
               now() - ($12 || ' days')::interval, now() - ($12 || ' days')::interval)
       RETURNING id`,
      [
        `SX-DEMO-${String(index + 1).padStart(4, '0')}`,
        names[index % names.length]!,
        `010${String(10000000 + index * 37).slice(0, 8)}`,
        governorateId,
        'القاهرة',
        `شارع ${index + 1}، الدور ${(index % 5) + 1}`,
        status === 'delivered' ? 'paid' : 'unpaid',
        status,
        subtotal,
        subtotal >= 150000 ? 0 : shipping,
        total,
        String(daysAgo),
      ],
    );

    await tx.query(
      `INSERT INTO order_items
         (order_id, variant_id, product_slug, product_name_ar, product_name_en,
          variant_label_ar, variant_label_en, unit_price_piastres, qty, line_total_piastres)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [inserted.rows[0]!.id, row.id, slug, row.name_ar, row.name_en, row.label_ar, row.label_en, row.price_piastres, qty, subtotal],
    );
  }
}

/**
 * Development seed: wipes the catalogue and writes a demo shop.
 * Refuses to run against production unless SEED_FORCE=1 is set.
 */
export async function seed(): Promise<void> {
  if (env.NODE_ENV === 'production' && process.env.SEED_FORCE !== '1') {
    throw new Error('Refusing to seed a production database. Set SEED_FORCE=1 if you really mean it.');
  }

  await withTransaction(async (tx) => {
    await tx.query('TRUNCATE product_reviews, wishlist_items, order_events, order_items, orders, cart_items, carts, product_variants, products, categories, governorates RESTART IDENTITY CASCADE');

    await insertCatalog(tx);

    await ensureAdmin(tx);

    await insertSampleReviews(tx);
    await insertDemoOrders(tx);
    await insertSampleOrders(tx);
  });

  logger.info(`seeded ${PRODUCTS.length} products, ${GOVERNORATES.length} governorates, ${SAMPLE_ORDERS.length} sample orders`);
  logger.info(`admin login ready for ${env.ADMIN_EMAIL}`);
}

/**
 * The admin account follows the environment on every boot, not only on the first
 * one. Rotating ADMIN_PASSWORD in the dashboard has to change the login that
 * actually works; the seed only runs on an empty database, so it cannot be the
 * place that owns this.
 */
export async function ensureAdmin(runner: Runner = pool): Promise<void> {
  const passwordHash = hashPassword(env.ADMIN_PASSWORD);
  await runner.query(
    `INSERT INTO admin_users (email, name, password_hash, role)
     VALUES ($1, 'رامي', $2, 'admin')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [env.ADMIN_EMAIL, passwordHash],
  );
}

// Allow `npm run db:seed` on its own.
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seed()
    .then(() => pool.end())
    .catch(async (error) => {
      logger.error('seed failed', error);
      await pool.end().catch(() => undefined);
      process.exit(1);
    });
}
