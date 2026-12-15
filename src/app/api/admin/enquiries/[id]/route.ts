
import { NextResponse } from "next/server";
import { pool } from "@/shared/services/db";

type Context = {
  params: {
    id: string;
  };
};

export async function PUT(request: Request, { params }: Context) {
  try {
    const id = Number(params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid enquiry ID" }, { status: 400 });
    }

    const body = await request.json();

    const {
      name,
      phone,
      email = "",
      course,
      source = "Instagram",
      assigned = "",
      status = "New",
      date,
      followUp = null,
      notes = "",
    } = body;

    if (!name?.trim() || !phone?.trim() || !course?.trim() || !date) {
      return NextResponse.json(
        { error: "Name, phone, course and date are required" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE enquiries
       SET name = $1, phone = $2, email = $3, course = $4,
           source = $5, assigned = $6, status = $7, date = $8,
           follow_up = $9, notes = $10, updated_at = NOW()
       WHERE id = $11
       RETURNING id, name, phone, email, course, source, assigned, status,
         TO_CHAR(date, 'YYYY-MM-DD') AS date,
         TO_CHAR(follow_up, 'YYYY-MM-DD') AS "followUp", notes`,
      [
        name.trim(), phone.trim(), email, course, source, assigned,
        status, date, followUp || null, notes, id,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error("PUT enquiry error:", error);
    return NextResponse.json({ error: "Unable to update enquiry" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const id = Number(params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid enquiry ID" }, { status: 400 });
    }

    const result = await pool.query(
      "DELETE FROM enquiries WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE enquiry error:", error);
    return NextResponse.json({ error: "Unable to delete enquiry" }, { status: 500 });
  }
}
