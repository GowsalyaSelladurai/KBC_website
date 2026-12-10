-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('student', 'admin');

-- CreateEnum
CREATE TYPE "admin_role" AS ENUM ('super_admin', 'admin');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('pending', 'active', 'disabled');

-- CreateEnum
CREATE TYPE "course_status" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "video_status" AS ENUM ('not_uploaded', 'processing', 'ready', 'failed');

-- CreateEnum
CREATE TYPE "enrollment_source" AS ENUM ('online', 'staff');

-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('pending', 'paid', 'failed');

-- CreateEnum
CREATE TYPE "payment_provider" AS ENUM ('mock', 'razorpay', 'offline');

-- CreateEnum
CREATE TYPE "otp_purpose" AS ENUM ('activation', 'password_reset');

-- CreateEnum
CREATE TYPE "otp_channel" AS ENUM ('sms', 'email');

-- CreateEnum
CREATE TYPE "enrollment_request_status" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "payment_verification_status" AS ENUM ('pending', 'verified', 'rejected');

-- CreateEnum
CREATE TYPE "LiveClassFrequency" AS ENUM ('ONE_TIME', 'WEEKLY', 'MONTHLY_TWICE', 'CUSTOM_DAYS');

-- CreateEnum
CREATE TYPE "LiveSessionStatus" AS ENUM ('SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LiveCaptureStatus" AS ENUM ('WARNING', 'PAUSED', 'RESUMED', 'REMOVED');

-- CreateEnum
CREATE TYPE "LiveRecordingStatus" AS ENUM ('PENDING', 'RECORDING', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "LiveRecordingVisibility" AS ENUM ('PRIVATE', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "LiveRecordingProvider" AS ENUM ('LIVEKIT_EGRESS', 'BUNNY_STREAM', 'OTHER');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "password_hash" TEXT,
    "role" "user_role" NOT NULL DEFAULT 'student',
    "admin_role" "admin_role",
    "session_id" TEXT,
    "status" "user_status" NOT NULL DEFAULT 'active',
    "phone_verified_at" TIMESTAMPTZ,
    "email_verified_at" TIMESTAMPTZ,
    "activated_at" TIMESTAMPTZ,
    "blocked_at" TIMESTAMPTZ,
    "blocked_by_id" INTEGER,
    "block_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" SERIAL NOT NULL,
    "course_code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "icon" TEXT NOT NULL DEFAULT '✨',
    "duration_days" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "course_status" NOT NULL DEFAULT 'draft',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_learning_points" (
    "id" SERIAL NOT NULL,
    "content" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "course_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_learning_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modules" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "course_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "videos" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 1,
    "duration_seconds" INTEGER,
    "duration_min" INTEGER,
    "is_preview" BOOLEAN NOT NULL DEFAULT false,
    "bunny_video_id" TEXT,
    "video_status" "video_status" NOT NULL DEFAULT 'not_uploaded',
    "pending_video_id" TEXT,
    "course_id" INTEGER,
    "module_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollments" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "course_id" INTEGER NOT NULL,
    "source" "enrollment_source" NOT NULL DEFAULT 'online',
    "payment_status" "payment_status" NOT NULL DEFAULT 'paid',
    "payment_ref" TEXT,
    "payment_id" INTEGER,
    "enrolled_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_progress" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "video_id" INTEGER NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "video_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_classes" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "frequency" TEXT NOT NULL DEFAULT 'Weekly',
    "meeting_url" TEXT,
    "course_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "live_classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recordings" (
    "id" SERIAL NOT NULL,
    "live_class_id" INTEGER,
    "title" TEXT NOT NULL,
    "video_url" TEXT,
    "course_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "recordings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveClassSeries" (
    "id" SERIAL NOT NULL,
    "publicId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "frequency" "LiveClassFrequency" NOT NULL DEFAULT 'ONE_TIME',
    "startsOn" TIMESTAMPTZ NOT NULL,
    "endsOn" TIMESTAMPTZ,
    "startTimeMinutes" INTEGER NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "weeklyDayOfWeek" INTEGER,
    "monthlyFirstDay" INTEGER,
    "monthlySecondDay" INTEGER,
    "customWeekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "courseId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LiveClassSeries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveSession" (
    "id" SERIAL NOT NULL,
    "publicId" TEXT NOT NULL,
    "seriesId" INTEGER,
    "title" TEXT NOT NULL,
    "scheduledAt" TIMESTAMPTZ NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "roomName" TEXT NOT NULL,
    "status" "LiveSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "startedAt" TIMESTAMPTZ,
    "endedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LiveSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveRecording" (
    "id" SERIAL NOT NULL,
    "sessionId" INTEGER,
    "title" TEXT NOT NULL,
    "status" "LiveRecordingStatus" NOT NULL DEFAULT 'PENDING',
    "visibility" "LiveRecordingVisibility" NOT NULL DEFAULT 'PRIVATE',
    "provider" "LiveRecordingProvider" NOT NULL DEFAULT 'LIVEKIT_EGRESS',
    "bunny_video_id" TEXT,
    "egressId" TEXT,
    "storageKey" TEXT,
    "fileSizeBytes" BIGINT,
    "durationSeconds" INTEGER,
    "mimeType" TEXT,
    "courseId" INTEGER,
    "publishedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LiveRecording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveAttendance" (
    "id" SERIAL NOT NULL,
    "sessionId" INTEGER,
    "studentId" INTEGER,
    "studentName" TEXT,
    "studentEmail" TEXT,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMPTZ,

    CONSTRAINT "LiveAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "course_id" INTEGER,
    "payer_name" TEXT NOT NULL,
    "payer_email" TEXT NOT NULL,
    "payer_phone" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "provider" "payment_provider" NOT NULL,
    "provider_order_id" TEXT,
    "provider_payment_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'created',
    "source" "enrollment_source" NOT NULL DEFAULT 'online',
    "reference" TEXT,
    "failure_reason" TEXT,
    "account_created" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paid_at" TIMESTAMPTZ,
    "fulfilled_at" TIMESTAMPTZ,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_codes" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "purpose" "otp_purpose" NOT NULL DEFAULT 'activation',
    "channel" "otp_channel" NOT NULL,
    "destination" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "verified_at" TIMESTAMPTZ,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "removed_credentials" (
    "id" SERIAL NOT NULL,
    "identifier_hash" TEXT NOT NULL,
    "removed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_by" INTEGER,

    CONSTRAINT "removed_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "course_id" INTEGER,
    "auto_completion_key" TEXT,
    "issuance_source" TEXT NOT NULL DEFAULT 'AUTO_COMPLETION',
    "certificate_number" TEXT NOT NULL,
    "verification_token" TEXT NOT NULL,
    "student_name" TEXT NOT NULL,
    "course_title" TEXT NOT NULL,
    "subtitle" TEXT,
    "notes" TEXT,
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ,
    "file_key" TEXT,
    "file_mime_type" TEXT,
    "original_file_name" TEXT,
    "issued_by_id" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "revoked_at" TIMESTAMPTZ,
    "revoke_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollment_requests" (
    "id" SERIAL NOT NULL,
    "reference_code" TEXT NOT NULL,
    "student_name" TEXT NOT NULL,
    "student_email" TEXT NOT NULL,
    "student_phone" TEXT NOT NULL,
    "matched_user_id" INTEGER,
    "status" "enrollment_request_status" NOT NULL DEFAULT 'pending',
    "total_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "whatsapp_sent_at" TIMESTAMPTZ,
    "approved_by_id" INTEGER,
    "approved_at" TIMESTAMPTZ,
    "rejected_by_id" INTEGER,
    "rejected_at" TIMESTAMPTZ,
    "rejection_reason" TEXT,
    "payment_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "enrollment_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollment_request_items" (
    "id" SERIAL NOT NULL,
    "request_id" INTEGER NOT NULL,
    "course_id" INTEGER NOT NULL,
    "course_title" TEXT NOT NULL,
    "course_code" TEXT,
    "duration_days" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enrollment_request_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_verifications" (
    "id" SERIAL NOT NULL,
    "request_id" INTEGER NOT NULL,
    "payment_id" INTEGER,
    "provider" "payment_provider" NOT NULL DEFAULT 'offline',
    "transaction_ref" TEXT,
    "verified_amount" DECIMAL(10,2) NOT NULL,
    "status" "payment_verification_status" NOT NULL DEFAULT 'verified',
    "notes" TEXT,
    "verified_by_id" INTEGER,
    "verified_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payment_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activation_tokens" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_by_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activation_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy_settings" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "whatsapp_number" TEXT,
    "payment_qr_url" TEXT,
    "payment_instructions" TEXT,
    "updated_by_id" INTEGER,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "academy_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_video_capture_attempts" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "course_id" INTEGER NOT NULL,
    "lesson_id" INTEGER NOT NULL,
    "attempt_count" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'WARNING',
    "is_paused" BOOLEAN NOT NULL DEFAULT false,
    "last_reason" TEXT NOT NULL,
    "last_attempt_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paused_at" TIMESTAMPTZ,
    "resolved_at" TIMESTAMPTZ,
    "resolved_by_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "course_video_capture_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_capture_restrictions" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "course_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OK',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "lifetime_count" INTEGER NOT NULL DEFAULT 0,
    "last_lesson_id" INTEGER,
    "last_reason" TEXT,
    "last_signal_at" TIMESTAMPTZ,
    "last_attempt_at" TIMESTAMPTZ,
    "warning_ack_at" TIMESTAMPTZ,
    "restricted_at" TIMESTAMPTZ,
    "resolved_at" TIMESTAMPTZ,
    "resolved_by_id" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_capture_restrictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_suppliers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "inventory_suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_products" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "barcode" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'Salon Supplies',
    "brand" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "supplier_id" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minimum_stock" INTEGER NOT NULL DEFAULT 0,
    "purchase_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "selling_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "manufacturing_date" DATE,
    "expiry_date" DATE,
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "inventory_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_stock_movements" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "date" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enquiries" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "course" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'Instagram',
    "assigned" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'New',
    "date" DATE NOT NULL,
    "follow_up" DATE,
    "notes" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_capture_attempts" (
    "id" SERIAL NOT NULL,
    "session_id" INTEGER NOT NULL,
    "student_id" INTEGER NOT NULL,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "muted_track_sids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "LiveCaptureStatus" NOT NULL DEFAULT 'WARNING',
    "is_paused" BOOLEAN NOT NULL DEFAULT false,
    "last_reason" TEXT,
    "last_attempt_at" TIMESTAMPTZ,
    "paused_at" TIMESTAMPTZ,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "live_capture_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salon_customers" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salon_customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salon_staff" (
    "id" UUID NOT NULL,
    "source_staff_id" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "staff_type" TEXT NOT NULL,
    "department" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "salary" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "joining_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "date_of_birth" DATE,
    "attendance" TEXT NOT NULL DEFAULT 'Absent',
    "avatar" TEXT,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salon_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salon_services" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "duration" INTEGER NOT NULL,
    "image" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salon_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL,
    "appointment_number" TEXT NOT NULL,
    "customer_id" UUID NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "staff_id" UUID,
    "service_id" UUID NOT NULL,
    "service_name" TEXT NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "appointment_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "created_by" INTEGER NOT NULL,
    "updated_by" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointment_history" (
    "id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "changed_by" INTEGER NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointment_payments" (
    "id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "transaction_type" TEXT NOT NULL DEFAULT 'PAYMENT',
    "amount" DECIMAL(10,2) NOT NULL,
    "payment_method" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "transaction_reference" TEXT,
    "notes" TEXT,
    "received_by" INTEGER,
    "paid_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salon_staff_working_hours" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "is_working" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salon_staff_working_hours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salon_staff_leaves" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approved_by" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salon_staff_leaves_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE UNIQUE INDEX "courses_course_code_key" ON "courses"("course_code");

-- CreateIndex
CREATE INDEX "courses_status_idx" ON "courses"("status");

-- CreateIndex
CREATE INDEX "courses_name_idx" ON "courses"("name");

-- CreateIndex
CREATE INDEX "courses_active_idx" ON "courses"("active");

-- CreateIndex
CREATE INDEX "course_learning_points_course_id_idx" ON "course_learning_points"("course_id");

-- CreateIndex
CREATE INDEX "modules_course_id_idx" ON "modules"("course_id");

-- CreateIndex
CREATE INDEX "videos_module_id_idx" ON "videos"("module_id");

-- CreateIndex
CREATE INDEX "videos_course_id_position_idx" ON "videos"("course_id", "position");

-- CreateIndex
CREATE INDEX "enrollments_user_id_idx" ON "enrollments"("user_id");

-- CreateIndex
CREATE INDEX "enrollments_course_id_idx" ON "enrollments"("course_id");

-- CreateIndex
CREATE INDEX "enrollments_payment_status_idx" ON "enrollments"("payment_status");

-- CreateIndex
CREATE INDEX "enrollments_expires_at_idx" ON "enrollments"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "enrollments_user_id_course_id_key" ON "enrollments"("user_id", "course_id");

-- CreateIndex
CREATE INDEX "video_progress_user_id_idx" ON "video_progress"("user_id");

-- CreateIndex
CREATE INDEX "video_progress_video_id_idx" ON "video_progress"("video_id");

-- CreateIndex
CREATE UNIQUE INDEX "video_progress_user_id_video_id_key" ON "video_progress"("user_id", "video_id");

-- CreateIndex
CREATE INDEX "live_classes_starts_at_idx" ON "live_classes"("starts_at");

-- CreateIndex
CREATE INDEX "live_classes_course_id_idx" ON "live_classes"("course_id");

-- CreateIndex
CREATE INDEX "recordings_live_class_id_idx" ON "recordings"("live_class_id");

-- CreateIndex
CREATE INDEX "recordings_course_id_idx" ON "recordings"("course_id");

-- CreateIndex
CREATE UNIQUE INDEX "LiveClassSeries_publicId_key" ON "LiveClassSeries"("publicId");

-- CreateIndex
CREATE INDEX "LiveClassSeries_frequency_isActive_idx" ON "LiveClassSeries"("frequency", "isActive");

-- CreateIndex
CREATE INDEX "LiveClassSeries_courseId_idx" ON "LiveClassSeries"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSession_publicId_key" ON "LiveSession"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSession_roomName_key" ON "LiveSession"("roomName");

-- CreateIndex
CREATE INDEX "LiveSession_scheduledAt_status_idx" ON "LiveSession"("scheduledAt", "status");

-- CreateIndex
CREATE INDEX "LiveSession_seriesId_idx" ON "LiveSession"("seriesId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRecording_bunny_video_id_key" ON "LiveRecording"("bunny_video_id");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRecording_egressId_key" ON "LiveRecording"("egressId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRecording_storageKey_key" ON "LiveRecording"("storageKey");

-- CreateIndex
CREATE INDEX "LiveRecording_sessionId_idx" ON "LiveRecording"("sessionId");

-- CreateIndex
CREATE INDEX "LiveRecording_courseId_visibility_idx" ON "LiveRecording"("courseId", "visibility");

-- CreateIndex
CREATE INDEX "LiveRecording_status_idx" ON "LiveRecording"("status");

-- CreateIndex
CREATE INDEX "LiveAttendance_sessionId_idx" ON "LiveAttendance"("sessionId");

-- CreateIndex
CREATE INDEX "LiveAttendance_studentId_idx" ON "LiveAttendance"("studentId");

-- CreateIndex
CREATE INDEX "payments_user_id_idx" ON "payments"("user_id");

-- CreateIndex
CREATE INDEX "payments_status_idx" ON "payments"("status");

-- CreateIndex
CREATE INDEX "otp_codes_user_id_purpose_created_at_idx" ON "otp_codes"("user_id", "purpose", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "removed_credentials_identifier_hash_key" ON "removed_credentials"("identifier_hash");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_auto_completion_key_key" ON "certificates"("auto_completion_key");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_certificate_number_key" ON "certificates"("certificate_number");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_verification_token_key" ON "certificates"("verification_token");

-- CreateIndex
CREATE INDEX "certificates_user_id_idx" ON "certificates"("user_id");

-- CreateIndex
CREATE INDEX "certificates_course_id_idx" ON "certificates"("course_id");

-- CreateIndex
CREATE INDEX "certificates_issued_by_id_idx" ON "certificates"("issued_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_requests_reference_code_key" ON "enrollment_requests"("reference_code");

-- CreateIndex
CREATE INDEX "enrollment_requests_status_idx" ON "enrollment_requests"("status");

-- CreateIndex
CREATE INDEX "enrollment_requests_student_email_idx" ON "enrollment_requests"("student_email");

-- CreateIndex
CREATE INDEX "enrollment_requests_student_phone_idx" ON "enrollment_requests"("student_phone");

-- CreateIndex
CREATE INDEX "enrollment_requests_created_at_idx" ON "enrollment_requests"("created_at");

-- CreateIndex
CREATE INDEX "enrollment_request_items_request_id_idx" ON "enrollment_request_items"("request_id");

-- CreateIndex
CREATE INDEX "enrollment_request_items_course_id_idx" ON "enrollment_request_items"("course_id");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_request_items_request_id_course_id_key" ON "enrollment_request_items"("request_id", "course_id");

-- CreateIndex
CREATE INDEX "payment_verifications_request_id_idx" ON "payment_verifications"("request_id");

-- CreateIndex
CREATE INDEX "payment_verifications_status_idx" ON "payment_verifications"("status");

-- CreateIndex
CREATE INDEX "payment_verifications_transaction_ref_idx" ON "payment_verifications"("transaction_ref");

-- CreateIndex
CREATE UNIQUE INDEX "activation_tokens_token_hash_key" ON "activation_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "activation_tokens_user_id_idx" ON "activation_tokens"("user_id");

-- CreateIndex
CREATE INDEX "activation_tokens_expires_at_idx" ON "activation_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "academy_settings_key_key" ON "academy_settings"("key");

-- CreateIndex
CREATE INDEX "course_video_capture_attempts_course_id_status_idx" ON "course_video_capture_attempts"("course_id", "status");

-- CreateIndex
CREATE INDEX "course_video_capture_attempts_is_paused_last_attempt_at_idx" ON "course_video_capture_attempts"("is_paused", "last_attempt_at");

-- CreateIndex
CREATE UNIQUE INDEX "course_video_capture_attempts_user_id_lesson_id_key" ON "course_video_capture_attempts"("user_id", "lesson_id");

-- CreateIndex
CREATE INDEX "course_capture_restrictions_status_idx" ON "course_capture_restrictions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "course_capture_restrictions_user_id_course_id_key" ON "course_capture_restrictions"("user_id", "course_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_products_sku_key" ON "inventory_products"("sku");

-- CreateIndex
CREATE INDEX "inventory_products_supplier_id_idx" ON "inventory_products"("supplier_id");

-- CreateIndex
CREATE INDEX "inventory_products_category_idx" ON "inventory_products"("category");

-- CreateIndex
CREATE INDEX "inventory_stock_movements_product_id_idx" ON "inventory_stock_movements"("product_id");

-- CreateIndex
CREATE INDEX "inventory_stock_movements_date_idx" ON "inventory_stock_movements"("date");

-- CreateIndex
CREATE INDEX "enquiries_phone_idx" ON "enquiries"("phone");

-- CreateIndex
CREATE INDEX "enquiries_status_idx" ON "enquiries"("status");

-- CreateIndex
CREATE INDEX "enquiries_follow_up_idx" ON "enquiries"("follow_up");

-- CreateIndex
CREATE INDEX "live_capture_attempts_student_id_idx" ON "live_capture_attempts"("student_id");

-- CreateIndex
CREATE INDEX "live_capture_attempts_session_id_status_idx" ON "live_capture_attempts"("session_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "live_capture_attempts_session_id_student_id_key" ON "live_capture_attempts"("session_id", "student_id");

-- CreateIndex
CREATE INDEX "salon_customers_phone_idx" ON "salon_customers"("phone");

-- CreateIndex
CREATE INDEX "salon_customers_name_idx" ON "salon_customers"("name");

-- CreateIndex
CREATE UNIQUE INDEX "salon_staff_source_staff_id_key" ON "salon_staff"("source_staff_id");

-- CreateIndex
CREATE INDEX "salon_staff_status_staff_type_idx" ON "salon_staff"("status", "staff_type");

-- CreateIndex
CREATE INDEX "salon_staff_name_idx" ON "salon_staff"("name");

-- CreateIndex
CREATE INDEX "salon_services_status_idx" ON "salon_services"("status");

-- CreateIndex
CREATE INDEX "salon_services_category_idx" ON "salon_services"("category");

-- CreateIndex
CREATE UNIQUE INDEX "appointments_appointment_number_key" ON "appointments"("appointment_number");

-- CreateIndex
CREATE INDEX "appointments_customer_id_idx" ON "appointments"("customer_id");

-- CreateIndex
CREATE INDEX "appointments_staff_id_appointment_date_idx" ON "appointments"("staff_id", "appointment_date");

-- CreateIndex
CREATE INDEX "appointments_service_id_idx" ON "appointments"("service_id");

-- CreateIndex
CREATE INDEX "appointments_appointment_date_status_idx" ON "appointments"("appointment_date", "status");

-- CreateIndex
CREATE INDEX "appointment_history_appointment_id_created_at_idx" ON "appointment_history"("appointment_id", "created_at");

-- CreateIndex
CREATE INDEX "appointment_history_changed_by_idx" ON "appointment_history"("changed_by");

-- CreateIndex
CREATE INDEX "appointment_payments_appointment_id_status_idx" ON "appointment_payments"("appointment_id", "status");

-- CreateIndex
CREATE INDEX "appointment_payments_transaction_reference_idx" ON "appointment_payments"("transaction_reference");

-- CreateIndex
CREATE INDEX "salon_staff_working_hours_staff_id_day_of_week_idx" ON "salon_staff_working_hours"("staff_id", "day_of_week");

-- CreateIndex
CREATE INDEX "salon_staff_leaves_staff_id_start_date_end_date_idx" ON "salon_staff_leaves"("staff_id", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "salon_staff_leaves_status_idx" ON "salon_staff_leaves"("status");

-- AddForeignKey
ALTER TABLE "course_learning_points" ADD CONSTRAINT "course_learning_points_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modules" ADD CONSTRAINT "modules_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_classes" ADD CONSTRAINT "live_classes_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_live_class_id_fkey" FOREIGN KEY ("live_class_id") REFERENCES "live_classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveClassSeries" ADD CONSTRAINT "LiveClassSeries_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveSession" ADD CONSTRAINT "LiveSession_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "LiveClassSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRecording" ADD CONSTRAINT "LiveRecording_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRecording" ADD CONSTRAINT "LiveRecording_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveAttendance" ADD CONSTRAINT "LiveAttendance_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "otp_codes" ADD CONSTRAINT "otp_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "removed_credentials" ADD CONSTRAINT "removed_credentials_removed_by_fkey" FOREIGN KEY ("removed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_matched_user_id_fkey" FOREIGN KEY ("matched_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_rejected_by_id_fkey" FOREIGN KEY ("rejected_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_requests" ADD CONSTRAINT "enrollment_requests_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_request_items" ADD CONSTRAINT "enrollment_request_items_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "enrollment_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_request_items" ADD CONSTRAINT "enrollment_request_items_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_verifications" ADD CONSTRAINT "payment_verifications_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "enrollment_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_verifications" ADD CONSTRAINT "payment_verifications_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_verifications" ADD CONSTRAINT "payment_verifications_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activation_tokens" ADD CONSTRAINT "activation_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activation_tokens" ADD CONSTRAINT "activation_tokens_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_video_capture_attempts" ADD CONSTRAINT "course_video_capture_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_video_capture_attempts" ADD CONSTRAINT "course_video_capture_attempts_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_video_capture_attempts" ADD CONSTRAINT "course_video_capture_attempts_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_capture_restrictions" ADD CONSTRAINT "course_capture_restrictions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_capture_restrictions" ADD CONSTRAINT "course_capture_restrictions_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_products" ADD CONSTRAINT "inventory_products_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "inventory_suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_stock_movements" ADD CONSTRAINT "inventory_stock_movements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "inventory_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_capture_attempts" ADD CONSTRAINT "live_capture_attempts_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "LiveSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_capture_attempts" ADD CONSTRAINT "live_capture_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "salon_customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "salon_staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "salon_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_history" ADD CONSTRAINT "appointment_history_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_payments" ADD CONSTRAINT "appointment_payments_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salon_staff_working_hours" ADD CONSTRAINT "salon_staff_working_hours_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "salon_staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salon_staff_leaves" ADD CONSTRAINT "salon_staff_leaves_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "salon_staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CreateIndex (custom SQL-only partial unique index)
CREATE UNIQUE INDEX IF NOT EXISTS "payment_verifications_transaction_ref_verified_key"
  ON "payment_verifications"(lower("transaction_ref"))
  WHERE "transaction_ref" IS NOT NULL AND "status" = 'verified';
