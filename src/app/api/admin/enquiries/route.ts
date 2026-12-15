
import { NextResponse } from "next/server";
import { pool } from "@/shared/services/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        id,
        name,
        phone,
        email,
        course,
        source,
        assigned,
        status,
        TO_CHAR(date, 'YYYY-MM-DD') AS date,
        TO_CHAR(follow_up, 'YYYY-MM-DD') AS "followUp",
        notes
      FROM enquiries
      ORDER BY id DESC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("GET enquiries error:", error);
    return NextResponse.json(
      { error: "Unable to fetch enquiries" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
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

    if (!name?.trim() || !phone?.trim() || !course?.trim()) {
      return NextResponse.json(
        { error: "Name, phone and course are required" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
        INSERT INTO enquiries
          (name, phone, email, course, source, assigned, status, date, follow_up, notes)
        VALUES
          ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING
          id, name, phone, email, course, source, assigned, status,
          TO_CHAR(date, 'YYYY-MM-DD') AS date,
          TO_CHAR(follow_up, 'YYYY-MM-DD') AS "followUp",
          notes
      `,
      [
        name.trim(),
        phone.trim(),
        email,
        course,
        source,
        assigned,
        status,
        date || new Date().toISOString().slice(0, 10),
        followUp || null,
        notes,
      ]
    );

    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (error) {
    console.error("POST enquiry error:", error);
    return NextResponse.json(
      { error: "Unable to save enquiry" },
      { status: 500 }
    );
  }
}
