
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { pool } from "@/shared/services/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        id,
        name,
        contact,
        email,
        address
      FROM inventory_suppliers
      ORDER BY created_at DESC
    `);

    return NextResponse.json({
      success: true,
      suppliers: result.rows,
    });
  } catch (error) {
    console.error("GET SUPPLIERS ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to fetch suppliers" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { success: false, message: "Supplier name is required" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
        INSERT INTO inventory_suppliers (
          id, name, contact, email, address,
          created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        RETURNING id, name, contact, email, address
      `,
      [
        randomUUID(),
        body.name.trim(),
        body.contact || "",
        body.email || "",
        body.address || "",
      ]
    );

    return NextResponse.json(
      { success: true, supplier: result.rows[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE SUPPLIER ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to create supplier" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();

    if (!body.id) {
      return NextResponse.json(
        { success: false, message: "Supplier ID is required" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `DELETE FROM inventory_suppliers WHERE id = $1 RETURNING id`,
      [body.id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Supplier not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE SUPPLIER ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to delete supplier" },
      { status: 500 }
    );
  }
}
