import express from 'express';
import { all, get, run, tx } from '../db.js';
import { requireAuth, rateLimit, str, oneOf, intOr, HttpError } from '../security.js';
import { ok, pageParams, paged, orderNumber, parseJsonField, moduleEnabled, hasRole } from '../lib/http.js';
import { notify, notifyAdmins } from '../services/notify.js';

export const shoppingRouter = express.Router();

const ORDER_FLOW = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['refund_requested'],
  refund_requested: ['refunded', 'delivered'],
  cancelled: [],
  refunded: [],
};

function getCart(userId) {
  let cart = get('SELECT * FROM carts WHERE user_id=?', userId);
  if (!cart) {
    const id = run('INSERT INTO carts(user_id) VALUES(?)', userId).lastInsertRowid;
    cart = get('SELECT * FROM carts WHERE id=?', id);
  }
  return cart;
}

function cartDetail(userId) {
  const cart = getCart(userId);
  const items = all(
    `SELECT ci.id, ci.qty, ci.variant_id, p.id AS product_id, p.title, p.image_url, p.price, p.sale_price,
            p.stock_qty, p.delivery_fee, p.seller_id, sh.name AS shop_name, v.name AS variant_name,
            v.price AS variant_price, v.stock_qty AS variant_stock
       FROM cart_items ci JOIN products p ON p.id=ci.product_id
       LEFT JOIN shops sh ON sh.id=p.shop_id
       LEFT JOIN product_variants v ON v.id=ci.variant_id
      WHERE ci.cart_id=? ORDER BY ci.id`,
    cart.id
  ).map((row) => {
    const unit = row.variant_price ?? row.sale_price ?? row.price;
    const stock = row.variant_id ? row.variant_stock : row.stock_qty;
    return { ...row, unit_price: unit, subtotal: unit * row.qty, available_stock: stock };
  });
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const delivery = items.reduce((max, item) => Math.max(max, item.delivery_fee || 0), 0);
  return {
    cart_id: cart.id,
    items,
    subtotal,
    delivery_fee: delivery,
    total: subtotal + delivery,
    count: items.reduce((sum, item) => sum + item.qty, 0),
  };
}

function couponDiscount(couponCode, subtotal, userId) {
  if (!couponCode) return { discount: 0, offer: null };
  const offer = get(
    `SELECT * FROM offers WHERE code=? AND is_active=1
       AND (expires_at IS NULL OR expires_at >= datetime('now'))
       AND (starts_at IS NULL OR starts_at <= datetime('now'))`,
    String(couponCode).toUpperCase()
  );
  if (!offer) throw new HttpError(400, 'coupon_invalid');
  if (offer.user_id && offer.user_id !== userId) throw new HttpError(400, 'coupon_invalid');
  if (offer.min_order && subtotal < offer.min_order) throw new HttpError(400, 'coupon_min_order', { min_order: offer.min_order });
  if (offer.usage_limit && offer.used_count >= offer.usage_limit) throw new HttpError(400, 'coupon_exhausted');
  if (get('SELECT 1 AS x FROM offer_redemptions WHERE offer_id=? AND user_id=?', offer.id, userId)) {
    throw new HttpError(400, 'coupon_already_used');
  }
  const discount =
    offer.discount_type === 'percent'
      ? Math.min(subtotal, Math.round((subtotal * offer.value) / 100))
      : Math.min(subtotal, offer.value);
  return { discount, offer };
}

/* -------------------------------------------------------------------- cart */

shoppingRouter.get('/cart', requireAuth, (req, res) => ok(res, cartDetail(req.user.id)));

