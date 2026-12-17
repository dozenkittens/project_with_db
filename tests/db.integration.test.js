const {
  sequelize,
  User,
  Category,
  Product,
  Order,
  OrderItem,
} = require("../src/models");

const makeUser = (overrides = {}) =>
  User.create({
    name: "Иван Иванов",
    email: `user${Date.now()}${Math.random()}@example.com`,
    ...overrides,
  });

const makeCategory = (overrides = {}) =>
  Category.create({
    name: `Категория ${Date.now()}${Math.random()}`,
    slug: `category-${Date.now()}-${Math.random()}`,
    ...overrides,
  });

const makeProduct = async (category, overrides = {}) =>
  Product.create({
    name: "Тестовый товар",
    sku: `SKU-${Date.now()}-${Math.random()}`,
    price: 100,
    stock: 20,
    categoryId: category.id,
    ...overrides,
  });

const makeOrder = (user, overrides = {}) =>
  Order.create({ userId: user.id, ...overrides });

describe("Уровень 1. Ограничения моделей", () => {
  test("1. создаёт пользователя с валидными данными и ролью customer по умолчанию", async () => {
    const user = await makeUser({ email: "valid@example.com" });
    expect(user.id).toBeTruthy();
    expect(user.role).toBe("customer");
  });

  test("2. отклоняет создание пользователя с невалидным email", async () => {
    await expect(makeUser({ email: "не-email" })).rejects.toHaveProperty(
      "name",
      "SequelizeValidationError",
    );
  });

  test("3. отклоняет создание пользователя с дублирующимся email", async () => {
    await makeUser({ email: "duplicate@example.com" });
    await expect(
      makeUser({ email: "duplicate@example.com" }),
    ).rejects.toHaveProperty("name", "SequelizeUniqueConstraintError");
  });

  test("4. уникальность slug и name категории независимо", async () => {
    await Category.create({ name: "Книги", slug: "books" });

    await expect(
      Category.create({ name: "Другая категория", slug: "books" }),
    ).rejects.toHaveProperty("name", "SequelizeUniqueConstraintError");

    await expect(
      Category.create({ name: "Книги", slug: "other-books" }),
    ).rejects.toHaveProperty("name", "SequelizeUniqueConstraintError");
  });

  test("5. отклоняет продукт с отрицательной ценой", async () => {
    const category = await makeCategory();
    await expect(makeProduct(category, { price: -10 })).rejects.toHaveProperty(
      "name",
      "SequelizeValidationError",
    );
  });

  test("6. отклоняет продукт с отрицательным stock", async () => {
    const category = await makeCategory();
    await expect(makeProduct(category, { stock: -5 })).rejects.toHaveProperty(
      "name",
      "SequelizeValidationError",
    );
  });

  test("7. создаёт продукт с валидной категорией и связывает их", async () => {
    const category = await makeCategory();
    const product = await makeProduct(category);
    expect(product.categoryId).toBe(category.id);
  });

  test("8. отклоняет продукт с несуществующим categoryId", async () => {
    await expect(
      Product.create({
        name: "Товар без категории",
        sku: "NO-CATEGORY-1",
        price: 100,
        stock: 5,
        categoryId: 9999,
      }),
    ).rejects.toHaveProperty("name", "SequelizeForeignKeyConstraintError");
  });

  test("9. отклоняет OrderItem с quantity = 0", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order = await makeOrder(user);

    await expect(
      OrderItem.create({
        orderId: order.id,
        productId: product.id,
        quantity: 0,
        unitPrice: 100,
      }),
    ).rejects.toHaveProperty("name", "SequelizeValidationError");
  });

  test("10. отклоняет OrderItem с несуществующим productId", async () => {
    const user = await makeUser();
    const order = await makeOrder(user);

    await expect(
      OrderItem.create({
        orderId: order.id,
        productId: 9999,
        quantity: 1,
        unitPrice: 100,
      }),
    ).rejects.toHaveProperty("name", "SequelizeForeignKeyConstraintError");
  });
});

describe("Уровень 2. Каскады (CASCADE)", () => {
  test("11. удаление пользователя каскадно удаляет его заказы", async () => {
    const user = await makeUser();
    await makeOrder(user);
    await makeOrder(user);

    await user.destroy();
    expect(await Order.count({ where: { userId: user.id } })).toBe(0);
  });

  test("12. удаление пользователя каскадно удаляет заказы и их позиции", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order = await makeOrder(user);

    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity: 1,
      unitPrice: 100,
    });
    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity: 2,
      unitPrice: 100,
    });

    await user.destroy();
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
  });

  test("13. удаление заказа каскадно удаляет только его позиции", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order = await makeOrder(user);
    const otherOrder = await makeOrder(user);

    for (let i = 0; i < 3; i++) {
      await OrderItem.create({
        orderId: order.id,
        productId: product.id,
        quantity: 1,
        unitPrice: 100,
      });
    }
    await OrderItem.create({
      orderId: otherOrder.id,
      productId: product.id,
      quantity: 1,
      unitPrice: 100,
    });

    await order.destroy();
    expect(await OrderItem.count({ where: { orderId: order.id } })).toBe(0);
    expect(await OrderItem.count({ where: { orderId: otherOrder.id } })).toBe(
      1,
    );
  });

  test("14. удаление пользователя не затрагивает товары и категории", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    await makeProduct(category);

    const productsBefore = await Product.count();
    const categoriesBefore = await Category.count();

    await user.destroy();

    expect(await Product.count()).toBe(productsBefore);
    expect(await Category.count()).toBe(categoriesBefore);
  });

  test("15. удаление заказа одного пользователя не затрагивает заказы другого", async () => {
    const user1 = await makeUser({ email: "first@example.com" });
    const user2 = await makeUser({ email: "second@example.com" });
    const order1 = await makeOrder(user1);
    const order2 = await makeOrder(user2);

    await order1.destroy();

    expect(await Order.count({ where: { userId: user1.id } })).toBe(0);
    expect(await Order.count({ where: { userId: user2.id } })).toBe(1);
    expect(await Order.findByPk(order2.id)).not.toBeNull();
  });
});

