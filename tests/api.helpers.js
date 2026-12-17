const request = require("supertest");
const app = require("../src/app");
const { User, Category, Product, Order, OrderItem } = require("../src/models");

const api = () => request(app);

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

module.exports = {
  api,
  makeUser,
  makeCategory,
  makeProduct,
  makeOrder,
  User,
  Category,
  Product,
  Order,
  OrderItem,
};
