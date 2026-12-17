const { api, makeCategory, makeProduct } = require("./api.helpers");

describe("Products API", () => {
  test("GET /api/products?active=false возвращает только неактивные товары", async () => {
    const category = await makeCategory();
    await makeProduct(category, { active: true, sku: "ACT-1" });
    await makeProduct(category, { active: false, sku: "INACT-1" });

    const res = await api().get("/api/products?active=false");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].active).toBe(false);
  });

  test("GET /api/products?category=slug возвращает только товары категории", async () => {
    const cat1 = await makeCategory({ name: "Книги", slug: "books" });
    const cat2 = await makeCategory({
      name: "Электроника",
      slug: "electronics",
    });
    await makeProduct(cat1, { sku: "BOOK-1" });
    await makeProduct(cat1, { sku: "BOOK-2" });
    await makeProduct(cat2, { sku: "PHONE-1" });

    const res = await api().get("/api/products?category=books");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].category).toBeTruthy();
    expect(res.body.data[0].category.slug).toBe("books");
  });

  test("GET /api/products/:id возвращает товар с вложенной категорией", async () => {
    const category = await makeCategory({ name: "Книги", slug: "books" });
    const product = await makeProduct(category, { name: "Роман" });

    const res = await api().get(`/api/products/${product.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.category.name).toBe("Книги");
  });

  test("GET /api/products/:id возвращает 404 для несуществующего id", async () => {
    const res = await api().get("/api/products/99999");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test("POST /api/products возвращает 409 при дубликате SKU", async () => {
    const category = await makeCategory();
    await api().post("/api/products").send({
      name: "Товар 1",
      sku: "DUP-SKU",
      price: 100,
      stock: 10,
      categoryId: category.id,
    });

    const res = await api().post("/api/products").send({
      name: "Товар 2",
      sku: "DUP-SKU",
      price: 200,
      stock: 5,
      categoryId: category.id,
    });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });
});
