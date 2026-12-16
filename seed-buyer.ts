import request from 'supertest';
import { writeFileSync } from 'node:fs';
import { createApp } from './src/app.js';
import { pool } from './src/db/pool.js';

const app = createApp();
const agent = request.agent(app);
const token = (html: string) => {
  const m = /name="_csrf" value="([a-f0-9]+)"/.exec(html);
  if (!m) throw new Error('no token');
  return m[1];
};

const phone = '010' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
const password = 'store-x-pass-1';

const signupPage = await agent.get('/account/signup');
await agent.post('/account/signup').type('form').send({ _csrf: token(signupPage.text), name: 'رامي عبدالعظيم', phone, password });

const productPage = await agent.get('/p/leather-loafers');
const variantId = /name="variantId"[\s\S]*?value="(\d+)"/.exec(productPage.text)?.[1];
await agent.post('/cart/items').type('form').send({ _csrf: token(productPage.text), variantId, qty: '1', redirect: '/cart' });
const checkout = await agent.get('/checkout');
const governorateId = /<option value="(\d+)"/.exec(checkout.text)?.[1];
const placed = await agent.post('/checkout').type('form').send({
  _csrf: token(checkout.text), customerName: 'رامي عبدالعظيم', customerPhone: phone, customerEmail: '',
  governorateId, city: 'المنصورة', addressLine: 'شارع الجمهورية، الدور الثالث', notes: '', paymentMethod: 'cod',
});

const page2 = await agent.get('/p/wireless-earbuds');
const pid = /name="productId" value="(\d+)"/.exec(page2.text)?.[1];
await agent.post('/wishlist/items').type('form').send({ _csrf: token(page2.text), productId: pid, redirect: '/wishlist' });

writeFileSync('/tmp/viz/creds.json', JSON.stringify({ phone, password, order: placed.headers.location }));
console.log('seeded buyer', phone, placed.status, placed.headers.location);
await pool.end();
