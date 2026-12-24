// Removes everything tmp-demo.ts created (ids starting with "demo-").
import { prisma } from "../src/client.js";

const orders = await prisma.order.deleteMany({ where: { id: { startsWith: "demo-order-" } } });
const products = await prisma.product.deleteMany({ where: { id: { startsWith: "demo-prd-" } } });
const shops = await prisma.shop.deleteMany({ where: { id: { startsWith: "demo-shop-" } } }); // aisles cascade
console.log(`supprimé : ${shops.count} épiceries, ${products.count} produits, ${orders.count} commandes`);
await prisma.$disconnect();