shoppingRouter.post('/cart/items', requireAuth, (req, res) => {
  const product = get("SELECT * FROM products WHERE id=? AND status='active'", req.body?.product_id);
  if (!product) throw new HttpError(404, 'product_not_found');
  const qty = intOr(req.body?.qty, 1, { min: 1, max: 99 });
  let variantId = req.body?.variant_id || null;
  let stock = product.stock_qty;
  if (variantId) {
    const variant = get('SELECT * FROM product_variants WHERE id=? AND product_id=? AND is_active=1', variantId, product.id);
    if (!variant) throw new HttpError(404, 'variant_not_found');
    stock = variant.stock_qty;
  }
  if (stock < qty) throw new HttpError(400, 'insufficient_stock', { available: stock });
  const cart = getCart(req.user.id);
  const existing = get(
    'SELECT * FROM cart_items WHERE cart_id=? AND product_id=? AND IFNULL(variant_id,\'\')=?',
    cart.id,
    product.id,
    variantId || ''
  );
  if (existing) {
    const nextQty = Math.min(99, existing.qty + qty);
    if (nextQty > stock) throw new HttpError(400, 'insufficient_stock', { available: stock });
    run('UPDATE cart_items SET qty=? WHERE id=?', nextQty, existing.id);
  } else {
    run('INSERT INTO cart_items(cart_id, product_id, variant_id, qty) VALUES(?,?,?,?)', cart.id, product.id, variantId, qty);
  }
  return ok(res, cartDetail(req.user.id), 201);
});

shoppingRouter.patch('/cart/items/:id', requireAuth, (req, res) => {
  const cart = getCart(req.user.id);
  const item = get('SELECT * FROM cart_items WHERE id=? AND cart_id=?', req.params.id, cart.id);
  if (!item) throw new HttpError(404, 'cart_item_not_found');
  const qty = intOr(req.body?.qty, 1, { min: 0, max: 99 });
  if (qty === 0) {
    run('DELETE FROM cart_items WHERE id=?', item.id);
  } else {
    run('UPDATE cart_items SET qty=? WHERE id=?', qty, item.id);
  }
  return ok(res, cartDetail(req.user.id));
});

shoppingRouter.delete('/cart/items/:id', requireAuth, (req, res) => {
  const cart = getCart(req.user.id);
  run('DELETE FROM cart_items WHERE id=? AND cart_id=?', req.params.id, cart.id);
  return ok(res, cartDetail(req.user.id));
});

shoppingRouter.delete('/cart', requireAuth, (req, res) => {
  const cart = getCart(req.user.id);
  run('DELETE FROM cart_items WHERE cart_id=?', cart.id);
  return ok(res, cartDetail(req.user.id));
});

/* ------------------------------------------------------------------ orders */

shoppingRouter.post('/orders/preview', requireAuth, (req, res) => {
  const detail = cartDetail(req.user.id);
  const { discount, offer } = couponDiscount(req.body?.coupon_code, detail.subtotal, req.user.id);
  return ok(res, {
    ...detail,
    discount,
    coupon: offer ? { code: offer.code, title_en: offer.title_en, title_bn: offer.title_bn } : null,
    total: detail.subtotal + detail.delivery_fee - discount,
  });
});

