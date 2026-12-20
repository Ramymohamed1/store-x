import { withTransaction, type Tx } from './pool.js';
import { ensureAdmin, GOVERNORATES, BAND_SHIPPING } from './seed.js';
import { logger } from '../lib/logger.js';

/**
 * The clothing catalogue.
 *
 * A demo shop for a garment retailer: six departments, fourteen pieces, and a
 * variant per colour-and-size combination so the shelf count is the count of the
 * thing the shopper actually takes home. Nothing here is a placeholder - every
 * picture is a real photograph in public/img/products, and the copy says what the
 * fabric is and how it fits.
 */

interface Color {
  ar: string;
  en: string;
  hex: string;
}

interface ClothingProduct {
  slug: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  category: string;
  pricePiastres: number;
  colors: Color[];
  sizes: string[];
  featured?: boolean;
  /** Combinations that are sold out, written as "<colour en>|<size>". */
  soldOut?: string[];
  images: string[];
}

const CATEGORIES: Array<{ slug: string; nameAr: string; nameEn: string; sortOrder: number }> = [
  { slug: 'tees', nameAr: 'تيشيرتات', nameEn: 'T-shirts', sortOrder: 1 },
  { slug: 'shirts', nameAr: 'قمصان', nameEn: 'Shirts', sortOrder: 2 },
  { slug: 'trousers', nameAr: 'بناطيل', nameEn: 'Trousers', sortOrder: 3 },
  { slug: 'jackets', nameAr: 'جاكيتات', nameEn: 'Jackets', sortOrder: 4 },
  { slug: 'dresses', nameAr: 'فساتين', nameEn: 'Dresses', sortOrder: 5 },
  { slug: 'knitwear', nameAr: 'تريكو وبلوزات', nameEn: 'Knitwear & blouses', sortOrder: 6 },
];

/** Garment measurements in centimetres, one table per department. */
const SIZE_GUIDES: Record<string, Array<{ size: string; chest: number | null; waist: number | null; length: number }>> = {
  tees: [
    { size: 'S', chest: 96, waist: null, length: 68 },
    { size: 'M', chest: 102, waist: null, length: 70 },
    { size: 'L', chest: 108, waist: null, length: 72 },
    { size: 'XL', chest: 114, waist: null, length: 74 },
  ],
  shirts: [
    { size: 'S', chest: 100, waist: null, length: 74 },
    { size: 'M', chest: 106, waist: null, length: 76 },
    { size: 'L', chest: 112, waist: null, length: 78 },
    { size: 'XL', chest: 118, waist: null, length: 80 },
  ],
  trousers: [
    { size: 'S', chest: null, waist: 76, length: 100 },
    { size: 'M', chest: null, waist: 82, length: 102 },
    { size: 'L', chest: null, waist: 88, length: 104 },
    { size: 'XL', chest: null, waist: 94, length: 106 },
  ],
  jackets: [
    { size: 'S', chest: 104, waist: null, length: 68 },
    { size: 'M', chest: 110, waist: null, length: 70 },
    { size: 'L', chest: 116, waist: null, length: 72 },
    { size: 'XL', chest: 122, waist: null, length: 74 },
  ],
  dresses: [
    { size: 'S', chest: 88, waist: 70, length: 110 },
    { size: 'M', chest: 94, waist: 76, length: 112 },
    { size: 'L', chest: 100, waist: 82, length: 114 },
    { size: 'XL', chest: 106, waist: 88, length: 116 },
  ],
  knitwear: [
    { size: 'S', chest: 98, waist: null, length: 64 },
    { size: 'M', chest: 104, waist: null, length: 66 },
    { size: 'L', chest: 110, waist: null, length: 68 },
    { size: 'XL', chest: 116, waist: null, length: 70 },
  ],
};

const SIZES = ['S', 'M', 'L', 'XL'];

