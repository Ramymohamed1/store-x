import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export interface Governorate {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  shippingPiastres: number;
  codAvailable: boolean;
}

interface Row {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  shipping_piastres: number;
  cod_available: boolean;
}

const map = (row: Row): Governorate => ({
  id: row.id,
  slug: row.slug,
  nameAr: row.name_ar,
  nameEn: row.name_en,
  shippingPiastres: row.shipping_piastres,
  codAvailable: row.cod_available,
});

export async function listGovernorates(runner: Runner = pool): Promise<Governorate[]> {
  const { rows } = await runner.query<Row>(
    `SELECT id, slug, name_ar, name_en, shipping_piastres, cod_available
       FROM governorates ORDER BY sort_order, id`,
  );
  return rows.map(map);
}

export async function findGovernorateById(id: number, runner: Runner = pool): Promise<Governorate | null> {
  const { rows } = await runner.query<Row>(
    `SELECT id, slug, name_ar, name_en, shipping_piastres, cod_available FROM governorates WHERE id = $1`,
    [id],
  );
  return rows[0] ? map(rows[0]) : null;
}