shoppingRouter.post(
  '/orders',
  requireAuth,
  rateLimit('checkout', { limit: 20, windowSeconds: 300 }),
  (req, res) => {
    if (!moduleEnabled('shopping')) throw new HttpError(404, 'module_disabled');
    const addressId = req.body?.address_id;
    const address = addressId
      ? get('SELECT * FROM user_addresses WHERE id=? AND user_id=?', addressId, req.user.id)
      : get('SELECT * FROM user_addresses WHERE user_id=? ORDER BY is_default DESC, id DESC LIMIT 1', req.user.id);
    if (!address) throw new HttpError(400, 'address_required');

    const methodKey = str(req.body?.payment_method, { max: 40, field: 'payment_method', required: true });
    const method = get('SELECT * FROM payment_methods WHERE method_key=? AND is_active=1', methodKey);
    if (!method) throw new HttpError(400, 'payment_method_invalid');
    if (method.kind === 'gateway') {
      const gateway = get("SELECT configured FROM integration_settings WHERE key='payment_gateway'");
      if (!gateway || !gateway.configured) {
        throw new HttpError(400, 'payment_gateway_not_configured');
      }
    }

    const detail = cartDetail(req.user.id);
    if (!detail.items.length) throw new HttpError(400, 'cart_empty');
    const { discount, offer } = couponDiscount(req.body?.coupon_code, detail.subtotal, req.user.id);

    const orderId = tx(() => {
      const total = detail.subtotal + detail.delivery_fee - discount;
      const id = run(
        `INSERT INTO orders(order_number, buyer_id, status, payment_status, payment_method, currency,
           subtotal, discount, delivery_fee, tax, total, coupon_code, address_snapshot, contact_snapshot, customer_note)
         VALUES(?,?,?,?,?,?,?,?,?,0,?,?,?,?,?)`,
        orderNumber('SKP'),
        req.user.id,
        'pending',
        method.kind === 'manual' ? 'awaiting_verification' : 'pending',
        method.method_key,
        'BDT',
        detail.subtotal,
        discount,
        detail.delivery_fee,
        total,
        offer ? offer.code : null,
        JSON.stringify(address),
        JSON.stringify({ name: address.recipient, phone: address.phone }),
        str(req.body?.note, { max: 500 }) || null
      ).lastInsertRowid;

      for (const item of detail.items) {
        if (item.available_stock < item.qty) throw new HttpError(400, 'insufficient_stock', { product_id: item.product_id });
        run(
          `INSERT INTO order_items(order_id, product_id, seller_id, variant_id, title, image_url, unit_price, qty, subtotal, commission)
           VALUES(?,?,?,?,?,?,?,?,?,0)`,
          id,
          item.product_id,
          item.seller_id,
          item.variant_id,
          item.title,
          item.image_url,
          item.unit_price,
          item.qty,
          item.subtotal
        );
        run('UPDATE products SET stock_qty=stock_qty-?, updated_at=datetime(\'now\') WHERE id=? AND stock_qty>=?', item.qty, item.product_id, item.qty);
        if (item.variant_id) {
          run('UPDATE product_variants SET stock_qty=stock_qty-? WHERE id=? AND stock_qty>=?', item.qty, item.variant_id, item.qty);
        }
        run(
          'INSERT INTO inventory_movements(product_id, delta, reason, reference) VALUES(?,?,?,?)',
          item.product_id,
          -item.qty,
          'order_placed',
          `order:${id}`
        );
      }

      run('INSERT INTO order_events(order_id, status, note, actor_id) VALUES(?,?,?,?)', id, 'pending', 'Order placed', req.user.id);
      run(
        'INSERT INTO payment_attempts(order_id, method_key, amount, status, note) VALUES(?,?,?,?,?)',
        id,
        method.method_key,
        total,
        method.kind === 'manual' ? 'awaiting_verification' : 'initiated',
        method.instructions_en || null
      );
      if (offer) {
        run('UPDATE offers SET used_count=used_count+1 WHERE id=?', offer.id);
        run('INSERT INTO offer_redemptions(offer_id, user_id, order_id, amount) VALUES(?,?,?,?)', offer.id, req.user.id, id, discount);
      }
      run('DELETE FROM cart_items WHERE cart_id=?', detail.cart_id);
      return id;
    });

    const order = get('SELECT * FROM orders WHERE id=?', orderId);
    notify(req.user.id, {
      titleEn: 'Order placed',
      titleBn: 'অর্ডার সম্পন্ন হয়েছে',
      bodyEn: `Order ${order.order_number} received.`,
      bodyBn: `অর্ডার ${order.order_number} গ্রহণ করা হয়েছে।`,
      link: `/orders/${order.id}`,
      kind: 'order',
    });
    const sellers = all('SELECT DISTINCT seller_id FROM order_items WHERE order_id=? AND seller_id IS NOT NULL', orderId);
    for (const seller of sellers) {
      notify(seller.seller_id, {
        titleEn: 'New order received',
        titleBn: 'নতুন অর্ডার এসেছে',
        bodyEn: `Order ${order.order_number} needs your attention.`,
        bodyBn: `অর্ডার ${order.order_number}-এ আপনার পদক্ষেপ প্রয়োজন।`,
        link: '/seller/orders',
        kind: 'order',
      });
    }
    notifyAdmins({
      titleEn: 'New order',
      titleBn: 'নতুন অর্ডার',
      bodyEn: `${order.order_number} · ${(order.total / 100).toFixed(2)} BDT`,
      bodyBn: `${order.order_number} · ${(order.total / 100).toFixed(2)} টাকা`,
      link: '/shahin28?tab=orders',
      kind: 'admin',
    });
    return ok(res, { order }, 201);
  }
);