const PRODUCTS: ClothingProduct[] = [
  {
    slug: 'tee-cotton-basic',
    nameAr: 'تيشيرت قطن بيزيك',
    nameEn: 'Basic cotton t-shirt',
    shortAr: 'قطن ١٠٠٪، قصة مستقيمة، كريمي وأبيض',
    shortEn: '100% cotton, straight fit',
    descriptionAr:
      'تيشيرت قطن ١٠٠٪ بوزن ١٨٠ جرام، مش شفاف ولا بيتلبد بعد الغسيل. القصة مستقيمة مش ضيقة، والرقبة المضلعة مش بتتمدد. المقاسات من S لـ XL، ولو بين مقاسين خد الأكبر.',
    descriptionEn:
      '180gsm 100% cotton, opaque and holds its shape in the wash. Straight fit, ribbed neck that does not stretch out. Sizes S to XL; between two sizes, take the larger.',
    category: 'tees',
    pricePiastres: 34900,
    colors: [
      { ar: 'كريمي', en: 'Cream', hex: '#efe6d8' },
      { ar: 'أبيض', en: 'White', hex: '#f7f7f5' },
      { ar: 'أسود', en: 'Black', hex: '#1c1c1e' },
    ],
    sizes: SIZES,
    featured: true,
    soldOut: ['Black|XL'],
    images: ['/img/products/tee-cotton-basic.jpg', '/img/products/tee-cotton-basic-2.jpg', '/img/products/tee-cotton-basic-3.jpg'],
  },
  {
    slug: 'tee-oversized',
    nameAr: 'تيشيرت أوفرسايز',
    nameEn: 'Oversized t-shirt',
    shortAr: 'قطن ثقيل، قصة واسعة، رمادي وأسود',
    shortEn: 'Heavy cotton, boxy fit',
    descriptionAr:
      'تيشيرت قطن ثقيل ٢٤٠ جرام بقصة واسعة وأكتاف مسدلة، الطول بيغطي الحزام. بيتغسل على ٣٠ درجة وينشف على الحبل عشان يحافظ على القصة.',
    descriptionEn:
      '240gsm heavy cotton, boxy fit with dropped shoulders, long enough to cover the waistband. Wash at 30 and line dry to keep the shape.',
    category: 'tees',
    pricePiastres: 42900,
    colors: [
      { ar: 'رمادي', en: 'Grey', hex: '#8b8b8f' },
      { ar: 'أسود', en: 'Black', hex: '#1c1c1e' },
    ],
    sizes: SIZES,
    featured: true,
    images: ['/img/products/tee-oversized.jpg', '/img/products/tee-oversized-2.jpg', '/img/products/tee-oversized-3.jpg'],
  },
  {
    slug: 'polo-pique',
    nameAr: 'تيشيرت بولو بيكيه',
    nameEn: 'Piqué polo shirt',
    shortAr: 'بيكيه قطن، ياقة مضلعة، بيج وأزرق',
    shortEn: 'Cotton piqué, ribbed collar',
    descriptionAr:
      'بولو بيكيه قطن ٢٢٠ جرام بياقة مضلعة وأزرار صدف. القصة عادية ومريحة، مناسب للشغل والخروج. الغسيل على ٣٠ درجة والكوي على حرارة متوسطة.',
    descriptionEn:
      '220gsm cotton piqué with a ribbed collar and shell buttons. Regular, comfortable fit for work or weekends. Machine wash 30, iron medium.',
    category: 'tees',
    pricePiastres: 39900,
    colors: [
      { ar: 'بيج', en: 'Beige', hex: '#cbb79a' },
      { ar: 'أزرق', en: 'Navy', hex: '#26364f' },
    ],
    sizes: SIZES,
    images: ['/img/products/polo-pique.jpg', '/img/products/polo-pique-2.jpg', '/img/products/polo-pique-3.jpg'],
  },
  {
    slug: 'shirt-oxford',
    nameAr: 'قميص أوكسفورد',
    nameEn: 'Oxford shirt',
    shortAr: 'قطن أوكسفورد، قصة كلاسيك، أبيض',
    shortEn: 'Oxford cotton, classic fit',
    descriptionAr:
      'قميص أوكسفورد قطن ١٤٠ جرام بنسج خشن شوية بيدي شكل أنضف من القطن العادي. قصة كلاسيك مش ضيقة، بياقة ثابتة وطول بيغطي الحزام. يتحمل الكوي والغسيل المتكرر.',
    descriptionEn:
      '140gsm Oxford cotton with a slightly coarse weave that stays crisp. Classic, not slim, with a firm collar and a length that stays tucked. Takes ironing and repeated washing well.',
    category: 'shirts',
    pricePiastres: 59900,
    colors: [
      { ar: 'أبيض', en: 'White', hex: '#f7f7f5' },
      { ar: 'أزرق فاتح', en: 'Light blue', hex: '#b9cfe3' },
    ],
    sizes: SIZES,
    featured: true,
    images: ['/img/products/shirt-oxford.jpg', '/img/products/shirt-oxford-2.jpg', '/img/products/shirt-oxford-3.jpg'],
  },
  {
    slug: 'shirt-linen',
    nameAr: 'قميص كتان',
    nameEn: 'Linen shirt',
    shortAr: 'كتان ٥٥٪، قصة واسعة، كريمي',
    shortEn: '55% linen, relaxed fit',
    descriptionAr:
      'قميص كتان مخلوط بالقطن، خفيف وبيسمح بالهوا في الحر. القصة واسعة شوية والأكمام تنزل لتحت الكوع. الكتان بيتكرمش بطبيعته، وده جزء من شكله.',
    descriptionEn:
      'Linen-cotton blend, light and breathable in the heat. Relaxed fit with sleeves that fall below the elbow. Linen creases by nature; that is part of the look.',
    category: 'shirts',
    pricePiastres: 64900,
    colors: [
      { ar: 'كريمي', en: 'Cream', hex: '#efe6d8' },
      { ar: 'أبيض', en: 'White', hex: '#f7f7f5' },
    ],
    sizes: SIZES,
    soldOut: ['Cream|S'],
    images: ['/img/products/shirt-linen.jpg', '/img/products/shirt-linen-2.jpg', '/img/products/shirt-linen-3.jpg'],
  },
  {
    slug: 'jeans-slim',
    nameAr: 'بنطلون جينز سليم',
    nameEn: 'Slim jeans',
    shortAr: 'دنيم ١٢ أونصة، سليم فيت، أزرق',
    shortEn: '12oz denim, slim fit',
    descriptionAr:
      'جينز دنيم ١٢ أونصة بقصة سليم من الوسط للكعب، مرن ٢٪ عشان يريح في الحركة. الطول ١٠٢ سم على مقاس M. الغسيل على الناحية ونشف في الهوا.',
    descriptionEn:
      '12oz denim, slim from waist to hem with 2% stretch for movement. 102cm inseam on M. Wash inside out and hang dry.',
    category: 'trousers',
    pricePiastres: 74900,
    colors: [
      { ar: 'أزرق', en: 'Blue', hex: '#41618c' },
      { ar: 'أزرق غامق', en: 'Indigo', hex: '#2b3a52' },
    ],
    sizes: SIZES,
    featured: true,
    images: ['/img/products/jeans-slim.jpg', '/img/products/jeans-slim-2.jpg', '/img/products/jeans-slim-3.jpg'],
  },
  {
    slug: 'cargo-beige',
    nameAr: 'بنطلون كارغو',
    nameEn: 'Cargo trousers',
    shortAr: 'قطن متين، جيوب جانبية، بيج',
    shortEn: 'Sturdy cotton, side pockets',
    descriptionAr:
      'بنطلون كارغو قطن متين بجيوب جانبية بسحاب، الوسط مطاط من جوه بحزام إضافي. القصة مستقيمة مش واسعة، مناسبة للشغل والخرج.',
    descriptionEn:
      'Sturdy cotton cargo trousers with zipped side pockets, elastic inside the waist and a belt. Straight, not baggy, for work or weekends.',
    category: 'trousers',
    pricePiastres: 59900,
    colors: [
      { ar: 'بيج', en: 'Beige', hex: '#d9c8ad' },
      { ar: 'زيتي', en: 'Olive', hex: '#6b6a4b' },
    ],
    sizes: SIZES,
    images: ['/img/products/cargo-beige.jpg', '/img/products/cargo-beige-2.jpg', '/img/products/cargo-beige-3.jpg'],
  },
  {
    slug: 'jacket-denim',
    nameAr: 'جاكيت جينز',
    nameEn: 'Denim jacket',
    shortAr: 'دنيم ١٤ أونصة، قصة كلاسيك',
    shortEn: '14oz denim, classic trucker fit',
    descriptionAr:
      'جاكيت دنيم ١٤ أونصة بقصة تراكر كلاسيك، أزرار نحاس وجيوب صدر. بيدفى في الجو المعتدل وبيمشي فوق التيشيرت والقميص. الغسيل على الناحية.',
    descriptionEn:
      '14oz denim trucker jacket with brass buttons and chest pockets. Warm enough for mild weather, layers over a tee or a shirt. Wash inside out.',
    category: 'jackets',
    pricePiastres: 89900,
    colors: [
      { ar: 'أزرق فاتح', en: 'Light blue', hex: '#8fb2d6' },
      { ar: 'أزرق غامق', en: 'Indigo', hex: '#2b3a52' },
    ],
    sizes: SIZES,
    images: ['/img/products/jacket-denim.jpg', '/img/products/jacket-denim-2.jpg', '/img/products/jacket-denim-3.jpg'],
  },
  {
    slug: 'blazer-brown',
    nameAr: 'بليزر بني',
    nameEn: 'Brown blazer',
    shortAr: 'قصة مستقيمة، بطانة كاملة، بني',
    shortEn: 'Straight cut, fully lined',
    descriptionAr:
      'بليزر بقصة مستقيمة وبطانة كاملة، كتف مبني بشكل خفيف مش مبالغ فيه. ينفع مع بنطلون قماش أو جينز غامق. التنضيف الجاف أفضل من الغسيل.',
    descriptionEn:
      'Straight-cut blazer, fully lined, with a lightly built shoulder that is not overstated. Works with tailored trousers or dark jeans. Dry clean rather than wash.',
    category: 'jackets',
    pricePiastres: 129900,
    colors: [
      { ar: 'بني', en: 'Brown', hex: '#8a5a33' },
      { ar: 'أسود', en: 'Black', hex: '#1c1c1e' },
    ],
    sizes: SIZES,
    images: ['/img/products/blazer-brown.jpg', '/img/products/blazer-brown-2.jpg', '/img/products/blazer-brown-3.jpg'],
  },
  {
    slug: 'hoodie-blue',
    nameAr: 'هودي قطن',
    nameEn: 'Cotton hoodie',
    shortAr: 'قطن مبطن، جيب كنغر، أزرق',
    shortEn: 'Brushed cotton, kangaroo pocket',
    descriptionAr:
      'هودي قطن مبطن من جوه ٣٢٠ جرام، بكابوش مزدوج وجيب كنغر. الكم والأستيك مضلعين عشان ما يرتخوش. الغسيل على ٣٠ درجة بدون مبيض.',
    descriptionEn:
      '320gsm brushed-back cotton hoodie with a double-layer hood and a kangaroo pocket. Ribbed cuffs and hem that keep their shape. Wash 30, no bleach.',
    category: 'jackets',
    pricePiastres: 64900,
    colors: [
      { ar: 'أزرق', en: 'Blue', hex: '#2f5bd0' },
      { ar: 'رمادي', en: 'Grey', hex: '#8b8b8f' },
    ],
    sizes: SIZES,
    images: ['/img/products/hoodie-blue.jpg', '/img/products/hoodie-blue-2.jpg', '/img/products/hoodie-blue-3.jpg'],
  },
  {
    slug: 'dress-floral',
    nameAr: 'فستان صيفي مشجر',
    nameEn: 'Floral summer dress',
    shortAr: 'فيسكوز خفيف، طول الركبة، مشجر',
    shortEn: 'Light viscose, knee length',
    descriptionAr:
      'فستان فيسكوز خفيف بطبع ورد صغير، طوله فوق الركبة بشوية، بحمالات قابلة للتعديل وسحاب خفي ورا. بيتهز في الهوا وبينشف بسرعة.',
    descriptionEn:
      'Light viscose dress in a small floral print, just above the knee, with adjustable straps and a hidden back zip. Moves in the breeze and dries fast.',
    category: 'dresses',
    pricePiastres: 74900,
    colors: [
      { ar: 'مشجر أزرق', en: 'Blue floral', hex: '#7f9dc4' },
      { ar: 'مشجر وردي', en: 'Pink floral', hex: '#d9a3ae' },
    ],
    sizes: SIZES,
    featured: true,
    images: ['/img/products/dress-floral.jpg', '/img/products/dress-floral-2.jpg', '/img/products/dress-floral-3.jpg'],
  },
  {
    slug: 'dress-sequin',
    nameAr: 'فستان سواريه',
    nameEn: 'Sequin evening gown',
    shortAr: 'ترتر كامل، طول الأرض، وردي',
    shortEn: 'Full sequin, floor length',
    descriptionAr:
      'فستان سواريه مغطى بالترتر بالكامل، بقصة طويلة لتحت الأرض وبطانة ناعمة من جوه عشان ما يحرشش. التنضيف الجاف بس، وممنوع الكوي المباشر على الترتر.',
    descriptionEn:
      'Full sequin evening gown, floor length, with a soft lining so the sequins do not scratch. Dry clean only; never iron directly on the sequins.',
    category: 'dresses',
    pricePiastres: 189900,
    colors: [
      { ar: 'وردي', en: 'Pink', hex: '#d8a7a7' },
      { ar: 'أسود', en: 'Black', hex: '#1c1c1e' },
    ],
    sizes: SIZES,
    soldOut: ['Pink|XL', 'Black|S'],
    images: ['/img/products/dress-sequin.jpg', '/img/products/dress-sequin-2.jpg', '/img/products/dress-sequin-3.jpg'],
  },
  {
    slug: 'blouse-satin',
    nameAr: 'بلوزة ساتان',
    nameEn: 'Satin blouse',
    shortAr: 'ساتان بلمعة خفيفة، أزرق بترولي',
    shortEn: 'Soft sheen satin',
    descriptionAr:
      'بلوزة ساتان بلمعة خفيفة مش لامعة زيادة، بأكمام طويلة وأزرار أمامية. القصة واسعة شوية عند الصدر. الغسيل اليدوي أو على برنامج ناعم.',
    descriptionEn:
      'Satin blouse with a soft, not shiny, sheen, long sleeves and a front button placket. Slightly loose through the chest. Hand wash or a delicate cycle.',
    category: 'knitwear',
    pricePiastres: 54900,
    colors: [
      { ar: 'بترولي', en: 'Teal', hex: '#1f5d5a' },
      { ar: 'أسود', en: 'Black', hex: '#1c1c1e' },
    ],
    sizes: SIZES,
    images: ['/img/products/blouse-satin.jpg', '/img/products/blouse-satin-2.jpg', '/img/products/blouse-satin-3.jpg'],
  },
  {
    slug: 'knit-sweater',
    nameAr: 'بلوفر تريكو',
    nameEn: 'Knit sweater',
    shortAr: 'تريكو مضلع، دافي، بيج',
    shortEn: 'Ribbed knit, warm',
    descriptionAr:
      'بلوفر تريكو مضلع بخيط سميك، دافي من غير ما يكون تقيل على الجسم. الرقبة والأكمام مضلعينة. الغسيل على برنامج الصوف وبعدين ينشر أفقي عشان ما يتمددش.',
    descriptionEn:
      'Ribbed knit sweater in a heavy yarn, warm without feeling heavy. Ribbed neck and cuffs. Wool cycle, then dry flat so it does not stretch.',
    category: 'knitwear',
    pricePiastres: 59900,
    colors: [
      { ar: 'بيج', en: 'Beige', hex: '#cbb79a' },
      { ar: 'بني', en: 'Brown', hex: '#7a5230' },
    ],
    sizes: SIZES,
    images: ['/img/products/knit-sweater.jpg', '/img/products/knit-sweater-2.jpg', '/img/products/knit-sweater-3.jpg'],
  },
];

