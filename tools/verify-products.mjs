import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const products = [
  {
    name: "Zero-Capital Income Ops Kit",
    directory: "products/zero-capital-income-ops-kit",
    archive: "products/zero-capital-income-ops-kit.zip",
    requiredFiles: [
      "README.md",
      "quickstart.md",
      "opportunity-scorecard.md",
      "platform-due-diligence-checklist.md",
      "experiment-log-template.md",
      "daily-operating-loop.md",
      "sample-completed-scorecard.md",
      "marketplace-listing-copy.md",
    ],
  },
];

const errors = [];

for (const product of products) {
  for (const file of product.requiredFiles) {
    const filePath = path.join(product.directory, file);
    try {
      const content = await readFile(filePath, "utf8");
      if (content.trim().length < 100) {
        errors.push(`${product.name}: ${filePath} is too short to be useful`);
      }
    } catch {
      errors.push(`${product.name}: missing ${filePath}`);
    }
  }

  try {
    await access(product.archive);
    const archiveStat = await stat(product.archive);
    if (archiveStat.size < 1_000) {
      errors.push(`${product.name}: ${product.archive} is unexpectedly small`);
    }
  } catch {
    errors.push(`${product.name}: missing ${product.archive}`);
  }
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

await mkdir(path.resolve("research"), { recursive: true });
await writeFile(path.resolve("research/product-verification.json"), `${JSON.stringify({
  generated_at: new Date().toISOString(),
  products: products.map((product) => ({
    name: product.name,
    status: "verified",
    directory: product.directory,
    archive: product.archive,
    required_files: product.requiredFiles.length,
  })),
}, null, 2)}\n`);

console.log(`Verified ${products.length} product package`);