shoppingRouter.get('/orders', requireAuth, (req, res) => {
  const { limit, page, offset } = pageParams(req);
  const asSeller = req.query.as === 'seller';
  const where = asSeller
    ? 'WHERE o.id IN (SELECT order_id FROM order_items WHERE seller_id=?)'
    : 'WHERE o.buyer_id=?';
  const rows = all(
    `SELECT o.*, (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id=o.id) AS item_count
       FROM orders o ${where} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
    req.user.id,
    limit,
    offset
  );
  const total = get(`SELECT COUNT(*) AS c FROM orders o ${where}`, req.user.id).c;
  return paged(res, rows, total, { page, limit });
});

shoppingRouter.get('/orders/:id', requireAuth, (req, res) => {
  const order = get('SELECT * FROM orders WHERE id=?', req.params.id);
  if (!order) throw new HttpError(404, 'order_not_found');
  const isBuyer = order.buyer_id === req.user.id;
  const items = all('SELECT * FROM order_items WHERE order_id=?', order.id);
  const isSeller = items.some((item) => item.seller_id === req.user.id);
  if (!isBuyer && !isSeller && !req.user.is_admin) throw new HttpError(403, 'forbidden');
  return ok(res, {
    order: {
      ...order,
      address_snapshot: parseJsonField(order.address_snapshot, {}),
      contact_snapshot: parseJsonField(order.contact_snapshot, {}),
    },
    items,
    events: all('SELECT * FROM order_events WHERE order_id=? ORDER BY id', order.id),
    payments: all('SELECT method_key, amount, status, reference, created_at FROM payment_attempts WHERE order_id=? ORDER BY id', order.id),
    role: isBuyer ? 'buyer' : isSeller ? 'seller' : 'admin',
  });
});

shoppingRouter.post('/orders/:id/status', requireAuth, (req, res) => {
  const order = get('SELECT * FROM orders WHERE id=?', req.params.id);
  if (!order) throw new HttpError(404, 'order_not_found');
  const next = oneOf(req.body?.status, Object.keys(ORDER_FLOW), 'status');
  const isBuyer = order.buyer_id === req.user.id;
  const isSeller = Boolean(
    get('SELECT 1 AS x FROM order_items WHERE order_id=? AND seller_id=?', order.id, req.user.id)
  );
  if (!isBuyer && !isSeller && !req.user.is_admin) throw new HttpError(403, 'forbidden');
  if (next === 'cancelled' && !['pending', 'confirmed'].includes(order.status)) {
    throw new HttpError(400, 'cannot_cancel_now');
  }
  if (next !== 'cancelled' && next !== 'refund_requested' && !isSeller && !req.user.is_admin) {
    throw new HttpError(403, 'seller_or_admin_only');
  }
  if (!ORDER_FLOW[order.status]?.includes(next)) throw new HttpError(400, 'invalid_transition', { from: order.status, to: next });

  tx(() => {
    run("UPDATE orders SET status=?, updated_at=datetime('now') WHERE id=?", next, order.id);
    run('INSERT INTO order_events(order_id, status, note, actor_id) VALUES(?,?,?,?)', order.id, next, str(req.body?.note, { max: 300 }) || null, req.user.id);
    if (next === 'cancelled') {
      const items = all('SELECT * FROM order_items WHERE order_id=?', order.id);
      for (const item of items) {
        run('UPDATE products SET stock_qty=stock_qty+? WHERE id=?', item.qty, item.product_id);
        run('INSERT INTO inventory_movements(product_id, delta, reason, reference) VALUES(?,?,?,?)', item.product_id, item.qty, 'order_cancelled', `order:${order.id}`);
      }
      run("UPDATE orders SET payment_status='cancelled' WHERE id=?", order.id);
    }
    if (next === 'delivered') {
      const items = all('SELECT * FROM order_items WHERE order_id=?', order.id);
      for (const item of items) run('UPDATE products SET sold_count=sold_count+? WHERE id=?', item.qty, item.product_id);
      run("UPDATE orders SET payment_status='paid' WHERE id=? AND payment_status<>'refunded'", order.id);
    }
  });

  notify(order.buyer_id, {
    titleEn: `Order ${next}`,
    titleBn: `অর্ডার ${next}`,
    bodyEn: `Order ${order.order_number} is now ${next}.`,
    bodyBn: `অর্ডার ${order.order_number} এখন ${next}।`,
    link: `/orders/${order.id}`,
    kind: 'order',
  });
  return ok(res, { order: get('SELECT * FROM orders WHERE id=?', order.id) });
});

/* --------------------------------------------------------------- seller side */

shoppingRouter.get('/seller/summary', requireAuth, (req, res) => {
  const shop = get('SELECT * FROM shops WHERE owner_id=?', req.user.id);
  const productCount = shop ? get("SELECT COUNT(*) AS c FROM products WHERE shop_id=?", shop.id).c : 0;
  const sales = get(
    `SELECT COALESCE(SUM(oi.subtotal),0) AS revenue, COUNT(DISTINCT oi.order_id) AS orders, COALESCE(SUM(oi.qty),0) AS units
       FROM order_items oi JOIN orders o ON o.id=oi.order_id
      WHERE oi.seller_id=? AND o.status NOT IN ('cancelled','refunded')`,
    req.user.id
  );
  return ok(res, {
    shop,
    is_seller: hasRole(req.user.id, 'seller') || Boolean(shop),
    product_count: productCount,
    revenue: sales.revenue,
    orders: sales.orders,
    units: sales.units,
    pending_orders: get(
      "SELECT COUNT(*) AS c FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE oi.seller_id=? AND o.status IN ('pending','confirmed','processing')",
      req.user.id
    ).c,
  });
});

shoppingRouter.post('/seller/shop', requireAuth, (req, res) => {
  const existing = get('SELECT * FROM shops WHERE owner_id=?', req.user.id);
  const name = str(req.body?.name, { max: 120, field: 'name', required: true });
  if (existing) {
    run(
      "UPDATE shops SET name=?, description=?, address=?, logo_url=?, cover_url=?, updated_at=datetime('now') WHERE id=?",
      name,
      str(req.body?.description, { max: 1000 }) || '',
      str(req.body?.address, { max: 300 }) || '',
      str(req.body?.logo_url, { max: 500 }) || null,
      str(req.body?.cover_url, { max: 500 }) || null,
      existing.id
    );
    return ok(res, { shop: get('SELECT * FROM shops WHERE id=?', existing.id) });
  }
  const id = run(
    "INSERT INTO shops(owner_id, name, slug, description, address, logo_url, cover_url, status) VALUES(?,?,?,?,?,?,?,'active')",
    req.user.id,
    name,
    `shop-${req.user.id.slice(0, 8)}`,
    str(req.body?.description, { max: 1000 }) || '',
    str(req.body?.address, { max: 300 }) || '',
    str(req.body?.logo_url, { max: 500 }) || null,
    str(req.body?.cover_url, { max: 500 }) || null
  ).lastInsertRowid;
  if (!get("SELECT 1 AS x FROM user_roles WHERE user_id=? AND role_key='seller'", req.user.id)) {
    run("INSERT INTO user_roles(user_id, role_key, status, approved_at) VALUES(?, 'seller', 'approved', datetime('now'))", req.user.id);
  }
  return ok(res, { shop: get('SELECT * FROM shops WHERE id=?', id) }, 201);
});

shoppingRouter.get('/seller/products', requireAuth, (req, res) => {
  return ok(res, {
    items: all('SELECT * FROM products WHERE seller_id=? ORDER BY id DESC', req.user.id).map((row) => ({
      ...row,
      images: parseJsonField(row.images, []),
    })),
  });
});

shoppingRouter.post('/seller/products', requireAuth, (req, res) => {
  const shop = get('SELECT * FROM shops WHERE owner_id=?', req.user.id);
  if (!shop) throw new HttpError(400, 'shop_required');
  const title = str(req.body?.title, { max: 160, field: 'title', required: true });
  const price = intOr(req.body?.price, 0, { min: 0, max: 100000000 });
  if (price <= 0) throw new HttpError(400, 'invalid_price');
  const category = get('SELECT id FROM categories WHERE id=? AND module_key=?', req.body?.category_id, 'shopping');
  if (!category) throw new HttpError(400, 'invalid_category');
  const id = run(
    `INSERT INTO products(shop_id, seller_id, category_id, title, slug, description, price, sale_price, stock_qty, brand,
       image_url, images, delivery_fee, status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'active')`,
    shop.id,
    req.user.id,
    category.id,
    title,
    `p-${Date.now().toString(36)}`,
    str(req.body?.description, { max: 4000 }) || '',
    price,
    req.body?.sale_price ? intOr(req.body.sale_price, 0, { min: 0, max: 100000000 }) : null,
    intOr(req.body?.stock_qty, 0, { min: 0, max: 100000 }),
    str(req.body?.brand, { max: 80 }) || null,
    str(req.body?.image_url, { max: 500 }) || null,
    JSON.stringify(Array.isArray(req.body?.images) ? req.body.images.slice(0, 6) : []),
    intOr(req.body?.delivery_fee, 0, { min: 0, max: 100000 })
  ).lastInsertRowid;
  return ok(res, { product: get('SELECT * FROM products WHERE id=?', id) }, 201);
});

shoppingRouter.patch('/seller/products/:id', requireAuth, (req, res) => {
  const product = get('SELECT * FROM products WHERE id=? AND seller_id=?', req.params.id, req.user.id);
  if (!product) throw new HttpError(404, 'product_not_found');
  const patch = {};
  if (req.body?.title !== undefined) patch.title = str(req.body.title, { max: 160, field: 'title', required: true });
  if (req.body?.description !== undefined) patch.description = str(req.body.description, { max: 4000 });
  if (req.body?.price !== undefined) patch.price = intOr(req.body.price, product.price, { min: 1, max: 100000000 });
  if (req.body?.sale_price !== undefined) patch.sale_price = req.body.sale_price ? intOr(req.body.sale_price, 0, { min: 0 }) : null;
  if (req.body?.stock_qty !== undefined) patch.stock_qty = intOr(req.body.stock_qty, product.stock_qty, { min: 0, max: 100000 });
  if (req.body?.status !== undefined) patch.status = oneOf(req.body.status, ['active', 'inactive', 'suspended'], 'status');
  const keys = Object.keys(patch);
  if (keys.length) {
    run(
      `UPDATE products SET ${keys.map((key) => `${key}=?`).join(', ')}, updated_at=datetime('now') WHERE id=?`,
      ...keys.map((key) => patch[key]),
      product.id
    );
  }
  return ok(res, { product: get('SELECT * FROM products WHERE id=?', product.id) });
});

/* ----------------------------------------------------------------- reviews */

shoppingRouter.post('/reviews', requireAuth, rateLimit('review', { limit: 20, windowSeconds: 3600 }), (req, res) => {
  const targetType = oneOf(req.body?.target_type, ['product', 'service', 'listing', 'provider'], 'target_type');
  const targetId = str(req.body?.target_id, { max: 64, field: 'target_id', required: true });
  const rating = intOr(req.body?.rating, 0, { min: 1, max: 5 });
  if (rating < 1) throw new HttpError(400, 'invalid_rating');
  if (get('SELECT 1 AS x FROM reviews WHERE user_id=? AND target_type=? AND target_id=?', req.user.id, targetType, targetId)) {
    throw new HttpError(409, 'already_reviewed');
  }
  const id = run(
    `INSERT INTO reviews(user_id, target_type, target_id, rating, comment) VALUES(?,?,?,?,?)`,
    req.user.id,
    targetType,
    targetId,
    rating,
    str(req.body?.comment, { max: 1000 }) || ''
  ).lastInsertRowid;
  if (targetType === 'product' || targetType === 'service') {
    const table = targetType === 'product' ? 'products' : 'services';
    const agg = get(`SELECT AVG(rating) AS avg, COUNT(*) AS c FROM reviews WHERE target_type=? AND target_id=? AND status='visible'`, targetType, targetId);
    run(`UPDATE ${table} SET rating=?, rating_count=? WHERE id=?`, Number(agg.avg || 0), agg.c, targetId);
  }
  return ok(res, { review: get('SELECT * FROM reviews WHERE id=?', id) }, 201);
});