const STOCK_BY_COMBO: Record<string, number> = {};

function stockFor(product: ClothingProduct, colorEn: string, size: string): number {
  const key = `${product.slug}|${colorEn}|${size}`;
  if (STOCK_BY_COMBO[key] !== undefined) return STOCK_BY_COMBO[key]!;
  if (product.soldOut?.includes(`${colorEn}|${size}`)) return 0;
  // Deterministic but varied: the demo should show a full shelf, a low one and a
  // sold-out combination without anyone having to invent numbers per cell.
  const seed = [...key].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
  return 3 + (seed % 14);
}

async function insertCatalogue(tx: Tx): Promise<void> {
  const categoryIds = new Map<string, number>();
  for (const category of CATEGORIES) {
    const { rows } = await tx.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en, sort_order) VALUES ($1,$2,$3,$4) RETURNING id`,
      [category.slug, category.nameAr, category.nameEn, category.sortOrder],
    );
    categoryIds.set(category.slug, rows[0]!.id);
  }

  for (const [slug, rows] of Object.entries(SIZE_GUIDES)) {
    const categoryId = categoryIds.get(slug);
    if (!categoryId) continue;
    let order = 0;
    for (const row of rows) {
      order += 1;
      await tx.query(
        `INSERT INTO size_guide_rows (category_id, size_label, chest_cm, waist_cm, length_cm, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [categoryId, row.size, row.chest, row.waist, row.length, order],
      );
    }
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
        product.images[0],
        product.featured ?? false,
      ],
    );
    const productId = rows[0]!.id;

    let imageOrder = 0;
    for (const image of product.images) {
      imageOrder += 1;
      await tx.query(`INSERT INTO product_images (product_id, path, sort_order) VALUES ($1,$2,$3)`, [
        productId,
        image,
        imageOrder,
      ]);
    }

    let order = 0;
    for (const color of product.colors) {
      for (const size of product.sizes) {
        order += 1;
        const sku = `SN-${product.slug.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)}-${color.en
          .toUpperCase()
          .slice(0, 3)}-${size}`;
        await tx.query(
          `INSERT INTO product_variants
             (product_id, sku, label_ar, label_en, price_piastres, stock_qty, sort_order,
              color_ar, color_en, color_hex, size_ar, size_en)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            productId,
            sku,
            `${color.ar} · ${size}`,
            `${color.en} · ${size}`,
            product.pricePiastres,
            stockFor(product, color.en, size),
            order,
            color.ar,
            color.en,
            color.hex,
            size,
            size,
          ],
        );
      }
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

export async function seedClothing(): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.query(
      'TRUNCATE product_reviews, wishlist_items, order_events, order_items, orders, cart_items, carts, product_variants, product_images, size_guide_rows, products, categories, governorates RESTART IDENTITY CASCADE',
    );
    await insertCatalogue(tx);
    await ensureAdmin(tx);
  });

  const variants = PRODUCTS.reduce((sum, product) => sum + product.colors.length * product.sizes.length, 0);
  logger.info(`seeded ${PRODUCTS.length} clothing products across ${CATEGORIES.length} departments, ${variants} colour+size variants`);
  logger.info(`admin login ready for ${process.env.ADMIN_EMAIL ?? ''}`);
}
