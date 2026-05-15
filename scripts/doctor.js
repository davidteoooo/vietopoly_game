const node = process.versions.node;
const major = Number(node.split('.')[0]);
console.log(`Node.js: ${node}`);
if (major < 16) {
  console.error('Cần Node.js >= 16.14. Khuyến nghị Node.js 20 LTS.');
  process.exit(1);
}
console.log('OK: Node.js version đủ để chạy source tương thích npm 8.');
console.log('Nếu npm install lỗi cache, chạy: rm -rf node_modules package-lock.json apps/*/node_modules packages/*/node_modules && npm cache verify && npm install');
