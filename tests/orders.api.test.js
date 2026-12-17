const {
  api,
  makeUser,
  makeCategory,
  makeProduct,
  Order,
  OrderItem,
  Product,
} = require("./api.helpers");

describe("Orders API", () => {
  test("POST /api/orders создаёт заказ, уменьшает stock и считает totalAmount", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category, { price: 100, stock: 10 });

    const res = await api()
      .post("/api/orders")
      .send({
        userId: user.id,
        items: [{ productId: product.id, quantity: 3 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("pending");
    expect(Number(res.body.data.totalAmount)).toBe(300);
    expect(res.body.data.items).toHaveLength(1);

    const freshProduct = await Product.findByPk(product.id);
    expect(freshProduct.stock).toBe(7);
  });

  test("POST /api/orders с несуществующим userId возвращает 400 и не создаёт заказ", async () => {
    const category = await makeCategory();
    const product = await makeProduct(category);

    const res = await api()
      .post("/api/orders")
      .send({
        userId: 99999,
        items: [{ productId: product.id, quantity: 1 }],
      });

    expect(res.status).toBe(400);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
  });

  test("POST /api/orders с несуществующим productId возвращает 400 и откатывает", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category, { stock: 10 });

    const res = await api()
      .post("/api/orders")
      .send({
        userId: user.id,
        items: [
          { productId: product.id, quantity: 2 },
          { productId: 99999, quantity: 1 },
        ],
      });

    expect(res.status).toBe(400);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);

    const freshProduct = await Product.findByPk(product.id);
    expect(freshProduct.stock).toBe(10);
  });

  test("GET /api/orders/:id возвращает заказ с пользователем, позициями и товарами", async () => {
    const user = await makeUser({ email: "order-user@example.com" });
    const category = await makeCategory();
    const product = await makeProduct(category, {
      name: "Ноутбук",
      sku: "NB-1",
    });

    const created = await api()
      .post("/api/orders")
      .send({
        userId: user.id,
        items: [{ productId: product.id, quantity: 1 }],
      });

    const res = await api().get(`/api/orders/${created.body.data.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe("order-user@example.com");
    expect(res.body.data.items[0].product.sku).toBe("NB-1");
    expect(res.body.data.items[0].product.name).toBe("Ноутбук");
  });

  test("DELETE /api/orders/:id возвращает 204 и каскадно удаляет позиции", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);

    const created = await api()
      .post("/api/orders")
      .send({
        userId: user.id,
        items: [{ productId: product.id, quantity: 1 }],
      });

    const res = await api().delete(`/api/orders/${created.body.data.id}`);
    expect(res.status).toBe(204);

    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
    expect(await Product.count()).toBe(1);
  });

  test("POST /api/orders без userId возвращает 400", async () => {
    const category = await makeCategory();
    const product = await makeProduct(category);

    const res = await api()
      .post("/api/orders")
      .send({
        items: [{ productId: product.id, quantity: 1 }],
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("POST /api/orders не изменяет stock, если заказ не создан", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category, { stock: 5 });

    const res = await api()
      .post("/api/orders")
      .send({
        userId: user.id,
        items: [{ productId: product.id, quantity: 10 }],
      });

    expect(res.status).toBe(400);
    expect(await Order.count()).toBe(0);

    const freshProduct = await Product.findByPk(product.id);
    expect(freshProduct.stock).toBe(5);
  });
});
