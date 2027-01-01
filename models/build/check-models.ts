import { checkInventory } from "./inventory/check-inventory.ts";

// Папку моделей называет команда из package.json.
const [root = "models"] = process.argv.slice(2);
const problems = checkInventory(root);
process.stdout.write(
  problems.length > 0 ? `${problems.join("\n")}\n` : "Опись совпадает с моделями\n",
);
if (problems.length > 0) process.exitCode = 1;
