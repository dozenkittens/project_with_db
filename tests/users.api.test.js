const {
  api,
  makeUser,
  makeCategory,
  makeProduct,
  makeOrder,
  User,
  Order,
  OrderItem,
} = require("./api.helpers");

describe("Users API", () => {
  test("POST /api/users по умолчанию присваивает роль customer", async () => {
    const res = await api().post("/api/users").send({
      name: "Иван",
      email: "default-role@example.com",
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe("customer");
  });

  test("POST /api/users сохраняет явно заданную роль admin", async () => {
    const res = await api().post("/api/users").send({
      name: "Админ",
      email: "admin-role@example.com",
      role: "admin",
    });
    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe("admin");
  });

  test("GET /api/users/:id возвращает пользователя с заказами и позициями", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order = await makeOrder(user);
    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity: 2,
      unitPrice: 100,
    });

    const res = await api().get(`/api/users/${user.id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.orders)).toBe(true);
    expect(res.body.data.orders.length).toBe(1);
    expect(res.body.data.orders[0].items.length).toBe(1);
    expect(res.body.data.orders[0].items[0].quantity).toBe(2);
  });

  test("GET /api/users/:id возвращает 404 для несуществующего id", async () => {
    const res = await api().get("/api/users/99999");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test("DELETE /api/users/:id возвращает 204 и реально удаляет запись", async () => {
    const user = await makeUser();
    const res = await api().delete(`/api/users/${user.id}`);
    expect(res.status).toBe(204);

    const found = await User.findByPk(user.id);
    expect(found).toBeNull();
  });
});
