const { api, makeCategory, makeProduct, Category } = require("./api.helpers");

describe("Categories API", () => {
  test("POST /api/categories создаёт категорию и возвращает 201 с data", async () => {
    const res = await api().post("/api/categories").send({
      name: "Книги",
      slug: "books",
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBeTruthy();
    expect(res.body.data.slug).toBe("books");
  });

  test("POST /api/categories возвращает 409 при дубликате slug", async () => {
    await api().post("/api/categories").send({ name: "Книги", slug: "books" });
    const res = await api().post("/api/categories").send({
      name: "Другая категория",
      slug: "books",
    });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test("DELETE /api/categories/:id возвращает 404 для несуществующего id", async () => {
    const res = await api().delete("/api/categories/99999");
    expect(res.status).toBe(404);
  });

  test("DELETE /api/categories/:id возвращает 409, если в категории есть товары", async () => {
    const category = await makeCategory();
    await makeProduct(category);

    const res = await api().delete(`/api/categories/${category.id}`);
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);

    const stillThere = await Category.findByPk(category.id);
    expect(stillThere).not.toBeNull();
  });
});
