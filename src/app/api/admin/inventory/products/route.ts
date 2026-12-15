import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { pool, tx } from "@/shared/services/db";

export async function GET() {
  try {
    const [productResult, movementResult] = await Promise.all([
      pool.query(`
        SELECT
          id, name, sku, barcode, category, brand, description,
          supplier_id AS "supplierId",
          quantity,
          minimum_stock AS "minimumStock",
          purchase_price AS "purchasePrice",
          selling_price AS "sellingPrice",
          manufacturing_date AS "manufacturingDate",
          expiry_date AS "expiryDate",
          unit,
          created_at AS "createdAt"
        FROM inventory_products
        ORDER BY created_at DESC
      `),
      pool.query(`
        SELECT
          m.id,
          m.product_id AS "productId",
          p.name AS "productName",
          m.type,
          m.quantity,
          m.date,
          m.note
        FROM inventory_stock_movements m
        JOIN inventory_products p ON p.id = m.product_id
        ORDER BY m.date DESC
      `),
    ]);

    return NextResponse.json({
      success: true,
      products: productResult.rows,
      movements: movementResult.rows,
    });
  } catch (error) {
    console.error("GET INVENTORY ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Unable to fetch inventory" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      typeof body.sku !== "string" ||
      !body.sku.trim()
    ) {
      return NextResponse.json(
        { success: false, message: "Product name and SKU are required" },
        { status: 400 }
      );
    }

    const quantity = Number(body.quantity ?? 0);
    const minimumStock = Number(body.minimumStock ?? 0);
    const purchasePrice = Number(body.purchasePrice ?? 0);
    const sellingPrice = Number(body.sellingPrice ?? 0);

    if (
      ![quantity, minimumStock, purchasePrice, sellingPrice].every(Number.isFinite) ||
      quantity < 0 ||
      minimumStock < 0 ||
      purchasePrice < 0 ||
      sellingPrice < 0
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid quantity or price" },
        { status: 400 }
      );
    }

    const id = randomUUID();
    const supplierId = body.supplierId || null;

    const product = await tx(async (client) => {
      const result = await client.query(
        `
          INSERT INTO inventory_products (
            id, name, sku, barcode, category, brand, description,
            supplier_id, quantity, minimum_stock,
            purchase_price, selling_price,
            manufacturing_date, expiry_date, unit,
            created_at, updated_at
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11, $12, $13, $14, $15,
            NOW(), NOW()
          )
          RETURNING
            id, name, sku, barcode, category, brand, description,
            supplier_id AS "supplierId",
            quantity,
            minimum_stock AS "minimumStock",
            purchase_price AS "purchasePrice",
            selling_price AS "sellingPrice",
            manufacturing_date AS "manufacturingDate",
            expiry_date AS "expiryDate",
            unit,
            created_at AS "createdAt"
        `,
        [
          id,
          body.name.trim(),
          body.sku.trim(),
          body.barcode || "",
          body.category || "Salon Supplies",
          body.brand || "",
          body.description || "",
          supplierId,
          quantity,
          minimumStock,
          purchasePrice,
          sellingPrice,
          body.manufacturingDate || null,
          body.expiryDate || null,
          body.unit || "pcs",
        ]
      );

      if (quantity > 0) {
        await client.query(
          `
            INSERT INTO inventory_stock_movements (
              id, product_id, type, quantity, note, date, created_at
            )
            VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
          `,
          [
            randomUUID(),
            id,
            "Stock In",
            quantity,
            "Initial product stock",
          ]
        );
      }

      return result.rows[0];
    });

    return NextResponse.json(
      { success: true, product },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("CREATE PRODUCT ERROR:", error);

    if (error?.code === "23505") {
      return NextResponse.json(
        { success: false, message: "This SKU already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Unable to create product. Check the server logs." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();

    if (!body.id || !body.name?.trim() || !body.sku?.trim()) {
      return NextResponse.json(
        { success: false, message: "Product ID, name and SKU are required" },
        { status: 400 }
      );
    }

    const quantity = Number(body.quantity ?? 0);
    const minimumStock = Number(body.minimumStock ?? 0);
    const purchasePrice = Number(body.purchasePrice ?? 0);
    const sellingPrice = Number(body.sellingPrice ?? 0);

    if (
      ![quantity, minimumStock, purchasePrice, sellingPrice].every(Number.isFinite) ||
      quantity < 0 ||
      minimumStock < 0 ||
      purchasePrice < 0 ||
      sellingPrice < 0
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid quantity or price" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
        UPDATE inventory_products
        SET
          name = $2,
          sku = $3,
          barcode = $4,
          category = $5,
          brand = $6,
          description = $7,
          supplier_id = $8,
          quantity = $9,
          minimum_stock = $10,
          purchase_price = $11,
          selling_price = $12,
          manufacturing_date = $13,
          expiry_date = $14,
          unit = $15,
          updated_at = NOW()
        WHERE id = $1
        RETURNING
          id, name, sku, barcode, category, brand, description,
          supplier_id AS "supplierId",
          quantity,
          minimum_stock AS "minimumStock",
          purchase_price AS "purchasePrice",
          selling_price AS "sellingPrice",
          manufacturing_date AS "manufacturingDate",
          expiry_date AS "expiryDate",
          unit,
          created_at AS "createdAt"
      `,
      [
        body.id,
        body.name.trim(),
        body.sku.trim(),
        body.barcode || "",
        body.category || "Salon Supplies",
        body.brand || "",
        body.description || "",
        body.supplierId || null,
        quantity,
        minimumStock,
        purchasePrice,
        sellingPrice,
        body.manufacturingDate || null,
        body.expiryDate || null,
        body.unit || "pcs",
      ]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      product: result.rows[0],
    });
  } catch (error: any) {
    console.error("UPDATE PRODUCT ERROR:", error);

    if (error?.code === "23505") {
      return NextResponse.json(
        { success: false, message: "This SKU already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Unable to update product" },
      { status: 500 }
    );
  }
}