describe("Уровень 3. Ограничения RESTRICT", () => {
  test("16. нельзя удалить категорию, в которой есть товары", async () => {
    const category = await makeCategory();
    await makeProduct(category);

    await expect(category.destroy()).rejects.toHaveProperty(
      "name",
      "SequelizeForeignKeyConstraintError",
    );
  });

  test("17. можно удалить категорию после удаления всех её товаров", async () => {
    const category = await makeCategory();
    const product = await makeProduct(category);

    await product.destroy();
    await category.destroy();

    expect(await Category.count()).toBe(0);
  });

  test("18. нельзя удалить товар, который присутствует в заказе", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order = await makeOrder(user);

    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity: 1,
      unitPrice: 100,
    });

    await expect(product.destroy()).rejects.toHaveProperty(
      "name",
      "SequelizeForeignKeyConstraintError",
    );
  });

  test("19. можно удалить товар, который не входит ни в один заказ", async () => {
    const category = await makeCategory();
    const product = await makeProduct(category);

    await product.destroy();
    expect(await Product.count()).toBe(0);
  });

  test("20. удаление заказа снимает RESTRICT с товара", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order = await makeOrder(user);

    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity: 1,
      unitPrice: 100,
    });

    await order.destroy();
    await product.destroy();

    expect(await Product.count()).toBe(0);
  });
});

describe("Уровень 4. Ассоциации и агрегаты", () => {
  test("21. Order.findAll с include items и product возвращает структуру заказа", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category, { name: "Ноутбук" });
    const order = await makeOrder(user);

    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity: 3,
      unitPrice: 100,
    });

    const orders = await Order.findAll({
      where: { id: order.id },
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [{ model: Product, as: "product" }],
        },
      ],
    });

    expect(orders[0].items[0].product.name).toBe("Ноутбук");
    expect(orders[0].items[0].quantity).toBe(3);
  });

  test("22. User.findByPk с include orders и вложенными items возвращает заказы пользователя", async () => {
    const user = await makeUser();
    const category = await makeCategory();
    const product = await makeProduct(category);
    const order1 = await makeOrder(user);
    const order2 = await makeOrder(user);

    await OrderItem.create({
      orderId: order1.id,
      productId: product.id,
      quantity: 1,
      unitPrice: 100,
    });
    await OrderItem.create({
      orderId: order2.id,
      productId: product.id,
      quantity: 2,
      unitPrice: 100,
    });

    const foundUser = await User.findByPk(user.id, {
      include: [
        {
          model: Order,
          as: "orders",
          include: [{ model: OrderItem, as: "items" }],
        },
      ],
    });

    expect(foundUser.orders).toHaveLength(2);
    expect(foundUser.orders[0].items.length).toBeGreaterThan(0);
  });

  test("23. Product.findAll с include category и where по slug возвращает товары категории", async () => {
    const category1 = await makeCategory({ name: "Книги", slug: "books" });
    const category2 = await makeCategory({
      name: "Электроника",
      slug: "electronics",
    });
    await makeProduct(category1, { name: "Роман", sku: "BOOK-1" });
    await makeProduct(category2, { name: "Телефон", sku: "PHONE-1" });

    const products = await Product.findAll({
      include: [
        {
          model: Category,
          as: "category",
          where: { slug: "books" },
        },
      ],
    });

    expect(products).toHaveLength(1);
    expect(products[0].category.slug).toBe("books");
    expect(products[0].name).toBe("Роман");
  });

  test("24. Product.findAll с active: false возвращает только неактивные товары", async () => {
    const category = await makeCategory();
    await makeProduct(category, {
      name: "Активный товар",
      sku: "ACTIVE-1",
      active: true,
    });
    await makeProduct(category, {
      name: "Неактивный товар",
      sku: "INACTIVE-1",
      active: false,
    });

    const products = await Product.findAll({ where: { active: false } });

    expect(products).toHaveLength(1);
    expect(products[0].name).toBe("Неактивный товар");
    expect(products[0].active).toBe(false);
  });
});
